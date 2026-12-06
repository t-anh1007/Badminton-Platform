import { rejectEvent } from '@khoaluantn/eventbus';
import type { Channel, ConsumeMessage } from 'amqplib';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { connectRabbitMQ } from '@khoaluantn/eventbus';
import type {
  BookingConfirmedPayload,
  BookingCompletedPayload,
  MatchFeePaymentCompletedPayload,
  MatchFeeRefundRequestedPayload,
  MatchCancelledPayload,
  MatchBookingResolutionPayload,
  MatchSettlementTooLatePayload,
  MatchFundingCompletedPayload,
} from '@khoaluantn/shared';
import type { VenueBookingClient, VenueMatchContext } from '../clients/venueBooking.js';
import { HttpVenueBookingClient } from '../clients/venueBooking.js';
import { writeOutbox } from '../lib/outbox.js';
import { writeMatchOutcomeNotifications } from '../lib/notificationOutbox.js';
import { markPrepaidSlotPaid, markSelfPayPartnerAccepted } from '../domain/match/partnerInvites.js';
import { prisma } from '../lib/prisma.js';
import { applyMatchBookingResolution } from '../domain/match/matchLifecycle.js';
import { JOIN_HOLD_MINUTES } from '../domain/match/joins.js';
import { requestFundingIfReadyInTransaction } from '../domain/match/matchSettlement.js';
import { openResultCase } from '../domain/result/matchResults.js';

const QUEUE_NAME = 'matchmaking.match-lifecycle';

const matchFeePaymentSchema = z.object({
  refType: z.literal('matchFee'),
  matchId: z.string().uuid(),
  bookingId: z.string().uuid(),
  contributionId: z.string().uuid(),
  joinId: z.string().uuid().nullable(),
  userId: z.string().uuid(),
  role: z.enum(['participant', 'organizer']),
  amount: z.string().regex(/^[1-9]\d*$/),
  paidAt: z.string().datetime(),
}).strict();

const bookingConfirmedSchema = z.object({
  bookingId: z.string().uuid(),
  businessUserId: z.string().uuid(),
  gross: z.string().regex(/^[1-9]\d*$/),
  venueId: z.string().uuid(),
  endAt: z.string().datetime(),
  source: z.enum(['marketplace', 'internal']),
}).passthrough();

const shutdownCancellationSchema = z.object({
  bookingId: z.string().uuid(),
  shutdownId: z.string().uuid(),
  mode: z.enum(['scheduled_close', 'emergency']),
  bookingBusinessCode: z.string().regex(/^BK-[0-9]{8}$/),
  wasConfirmed: z.boolean(),
}).strict();

export async function handleShutdownBookingCancellation(eventId: string, raw: unknown) {
  const payload = shutdownCancellationSchema.parse(raw);
  const match = await prisma.match.findUnique({ where: { bookingId: payload.bookingId } });
  if (!match) return;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${match.id}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const current = await tx.match.findUniqueOrThrow({ where: { id: match.id } });
    if (current.status === 'cancelled') {
      if (!payload.wasConfirmed) {
        const paidJoins = await tx.join.findMany({ where: { matchId: match.id, feePaidAt: { not: null } }, select: { id: true } });
        await writeOutbox(tx, { aggregateType: 'Match', aggregateId: match.id, eventType: 'MatchCancelled', payload: {
          matchId: match.id, bookingId: payload.bookingId, reason: 'shutdown',
          paidJoinIds: paidJoins.map((join) => join.id), refundPercent: 100,
          shutdownId: payload.shutdownId, bookingBusinessCode: payload.bookingBusinessCode,
        } satisfies MatchCancelledPayload });
      }
      await tx.processedEvent.create({ data: { eventId } });
      return;
    }
    const joins = await tx.join.findMany({
      where: { matchId: match.id, status: { in: ['pending', 'approved', 'confirmed'] } },
      select: { id: true, participantUserId: true, status: true, feePaidAt: true },
    });
    const kind = payload.mode === 'emergency' ? 'match.shutdown_emergency' : 'match.shutdown_scheduled';
    const notificationUserIds = joins
      .filter((join) => join.status === 'approved' || join.status === 'confirmed')
      .map((join) => join.participantUserId);
    for (const userId of new Set([current.organizerUserId, ...notificationUserIds])) {
      await writeOutbox(tx, { aggregateType: 'Notification', aggregateId: `${kind}:${match.id}:${userId}`,
        eventType: 'UserNotificationRequested', payload: {
          recipient: { type: 'user', userId, targetRole: 'player' },
          category: 'match', kind, deliveryPolicy: 'required', bookingBusinessCode: payload.bookingBusinessCode,
          title: 'Kèo đã được hủy',
          body: `Sân của kèo gắn với lịch đặt ${payload.bookingBusinessCode} đã ngừng hoạt động. Khoản đã thanh toán sẽ được hoàn 100%.`,
          priority: 'update', entityType: 'match', entityId: match.id,
          actionKind: 'match.view', actionExpiresAt: null,
        },
      });
    }
    await tx.join.updateMany({ where: { matchId: match.id, status: { in: ['pending', 'approved', 'confirmed'] } }, data: { status: 'withdrawn' } });
    await tx.match.update({ where: { id: match.id }, data: { status: 'cancelled' } });
    await writeOutbox(tx, { aggregateType: 'Match', aggregateId: match.id, eventType: 'MatchCancelled', payload: {
      matchId: match.id, bookingId: payload.bookingId,
      reason: payload.wasConfirmed ? 'confirmed_booking_policy' : 'shutdown',
      paidJoinIds: joins.filter((join) => join.feePaidAt).map((join) => join.id),
      refundPercent: 100, shutdownId: payload.shutdownId, bookingBusinessCode: payload.bookingBusinessCode,
    } satisfies MatchCancelledPayload });
    await tx.processedEvent.create({ data: { eventId } });
  });
}

function eventIdOf(message: ConsumeMessage): string {
  const type = message.fields.routingKey;
  if (message.properties.messageId) return `${type}:${message.properties.messageId}`;
  return `${type}:${createHash('sha256').update(message.content).digest('hex')}`;
}

export async function handleMatchFeePaymentCompleted(
  eventId: string,
  raw: MatchFeePaymentCompletedPayload,
  venueBookingClient: VenueBookingClient,
  now = new Date(),
) {
  const payload = matchFeePaymentSchema.parse(raw);
  const matchSnapshot = await prisma.match.findUnique({ where: { id: payload.matchId } });
  if (!matchSnapshot || matchSnapshot.bookingId !== payload.bookingId) {
    throw new Error('PaymentCompleted does not match Match');
  }
  const context = await venueBookingClient.getMatchContext(payload.bookingId);
  if (!context) throw new Error('PaymentCompleted booking context unavailable');

  // PLAN_MATCH-DEPOSIT: chủ kèo trả cọc trước -> gia hạn hold+booking tới hạn X
  // và mở kèo. Gọi venue TRƯỚC transaction (idempotent). Nếu slot đã nhả trước
  // khi cọc về (checkout hết hạn) -> đánh dấu để hủy kèo + finance hoàn cọc.
  let depositTooLate = false;
  if (payload.role === 'organizer' && matchSnapshot.status === 'awaiting_deposit') {
    if (!matchSnapshot.deadlineAt) throw new Error('awaiting_deposit match missing deadlineAt');
    try {
      // Keep a small venue-owned grace after the business cutoff so the
      // scheduler can atomically settle or cancel without losing the hold to
      // timer jitter at the exact cutoff instant.
      await venueBookingClient.activateMatchHold(
        payload.bookingId,
        payload.userId,
        new Date(matchSnapshot.deadlineAt.getTime() + 5 * 60_000),
      );
    } catch (err) {
      if (err instanceof Error && /failed with 409/.test(err.message)) depositTooLate = true;
      else throw err;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.matchId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUniqueOrThrow({ where: { id: payload.matchId } });
    const paidAt = new Date(payload.paidAt);
    if (payload.role === 'participant') {
      const join = payload.joinId
        ? await tx.join.findUnique({ where: { id: payload.joinId } })
        : null;
      // BR-CM-72: slot trả thay do chủ kèo (payerUserId) thanh toán, JOIN đứng tên partner được mời.
      const payerUserId = join?.payerUserId ?? join?.participantUserId;
      if (!join || join.matchId !== match.id || payerUserId !== payload.userId) {
        throw new Error('Participant payment does not match JOIN');
      }
      if (join.paymentContributionId === payload.contributionId && ['confirmed', 'reserved'].includes(join.status)) {
        await tx.processedEvent.create({ data: { eventId } });
        return;
      }
      const approvedDeadline = join.approvedAt
        ? new Date(join.approvedAt.getTime() + JOIN_HOLD_MINUTES * 60_000)
        : null;
      const confirmedCount = await tx.join.count({ where: { matchId: match.id, status: 'confirmed' } });
      const invalid = join.status !== 'approved'
        || !approvedDeadline
        || paidAt > approvedDeadline
        || paidAt >= match.cutoffAt
        || confirmedCount + 1 >= match.capacity;
      if (invalid) {
        if (join.status === 'approved' || join.status === 'pending') {
          await tx.join.update({ where: { id: join.id }, data: { status: 'rejected' } });
        }
        await writeOutbox(tx, {
          aggregateType: 'Join',
          aggregateId: join.id,
          eventType: 'MatchFeeRefundRequested',
          payload: {
            matchId: match.id,
            joinId: join.id,
            participantUserId: payerUserId!,
            reason: confirmedCount + 1 >= match.capacity ? 'capacity_race' : 'payment_expired',
          } satisfies MatchFeeRefundRequestedPayload,
        });
      } else if (join.payerUserId) {
        // Tiền trả thay đã về: giữ slot cho partner, lời mời được gửi; partner nhận lời mới thành confirmed.
        const reserved = await tx.join.update({
          where: { id: join.id },
          data: { status: 'reserved', feePaidAt: paidAt, paymentContributionId: payload.contributionId },
        });
        await markPrepaidSlotPaid(tx, reserved, now);
      } else {
        await tx.join.update({
          where: { id: join.id },
          data: {
            status: 'confirmed',
            feePaidAt: paidAt,
            paymentContributionId: payload.contributionId,
          },
        });
        if (confirmedCount + 1 === match.capacity - 1) {
          await tx.match.update({ where: { id: match.id }, data: { status: 'filled' } });
        }
        if (join.teamSide === 'A') await markSelfPayPartnerAccepted(tx, match.id, join.participantUserId, now);
      }
    } else {
      if (payload.userId !== match.organizerUserId || payload.joinId !== null) {
        throw new Error('Organizer contribution does not match Match');
      }
      if (depositTooLate) {
        // Slot đã nhả trước khi cọc về -> hủy kèo; finance hoàn cọc vào ví (DM8).
        if (match.status !== 'cancelled' && match.status !== 'confirmed') {
          await writeMatchOutcomeNotifications(tx, {
            matchId: match.id, organizerUserId: match.organizerUserId, kind: 'match.cancelled',
            title: 'Kèo đã bị hủy', body: 'Khoản đặt cọc đến sau hạn nên kèo không thể tiếp tục.',
          });
          await tx.match.update({ where: { id: match.id }, data: { status: 'cancelled' } });
          await writeOutbox(tx, {
            aggregateType: 'Match', aggregateId: match.id, eventType: 'MatchCancelled',
            payload: {
              matchId: match.id, bookingId: match.bookingId, reason: 'cutoff', paidJoinIds: [],
            } satisfies MatchCancelledPayload,
          });
        }
        await tx.processedEvent.create({ data: { eventId } });
        return;
      }
      if (!match.organizerContributionPaidAt) {
        await tx.match.update({
          where: { id: match.id },
          data: {
            organizerContributionPaidAt: paidAt,
            organizerContributionId: payload.contributionId,
            // awaiting_deposit -> open: cọc đã về, mở kèo cho đối join.
            status: match.status === 'awaiting_deposit' ? 'open' : match.status,
          },
        });
      }
    }
    await requestFundingIfReadyInTransaction(tx, match.id, context, now);
    await tx.processedEvent.create({ data: { eventId } });
  });
}

/** Finance đã chốt phần tiền sân (hold: sau khi Venue xác nhận; booking đã thanh toán: sau khi hoàn chênh lệch).
 * Idempotent: kèo đã confirmed qua BookingConfirmed thì không đổi gì. */
export async function handleMatchFundingCompleted(eventId: string, raw: MatchFundingCompletedPayload, now = new Date()) {
  const payload = z.object({
    matchId: z.string().uuid(), bookingId: z.string().uuid(), sourceType: z.enum(['hold', 'paid_booking']),
  }).strict().parse(raw);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.matchId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUnique({ where: { id: payload.matchId } });
    if (match && match.bookingId === payload.bookingId && match.status === 'filled' && match.fundingRequestedAt) {
      await tx.match.update({ where: { id: match.id }, data: { status: match.completedAt ? 'completed' : 'confirmed' } });
      if (match.completedAt) await openResultCase(tx, match);
      await writeMatchOutcomeNotifications(tx, {
        matchId: match.id, organizerUserId: match.organizerUserId, kind: 'match.confirmed',
        title: 'Kèo đã được xác nhận', body: 'Cả nhóm đã hoàn tất phần tiền kèo trước hạn chốt kèo.',
      });
    }
    await tx.processedEvent.create({ data: { eventId, processedAt: now } });
  });
}

export async function handleBookingConfirmedForMatch(
  eventId: string,
  raw: BookingConfirmedPayload,
  now = new Date(),
) {
  const payload = bookingConfirmedSchema.parse(raw);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.bookingId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUnique({ where: { bookingId: payload.bookingId } });
    // Kèo từ booking đã thanh toán chỉ xác nhận bằng MatchFundingCompleted (sau khi hoàn chênh lệch);
    // BookingConfirmed của booking gốc có thể đến trễ và không nói gì về funding của kèo.
    if (match && match.sourceType === 'hold' && match.status === 'filled' && (match.fundingRequestedAt || match.feePerSlot === 0n)) {
      await tx.match.update({
        where: { id: match.id },
        data: { status: match.completedAt ? 'completed' : 'confirmed' },
      });
      if (match.completedAt) await openResultCase(tx, match);
      await writeMatchOutcomeNotifications(tx, {
        matchId: match.id, organizerUserId: match.organizerUserId, kind: 'match.confirmed',
        title: 'Kèo đã được xác nhận', body: 'Cả nhóm đã hoàn tất thanh toán và lịch sân được giữ chỗ.',
      });
    }
    await tx.processedEvent.create({ data: { eventId, processedAt: now } });
  });
}

/** D39 recovery path: this is intentionally independent from the HTTP caller.
 * If that caller crashes after Venue commits its command, this outbox event
 * still advances the local match state exactly once. */
export async function handleMatchBookingResolved(
  eventId: string,
  raw: MatchBookingResolutionPayload,
  now = new Date(),
) {
  const payload = z.object({
    commandId: z.string().uuid(), matchId: z.string().uuid(), bookingId: z.string().uuid(),
    attemptId: z.string().uuid().nullable(), action: z.enum(['settle', 'withdraw', 'cancel']),
    decision: z.enum(['confirmed', 'held_revoked', 'cancelled']),
    winningAttemptId: z.string().uuid().nullable(), venueRevision: z.number().int().nonnegative(),
  }).strict().parse(raw);
  const recoveredAction = await applyMatchBookingResolution(payload, now);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.matchId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUnique({ where: { id: payload.matchId } });
    if (!recoveredAction.applied && match && match.bookingId === payload.bookingId) {
      if (payload.action === 'settle' && payload.decision === 'confirmed'
        && payload.winningAttemptId === payload.attemptId) {
        await tx.match.update({
          where: { id: match.id },
          data: { status: 'confirmed', settlementVenueRevision: Math.max(match.settlementVenueRevision, payload.venueRevision) },
        });
      } else if (payload.action === 'settle' && payload.decision === 'held_revoked'
        && match.settlementAttemptId === payload.attemptId) {
        await tx.match.update({
          where: { id: match.id },
          data: {
            fundingRequestedAt: null,
            settlementAttemptId: null,
            settlementVenueRevision: Math.max(match.settlementVenueRevision, payload.venueRevision),
            status: match.status === 'filled' ? 'open' : match.status,
          },
        });
      } else if (payload.action === 'settle' && payload.decision === 'cancelled'
        && match.status !== 'confirmed' && match.status !== 'cancelled') {
        const paidJoins = await tx.join.findMany({
          where: { matchId: match.id, feePaidAt: { not: null } }, select: { id: true },
        });
        await writeMatchOutcomeNotifications(tx, {
          matchId: match.id, organizerUserId: match.organizerUserId, kind: 'match.cancelled',
          title: 'Kèo đã bị hủy', body: 'Kèo không thể tiếp tục; các khoản đủ điều kiện sẽ được hoàn theo quy định.',
        });
        await tx.join.updateMany({
          where: { matchId: match.id, status: { in: ['pending', 'approved', 'confirmed'] } },
          data: { status: 'withdrawn' },
        });
        await tx.match.update({ where: { id: match.id }, data: { status: 'cancelled' } });
        await writeOutbox(tx, {
          aggregateType: 'Match', aggregateId: match.id, eventType: 'MatchCancelled',
          payload: {
            matchId: match.id, bookingId: match.bookingId, reason: 'cutoff',
            paidJoinIds: paidJoins.map((join) => join.id),
          } satisfies MatchCancelledPayload,
        });
      }
    }
    await tx.processedEvent.create({ data: { eventId, processedAt: now } });
  });
}

export async function handleMatchSettlementFailed(eventId: string, raw: MatchSettlementTooLatePayload) {
  const payload = z.object({ matchId: z.string().uuid(), bookingId: z.string().uuid() }).strict().parse(raw);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.matchId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUnique({ where: { id: payload.matchId } });
    if (match && match.bookingId === payload.bookingId && match.status !== 'confirmed') {
      await writeMatchOutcomeNotifications(tx, {
        matchId: match.id, organizerUserId: match.organizerUserId, kind: 'match.cancelled',
        title: 'Kèo đã bị hủy', body: 'Không thể hoàn tất việc giữ sân cho kèo này.',
      });
      await tx.join.updateMany({
        where: { matchId: match.id, status: { in: ['pending', 'approved', 'confirmed'] } },
        data: { status: 'withdrawn' },
      });
      await tx.match.update({ where: { id: match.id }, data: { status: 'cancelled' } });
    }
    await tx.processedEvent.create({ data: { eventId } });
  });
}

export async function handleBookingCompletedForMatch(eventId: string, raw: BookingCompletedPayload) {
  const payload = z.object({ bookingId: z.string().uuid(), completedAt: z.string().datetime() }).strict().parse(raw);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payload.bookingId}, 0))`;
    if (await tx.processedEvent.findUnique({ where: { eventId } })) return;
    const match = await tx.match.findUnique({ where: { bookingId: payload.bookingId } });
    if (match && match.status !== 'cancelled') {
      await tx.match.update({
        where: { id: match.id },
        data: {
          status: match.status === 'confirmed' ? 'completed' : match.status,
          completedAt: new Date(payload.completedAt),
        },
      });
      if (match.status === 'confirmed' || match.status === 'completed') await openResultCase(tx, match);
    }
    await tx.processedEvent.create({ data: { eventId } });
  });
}

async function consumeMessage(
  channel: Channel,
  message: ConsumeMessage | null,
  venueBookingClient: VenueBookingClient,
) {
  if (!message) return;
  try {
    const envelope = z.object({ type: z.string(), payload: z.unknown() }).passthrough()
      .parse(JSON.parse(message.content.toString()));
    if (envelope.type === 'PaymentCompleted') {
      const candidate = z.object({ refType: z.string().optional() }).passthrough().parse(envelope.payload);
      if (candidate.refType === 'matchFee') {
        await handleMatchFeePaymentCompleted(
          eventIdOf(message),
          envelope.payload as MatchFeePaymentCompletedPayload,
          venueBookingClient,
        );
      }
    } else if (envelope.type === 'BookingConfirmed') {
      await handleBookingConfirmedForMatch(
        eventIdOf(message),
        envelope.payload as BookingConfirmedPayload,
      );
    } else if (envelope.type === 'MatchFundingCompleted') {
      await handleMatchFundingCompleted(eventIdOf(message), envelope.payload as MatchFundingCompletedPayload);
    } else if (envelope.type === 'MatchSettlementFailed') {
      await handleMatchSettlementFailed(eventIdOf(message), envelope.payload as MatchSettlementTooLatePayload);
    } else if (envelope.type === 'BookingCompleted') {
      await handleBookingCompletedForMatch(eventIdOf(message), envelope.payload as BookingCompletedPayload);
    } else if (envelope.type === 'MatchBookingResolved') {
      await handleMatchBookingResolved(eventIdOf(message), envelope.payload as MatchBookingResolutionPayload);
    } else if (envelope.type === 'ShutdownBookingCancellationRequested') {
      await handleShutdownBookingCancellation(eventIdOf(message), envelope.payload);
    }
    channel.ack(message);
  } catch (error) {
    console.error('[matchmaking-service match lifecycle consumer]', error);
    // Requeue vô điều kiện là bẫy poison message: event không bao giờ xử lý
    // được sẽ quay lại ngay, đốt CPU consumer + broker + DB vô hạn. Thử lại
    // đúng một lần rồi bỏ.
    await rejectEvent(channel, message, error);
  }
}

export async function bootstrapMatchLifecycleEventConsumption(
  venueBookingClient: VenueBookingClient = new HttpVenueBookingClient(),
  options?: { queueName?: string; deleteQueueOnStop?: boolean },
): Promise<() => Promise<void>> {
  const { connection, channel } = await connectRabbitMQ(
    process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672',
  );
  const queueName = options?.queueName ?? QUEUE_NAME;
  await channel.assertQueue(queueName, { durable: !options?.deleteQueueOnStop, autoDelete: Boolean(options?.deleteQueueOnStop) });
  await channel.bindQueue(queueName, 'domain-events', 'PaymentCompleted');
  await channel.bindQueue(queueName, 'domain-events', 'BookingConfirmed');
  await channel.bindQueue(queueName, 'domain-events', 'MatchSettlementFailed');
  await channel.bindQueue(queueName, 'domain-events', 'MatchFundingCompleted');
  await channel.bindQueue(queueName, 'domain-events', 'BookingCompleted');
  await channel.bindQueue(queueName, 'domain-events', 'MatchBookingResolved');
  await channel.bindQueue(queueName, 'domain-events', 'ShutdownBookingCancellationRequested');
  const inFlight = new Set<Promise<void>>();
  const { consumerTag } = await channel.consume(queueName, (message) => {
    const task = consumeMessage(channel, message, venueBookingClient);
    inFlight.add(task);
    void task.finally(() => inFlight.delete(task));
  });
  return async () => {
    await channel.cancel(consumerTag);
    await Promise.allSettled([...inFlight]);
    if (options?.deleteQueueOnStop) await channel.deleteQueue(queueName);
    await channel.close();
    await connection.close();
  };
}

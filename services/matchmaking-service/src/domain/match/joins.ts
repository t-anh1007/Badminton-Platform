import { AppError } from '../../lib/errors.js';
import { calculateCompatibility } from '@khoaluantn/ai';
import type { TeamSide } from '@prisma/client';
import type { JoinApprovedPayload } from '@khoaluantn/shared';
import { participantSlots } from './matchRules.js';
import { writeOutbox } from '../../lib/outbox.js';
import { prisma } from '../../lib/prisma.js';
import { describeRating, INITIAL_RD, TIER_CENTERS } from '../passport/rating.js';

// D50: người đầu tiên bấm tham gia giữ slot để thanh toán trong 10 phút.
export const JOIN_HOLD_MINUTES = 10;

/** Số chỗ đã giữ của một đội: JOIN confirmed + approved còn trong hạn thanh toán. JOIN cũ không có đội tính là đội B. */
export async function reservedTeamSlots(
  tx: Pick<typeof prisma, 'join' | 'partnerInvite'>,
  matchId: string,
  side: TeamSide,
  now: Date,
  /** Người đang xin chỗ: lời mời partner gửi cho chính họ không chặn họ. */
  requesterUserId?: string,
): Promise<number> {
  const joins = await tx.join.count({
    where: {
      matchId,
      AND: [
        side === 'B' ? { OR: [{ teamSide: 'B' }, { teamSide: null }] } : { teamSide: 'A' },
        { OR: [
          { status: 'confirmed' },
          { status: 'reserved' },
          { status: 'approved', approvedAt: { gt: new Date(now.getTime() - JOIN_HOLD_MINUTES * 60_000) } },
        ] },
      ],
    },
  });
  if (side === 'B') return joins;
  // BR-CM-73: lời mời partner đã gửi giữ slot Team A (slot trả thay đã tính qua JOIN reserved).
  const invited = await tx.partnerInvite.count({
    where: {
      matchId, status: 'pending', payMode: 'self', sentAt: { not: null },
      match: { cutoffAt: { gt: now } },
      ...(requesterUserId ? { inviteeUserId: { not: requesterUserId } } : {}),
    },
  });
  return joins + invited;
}


async function assertOrganizer(matchId: string, organizerUserId: string) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Không tìm thấy kèo.');
  if (match.organizerUserId !== organizerUserId) {
    throw new AppError(403, 'MATCH_ORGANIZER_ONLY', 'Chỉ organizer của kèo được xét duyệt người chơi.');
  }
  return match;
}

export async function listPendingJoins(matchId: string, organizerUserId: string) {
  const match = await assertOrganizer(matchId, organizerUserId);
  const joins = await prisma.join.findMany({
    where: { matchId, status: 'pending' },
    orderBy: { createdAt: 'asc' },
  });
  const passports = await prisma.passport.findMany({
    where: {
      discipline: match.discipline,
      userId: {
        in: [match.organizerUserId, ...joins.map((join) => join.participantUserId)],
      },
    },
  });
  const byUserId = new Map(passports.map((passport) => [passport.userId, passport]));
  const organizerPassport = byUserId.get(match.organizerUserId);
  const rangeMin = match.skillMin ?? match.skillMax;
  const rangeMax = match.skillMax ?? match.skillMin;
  const targetRating =
    rangeMin && rangeMax
      ? (TIER_CENTERS[rangeMin] + TIER_CENTERS[rangeMax]) / 2
      : (organizerPassport?.ratingMu ?? 1500);
  const targetRd = organizerPassport?.ratingRd ?? INITIAL_RD;
  return joins.map((join) => {
    const passport = byUserId.get(join.participantUserId);
    const compatibility = calculateCompatibility({
      player: {
        rating: passport?.ratingMu ?? 1500,
        rd: passport?.ratingRd ?? INITIAL_RD,
      },
      match: {
        targetRating,
        targetRd,
        // No preference model is persisted yet. Do not award or claim a match
        // for time/location until the evidence is available.
        timeMatches: false,
        locationMatches: false,
      },
    });
    return {
      ...join,
      participantTier: passport
        ? describeRating({
            rating: passport.ratingMu,
            rd: passport.ratingRd,
            sigma: passport.ratingSigma,
          }).tier
        : null,
      compatibilityScore: compatibility.score,
      compatibilityExplanation: compatibility.explanation,
    };
  });
}

export async function rejectJoin(matchId: string, joinId: string, organizerUserId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${matchId}, 0))`;
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Không tìm thấy kèo.');
    if (match.organizerUserId !== organizerUserId) {
      throw new AppError(403, 'MATCH_ORGANIZER_ONLY', 'Chỉ organizer của kèo được xét duyệt người chơi.');
    }
    const join = await tx.join.findUnique({ where: { id: joinId } });
    if (!join || join.matchId !== matchId) throw new AppError(404, 'JOIN_NOT_FOUND', 'Không tìm thấy yêu cầu.');
    if (join.status !== 'pending') throw new AppError(409, 'JOIN_NOT_PENDING', 'Yêu cầu không còn chờ duyệt.');
    return tx.join.update({ where: { id: join.id }, data: { status: 'rejected' } });
  });
}

export async function approveJoin(matchId: string, joinId: string, organizerUserId: string, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${matchId}, 0))`;
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Không tìm thấy kèo.');
    if (match.organizerUserId !== organizerUserId) {
      throw new AppError(403, 'MATCH_ORGANIZER_ONLY', 'Chỉ organizer của kèo được duyệt người chơi.');
    }
    const join = await tx.join.findUnique({ where: { id: joinId } });
    if (!join || join.matchId !== matchId) throw new AppError(404, 'JOIN_NOT_FOUND', 'Không tìm thấy yêu cầu.');
    if (join.status !== 'pending') throw new AppError(409, 'JOIN_NOT_PENDING', 'Yêu cầu không còn chờ duyệt.');
    const reservedCount = await tx.join.count({
      where: { matchId, status: { in: ['approved', 'confirmed'] } },
    });
    if (match.status !== 'open') {
      if (match.status === 'filled') {
        throw new AppError(409, 'MATCH_FULL', 'Kèo đã hết chỗ.');
      }
      throw new AppError(409, 'MATCH_NOT_OPEN', 'Kèo không còn mở.');
    }
    if (reservedCount + 1 >= match.capacity) {
      throw new AppError(409, 'MATCH_FULL', 'Kèo đã hết chỗ.');
    }
    // JOIN chờ duyệt (Tìm nhanh) chưa chọn đội: xếp vào đội còn chỗ, ưu tiên đội B (BR-CM-05).
    let teamSide: TeamSide | null = null;
    for (const side of ['B', 'A'] as const) {
      if (await reservedTeamSlots(tx, matchId, side, now) < participantSlots(match.discipline, side)) { teamSide = side; break; }
    }
    if (!teamSide) throw new AppError(409, 'MATCH_FULL', 'Kèo đã hết chỗ.');

    // Kèo có phí chỉ được mở khoản chờ sau khi MatchCreated đã được ghi bền
    // vững vào outbox. Dữ liệu legacy từng thiếu event này nhưng vẫn phát
    // JoinApproved, khiến finance không thể dựng MatchFunding.
    if (match.feePerSlot > 0n) {
      const fundingEvent = await tx.outbox.findFirst({
        where: { aggregateId: match.id, eventType: 'MatchCreated' },
        select: { id: true },
      });
      if (!fundingEvent) {
        throw new AppError(
          409,
          'MATCH_FUNDING_NOT_INITIALIZED',
          'Kèo chưa khởi tạo dữ liệu chia phí. Vui lòng tạo kèo mới.',
        );
      }
    }

    const updated = await tx.join.update({
      where: { id: join.id },
      data: {
        status: match.feePerSlot === 0n ? 'confirmed' : 'approved',
        approvedAt: now,
        teamSide,
      },
    });
    if (match.feePerSlot === 0n && reservedCount + 1 === match.capacity - 1) {
      await tx.match.update({ where: { id: match.id }, data: { status: 'filled' } });
    }
    await writeOutbox(tx, {
      aggregateType: 'Join',
      aggregateId: join.id,
      eventType: 'JoinApproved',
      payload: {
        joinId: join.id,
        matchId,
        participantUserId: join.participantUserId,
        fee: match.feePerSlot.toString(),
        expiresAt: new Date(now.getTime() + JOIN_HOLD_MINUTES * 60_000).toISOString(),
        teamSide,
        joinedAt: join.createdAt.toISOString(),
      } satisfies JoinApprovedPayload,
    });
    await writeOutbox(tx, {
      aggregateType: 'Notification', aggregateId: `match.payment_required:${join.id}`, eventType: 'UserNotificationRequested',
      payload: { recipient: { type: 'user', userId: join.participantUserId, targetRole: 'player' }, category: 'match', kind: 'match.payment_required', title: 'Bạn đã được duyệt tham gia kèo', body: match.feePerSlot === 0n ? 'Kèo đã được xác nhận.' : 'Hoàn tất thanh toán để giữ chỗ của bạn.', priority: match.feePerSlot === 0n ? 'update' : 'action_required', entityType: 'match', entityId: matchId, actionKind: 'match.view', actionExpiresAt: match.feePerSlot === 0n ? null : new Date(now.getTime() + JOIN_HOLD_MINUTES * 60_000).toISOString() },
    });
    return updated;
  });
}

export async function releaseExpiredApprovedJoins(now = new Date()): Promise<number> {
  const threshold = new Date(now.getTime() - JOIN_HOLD_MINUTES * 60_000);
  const result = await prisma.join.updateMany({
    where: { status: 'approved', approvedAt: { lte: threshold } },
    data: { status: 'rejected', approvedAt: null },
  });
  return result.count;
}

export function startJoinExpiryScheduler(
  intervalMs = 30_000,
  sweep: () => Promise<number> = releaseExpiredApprovedJoins,
): () => Promise<void> {
  let inFlight: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (inFlight) return;
    inFlight = sweep()
      .then(() => undefined)
      .catch((error) => console.error('[matchmaking-service join expiry]', error))
      .finally(() => {
        inFlight = undefined;
      });
  }, intervalMs);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await inFlight;
  };
}

import { z } from 'zod';
import { venueMatchContextSchema, type MatchBookingResolutionPayload, type VenueMatchContext } from '@khoaluantn/shared';
import { AppError } from '../lib/errors.js';

export type { VenueMatchContext };

/** Lỗi HTTP từ Venue kèm mã lỗi nghiệp vụ, để caller rẽ nhánh theo `code` thay vì câu chữ. */
export class VenueBookingRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export interface VenueScheduleConflict {
  bookingId: string;
  startAt: string;
  endAt: string;
  court: { id: string; name: string };
  venue: { id: string; name: string; address: string };
}

/** Venue tắt/không phản hồi -> 503 có mã lỗi rõ thay vì 500 lan dây chuyền. */
function venueUnavailable(): AppError {
  return new AppError(503, 'VENUE_BOOKING_UNAVAILABLE', 'Dịch vụ sân tạm thời không phản hồi, thử lại sau.');
}

async function venueFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw venueUnavailable();
  }
}

function internalServiceHeaders(): Record<string, string> {
  const token = process.env.INTERNAL_SERVICE_TOKEN;
  if (!token) throw new Error('Missing INTERNAL_SERVICE_TOKEN for internal Venue call');
  return { 'content-type': 'application/json', 'x-internal-service-token': token };
}

export interface VenueBookingClient {
  getMatchContext(bookingId: string): Promise<VenueMatchContext | null>;
  getMatchContexts?(bookingIds: string[]): Promise<Array<VenueMatchContext | null>>;
  getPlayerScheduleConflicts?(
    userId: string,
    startAt: Date,
    endAt: Date,
    excludeBookingIds?: string[],
  ): Promise<VenueScheduleConflict[]>;
  createBookingFromHold(holdId: string, authorization: string): Promise<string>;
  /** PLAN_MATCH-DEPOSIT: gia hạn hold+booking kèo tới hạn X sau khi trả cọc. */
  activateMatchHold(bookingId: string, userId: string, deadlineAt: Date): Promise<void>;
  cancelConfirmedBooking(bookingId: string, authorization: string): Promise<{ refundPercent: number }>;
  resolveMatchBooking(input: {
    commandId: string;
    matchId: string;
    attemptId: string | null;
    action: 'withdraw' | 'cancel';
    venueRevision: number;
  }, bookingId: string): Promise<MatchBookingResolutionPayload>;
}

export class HttpVenueBookingClient implements VenueBookingClient {
  // Runtime normally configures VENUE_BOOKING_URL; the finance/venue internal
  // endpoint name is accepted as the same boundary for D39 schedulers/tests.
  constructor(private readonly baseUrl = process.env.VENUE_BOOKING_URL ?? process.env.VENUE_BOOKING_SERVICE_URL ?? 'http://localhost:3002') {}

  async getMatchContext(bookingId: string): Promise<VenueMatchContext | null> {
    const response = await venueFetch(
      `${this.baseUrl}/internal/bookings/${encodeURIComponent(bookingId)}/match-context`,
      { headers: internalServiceHeaders() },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw venueUnavailable();
    return venueMatchContextSchema.parse(await response.json());
  }

  async getMatchContexts(bookingIds: string[]): Promise<Array<VenueMatchContext | null>> {
    const response = await venueFetch(`${this.baseUrl}/internal/bookings/match-contexts`, {
      method: 'POST',
      headers: internalServiceHeaders(),
      body: JSON.stringify({ bookingIds }),
    });
    if (!response.ok) throw venueUnavailable();
    return z.object({ contexts: z.array(venueMatchContextSchema.nullable()) }).parse(await response.json()).contexts;
  }

  async getPlayerScheduleConflicts(
    userId: string,
    startAt: Date,
    endAt: Date,
    excludeBookingIds: string[] = [],
  ): Promise<VenueScheduleConflict[]> {
    const query = new URLSearchParams({
      userId,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    });
    excludeBookingIds.forEach((bookingId) => query.append('excludeBookingId', bookingId));
    const response = await venueFetch(`${this.baseUrl}/internal/players/schedule-conflicts?${query}`, {
      headers: internalServiceHeaders(),
    });
    if (!response.ok) throw new Error(`venue-booking schedule conflict lookup failed with ${response.status}`);
    return z.object({
      conflicts: z.array(z.object({
        bookingId: z.string().uuid(), startAt: z.string().datetime(), endAt: z.string().datetime(),
        court: z.object({ id: z.string().uuid(), name: z.string() }),
        venue: z.object({ id: z.string().uuid(), name: z.string(), address: z.string() }),
      })),
    }).parse(await response.json()).conflicts;
  }

  async activateMatchHold(bookingId: string, userId: string, deadlineAt: Date): Promise<void> {
    const response = await venueFetch(
      `${this.baseUrl}/internal/bookings/${encodeURIComponent(bookingId)}/activate-match-hold`,
      {
        method: 'POST',
        headers: internalServiceHeaders(),
        body: JSON.stringify({ userId, deadlineAt: deadlineAt.toISOString() }),
      },
    );
    if (!response.ok) throw new Error(`venue-booking activate match hold failed with ${response.status}`);
  }

  async createBookingFromHold(holdId: string, authorization: string): Promise<string> {
    const response = await venueFetch(`${this.baseUrl}/bookings`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body: JSON.stringify({ holdId }),
    });
    if (!response.ok) throw new Error(`venue-booking hold conversion failed with ${response.status}`);
    return z.object({ id: z.string() }).parse(await response.json()).id;
  }

  async cancelConfirmedBooking(bookingId: string, authorization: string) {
    const response = await venueFetch(
      `${this.baseUrl}/players/me/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { method: 'POST', headers: { authorization } },
    );
    if (!response.ok) throw new Error(`venue-booking confirmed cancellation failed with ${response.status}`);
    return z.object({ refundPercent: z.number().int().min(0).max(100) }).passthrough()
      .parse(await response.json());
  }

  async resolveMatchBooking(input: {
    commandId: string;
    matchId: string;
    attemptId: string | null;
    action: 'withdraw' | 'cancel';
    venueRevision: number;
  }, bookingId: string): Promise<MatchBookingResolutionPayload> {
    const response = await venueFetch(
      `${this.baseUrl}/internal/bookings/${encodeURIComponent(bookingId)}/match-resolution`,
      {
        method: 'POST',
        headers: { ...internalServiceHeaders(), 'content-type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
    if (!response.ok) {
      const body = await response.json().catch(() => null) as { error?: { code?: unknown } } | null;
      const code = typeof body?.error?.code === 'string' ? body.error.code : undefined;
      throw new VenueBookingRequestError(`venue-booking match resolution failed with ${response.status}`, response.status, code);
    }
    return z.object({
      commandId: z.string().uuid(), matchId: z.string().uuid(), bookingId: z.string().uuid(),
      attemptId: z.string().uuid().nullable(), action: z.enum(['settle', 'withdraw', 'cancel']),
      decision: z.enum(['confirmed', 'held_revoked', 'cancelled']),
      winningAttemptId: z.string().uuid().nullable(), venueRevision: z.number().int().nonnegative(),
    }).strict().parse(await response.json());
  }
}

import { DEMAND_WINDOW_DAYS, demandAggregate, type DemandHeatmap } from '@khoaluantn/ai/analytics';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';

/** BR-F05-03: cache theo cơ sở, TTL 1 giờ. Chỉ đọc DB (BR-F05-06). */
const TTL_MS = Number(process.env.DEMAND_HEATMAP_TTL_MS ?? 60 * 60_000);
const cache = new Map<string, { expiresAt: number; value: DemandHeatmap }>();

export function clearDemandCache() { cache.clear(); }

export async function getVenueDemand(venueId: string, now = new Date()): Promise<DemandHeatmap> {
  const hit = cache.get(venueId);
  if (hit && hit.expiresAt > now.getTime()) return hit.value;

  const courts = await prisma.court.findMany({
    where: { venueId, active: true },
    select: { id: true, operatingHours: true, pricingRules: { where: { effectiveFrom: { lte: now } } } },
  });
  if (courts.length === 0) {
    if (!(await prisma.venue.findUnique({ where: { id: venueId }, select: { id: true } }))) throw new AppError('VENUE_NOT_FOUND', 'Không tìm thấy cơ sở.', 404);
  }
  const bookings = await prisma.booking.findMany({
    where: {
      courtId: { in: courts.map((court) => court.id) },
      status: { in: ['confirmed', 'completed'] },
      startAt: { gte: new Date(now.getTime() - DEMAND_WINDOW_DAYS * 86_400_000), lt: now },
    },
    select: { startAt: true, endAt: true },
  });

  // Giờ mở cửa của cơ sở = hợp các sân; giá mỗi ô = giá thấp nhất giữa các sân (biểu giá mới nhất đang hiệu lực).
  const hours = new Map<number, { weekday: number; openMinute: number; closeMinute: number }>();
  const prices = new Map<string, { weekday: number; hour: number; price: number }>();
  for (const court of courts) {
    for (const item of court.operatingHours) {
      const current = hours.get(item.weekday);
      hours.set(item.weekday, current
        ? { weekday: item.weekday, openMinute: Math.min(current.openMinute, item.openMinute), closeMinute: Math.max(current.closeMinute, item.closeMinute) }
        : { weekday: item.weekday, openMinute: item.openMinute, closeMinute: item.closeMinute });
    }
    const latest = Math.max(0, ...court.pricingRules.map((rule) => rule.version));
    for (const rule of court.pricingRules.filter((item) => item.version === latest)) {
      for (let hour = Math.floor(rule.startMinute / 60); hour * 60 < rule.endMinute; hour += 1) {
        const key = `${rule.weekday}:${hour}`;
        const price = Number(rule.price);
        if (!prices.has(key) || prices.get(key)!.price > price) prices.set(key, { weekday: rule.weekday, hour, price });
      }
    }
  }

  const value = demandAggregate({ bookings, operatingHours: [...hours.values()], prices: [...prices.values()] });
  cache.set(venueId, { expiresAt: now.getTime() + TTL_MS, value });
  return value;
}

/** Báo cáo cho chủ sân: chỉ chủ sở hữu cơ sở được xem. */
export async function getManagedVenueDemand(userId: string, venueId: string, now = new Date()) {
  const venue = await prisma.venue.findUnique({ where: { id: venueId }, select: { provider: { select: { userId: true } } } });
  if (!venue) throw new AppError('VENUE_NOT_FOUND', 'Không tìm thấy cơ sở.', 404);
  if (venue.provider.userId !== userId) throw new AppError('FORBIDDEN_NOT_OWNER', 'Không phải chủ sở hữu cơ sở này.', 403);
  return getVenueDemand(venueId, now);
}

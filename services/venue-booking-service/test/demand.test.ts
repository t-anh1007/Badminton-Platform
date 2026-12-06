import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/lib/prisma.js';
import { createApp } from '../src/app.js';
import { clearDemandCache, getVenueDemand } from '../src/domain/demand.js';
import { createApprovedProvider, makeCourtSearchable, signTestAccessToken } from './helpers.js';

afterAll(async () => prisma.$disconnect());
beforeEach(() => clearDemandCache());

async function venueWithHistory(count: number) {
  const provider = await createApprovedProvider();
  const { venue, court } = await makeCourtSearchable(provider.id);
  const now = Date.now();
  for (let index = 0; index < count; index += 1) {
    // Mỗi ngày lùi 2 lượt liền nhau 18–20h giờ VN (11:00Z–13:00Z), không chồng giờ.
    const day = new Date(now - (Math.floor(index / 2) + 1) * 86_400_000);
    const startAt = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 11 + (index % 2)));
    await prisma.booking.create({ data: { courtId: court.id, startAt, endAt: new Date(startAt.getTime() + 3_600_000), source: 'marketplace', status: 'confirmed', priceSnapshot: 100000n, userId: '11111111-1111-4111-8111-111111111111' } });
  }
  return { provider, venue };
}

describe('F-05 — bản đồ nhiệt nhu cầu', () => {
  it('AC-F05-4: dưới 50 lượt đặt trong 30 ngày thì chưa đủ dữ liệu', async () => {
    const { venue } = await venueWithHistory(3);
    const response = await request(createApp()).get(`/venues/${venue.id}/demand`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'insufficient_data', bookingCount: 3, cells: [] });
  });

  it('AC-F05-1/7/8: đủ dữ liệu thì có heatmap, lần gọi thứ hai dùng cache, không ghi DB', async () => {
    const { venue } = await venueWithHistory(50);
    const before = await prisma.booking.count();
    const spy = vi.spyOn(prisma.booking, 'findMany');
    const first = await getVenueDemand(venue.id);
    const second = await getVenueDemand(venue.id);
    expect(first.status).toBe('ok');
    expect(first.cells.find((cell) => cell.hour === 18)?.level).toBe('hot');
    expect(second).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    expect(await prisma.booking.count()).toBe(before);
  });

  it('AC-F05-5: chỉ chủ cơ sở xem được báo cáo khung giờ ế', async () => {
    const { provider, venue } = await venueWithHistory(1);
    const app = createApp();
    const owner = await request(app).get(`/providers/me/venues/${venue.id}/demand`).set('Authorization', `Bearer ${signTestAccessToken(provider.userId, ['provider'])}`);
    expect(owner.status).toBe(200);
    const stranger = await request(app).get(`/providers/me/venues/${venue.id}/demand`).set('Authorization', `Bearer ${signTestAccessToken('22222222-2222-4222-8222-222222222222', ['provider'])}`);
    expect(stranger.status).toBe(403);
  });
});

import { describe, expect, it } from 'vitest';
import { HttpVenueBookingClient } from '../src/clients/venueBooking.js';

describe('HttpVenueBookingClient — Venue không phản hồi', () => {
  it('trả AppError 503 VENUE_BOOKING_UNAVAILABLE thay vì lỗi 500 lan dây chuyền', async () => {
    const client = new HttpVenueBookingClient('http://127.0.0.1:1');
    await expect(client.getMatchContexts(['00000000-0000-0000-0000-000000000000']))
      .rejects.toMatchObject({ httpStatus: 503, code: 'VENUE_BOOKING_UNAVAILABLE' });
    await expect(client.getMatchContext('00000000-0000-0000-0000-000000000000'))
      .rejects.toMatchObject({ httpStatus: 503, code: 'VENUE_BOOKING_UNAVAILABLE' });
  });
});

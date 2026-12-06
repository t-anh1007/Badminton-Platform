import { describe, expect, it } from 'vitest';
import { demandAggregate } from '../src/analytics/demandAggregate.js';

// Giờ Việt Nam = UTC+7: 19h VN thứ 2 ngày 2026-11-02 là 12:00Z.
const at = (day: number, hourVn: number, minutes = 60) => {
  const startAt = new Date(Date.UTC(2026, 10, 1 + day, hourVn - 7));
  return { startAt, endAt: new Date(startAt.getTime() + minutes * 60_000) };
};
const hours = [1, 2].map((weekday) => ({ weekday, openMinute: 16 * 60, closeMinute: 22 * 60 }));
const prices = [1, 2].flatMap((weekday) => [16, 17, 18, 19, 20, 21].map((hour) => ({ weekday, hour, price: hour >= 19 ? 150000 : 100000 })));

describe('demandAggregate (F-05, AC-F05-6)', () => {
  it('dưới ngưỡng thì báo chưa đủ dữ liệu (AC-F05-4)', () => {
    expect(demandAggregate({ bookings: [at(1, 19)], operatingHours: hours })).toMatchObject({ status: 'insufficient_data', cells: [] });
  });

  it('phân ba mức, gợi ý giờ vàng rẻ hơn và báo slot ế (AC-F05-2/3/5)', () => {
    // Thứ 2 (2026-11-02) và thứ 3: kín 19–21h, thưa 17h, trống 16h.
    const bookings = [1, 2].flatMap((day) => [
      ...Array.from({ length: 12 }, () => at(day, 19)), ...Array.from({ length: 12 }, () => at(day, 20)),
      ...Array.from({ length: 3 }, () => at(day, 17)), ...Array.from({ length: 2 }, () => at(day, 18)), at(day, 21),
    ]);
    const result = demandAggregate({ bookings, operatingHours: hours, prices });
    expect(result.status).toBe('ok');
    expect(new Set(result.cells.map((cell) => cell.level))).toEqual(new Set(['hot', 'warm', 'cold']));
    expect(result.cells.find((cell) => cell.weekday === 1 && cell.hour === 19)?.level).toBe('hot');
    expect(result.cells.find((cell) => cell.weekday === 1 && cell.hour === 16)?.level).toBe('cold');
    expect(result.goldenHours[0]).toMatchObject({ level: 'cold', price: 100000 });
    expect(result.playerTip).toContain('rẻ hơn');
    expect(result.slowSlots.every((cell) => cell.level === 'cold')).toBe(true);
  });

  it('lượt đặt vắt qua giờ được chia theo tỉ lệ', () => {
    const bookings = Array.from({ length: 50 }, () => at(1, 19, 90));
    const cells = demandAggregate({ bookings, operatingHours: hours }).cells;
    expect(cells.find((cell) => cell.weekday === 1 && cell.hour === 19)?.bookedHours).toBe(50);
    expect(cells.find((cell) => cell.weekday === 1 && cell.hour === 20)?.bookedHours).toBe(25);
  });
});

import { describe, expect, it } from 'vitest';
import {
  describeBookingSlots,
  vietnamDateEndExclusiveInstant,
  vietnamDateIdentifier,
  vietnamDateStartInstant,
  vietnamMinuteOfDay,
  vietnamMinuteToInstant,
  vietnamWeekday,
} from '../src/lib/vietnamTime.js';

describe('Vietnam calendar time', () => {
  const date = new Date('2026-08-23T00:00:00.000Z');

  it('maps a Vietnam date and minute to the persisted UTC instant', () => {
    expect(vietnamMinuteToInstant(date, 19 * 60).toISOString()).toBe('2026-08-23T12:00:00.000Z');
    expect(vietnamDateStartInstant(date).toISOString()).toBe('2026-08-22T17:00:00.000Z');
    expect(vietnamDateEndExclusiveInstant(date).toISOString()).toBe('2026-08-23T17:00:00.000Z');
  });

  it('reads persisted instants in Vietnam local time', () => {
    const instant = new Date('2026-08-23T12:00:00.000Z');
    expect(vietnamMinuteOfDay(instant)).toBe(19 * 60);
    expect(vietnamWeekday(instant)).toBe(0);
    expect(vietnamDateIdentifier(instant).toISOString()).toBe('2026-08-23T00:00:00.000Z');
  });
});

describe('describeBookingSlots', () => {
  it('liệt kê ngày giờ Việt Nam, tối đa 3 lượt', () => {
    const at = (iso: string) => new Date(iso);
    const one = { startAt: at('2026-12-09T23:00:00Z'), endAt: at('2026-12-10T00:00:00Z') };
    expect(describeBookingSlots([one])).toBe('10/12 06:00–07:00');
    expect(describeBookingSlots([one, one, one, one, one])).toBe('10/12 06:00–07:00, 10/12 06:00–07:00, 10/12 06:00–07:00 và 2 lượt khác');
  });
});

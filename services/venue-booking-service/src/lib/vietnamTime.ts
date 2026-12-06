export const VIETNAM_OFFSET_MINUTES = 7 * 60;

function shiftedToVietnam(value: Date): Date {
  return new Date(value.getTime() + VIETNAM_OFFSET_MINUTES * 60_000);
}

/** Date-only API values use midnight UTC as an identifier for a Vietnam date. */
export function vietnamDateStartInstant(date: Date): Date {
  const identifier = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  return new Date(identifier.getTime() - VIETNAM_OFFSET_MINUTES * 60_000);
}

export function vietnamDateEndExclusiveInstant(date: Date): Date {
  return new Date(vietnamDateStartInstant(date).getTime() + 24 * 60 * 60_000);
}

export function vietnamMinuteToInstant(date: Date, minute: number): Date {
  return new Date(vietnamDateStartInstant(date).getTime() + minute * 60_000);
}

export function vietnamMinuteOfDay(value: Date): number {
  const vietnam = shiftedToVietnam(value);
  return vietnam.getUTCHours() * 60 + vietnam.getUTCMinutes();
}

/** "dd/MM HH:mm–HH:mm, …" (tối đa 3 lượt) để câu báo chặn liệt kê đúng lịch bị vướng. */
export function describeBookingSlots(bookings: Array<{ startAt: Date; endAt: Date }>): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = (d: Date) => { const m = vietnamMinuteOfDay(d); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
  const day = (d: Date) => { const v = vietnamDateIdentifier(d); return `${pad(v.getUTCDate())}/${pad(v.getUTCMonth() + 1)}`; };
  const shown = bookings.slice(0, 3).map((b) => `${day(b.startAt)} ${clock(b.startAt)}–${clock(b.endAt)}`).join(', ');
  return bookings.length > 3 ? `${shown} và ${bookings.length - 3} lượt khác` : shown;
}

export function vietnamWeekday(value: Date): number {
  return shiftedToVietnam(value).getUTCDay();
}

/** Midnight UTC identifier used by the Closure.date date-only column. */
export function vietnamDateIdentifier(value: Date): Date {
  const vietnam = shiftedToVietnam(value);
  return new Date(Date.UTC(vietnam.getUTCFullYear(), vietnam.getUTCMonth(), vietnam.getUTCDate()));
}

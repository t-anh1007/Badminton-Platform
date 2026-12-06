// F-05 — Bản đồ nhiệt nhu cầu: hàm thống kê thuần, KHÔNG gọi LLM, không đọc/ghi DB (BR-F05-04/06).

export const MIN_BOOKINGS_FOR_HEATMAP = 50;
export const DEMAND_WINDOW_DAYS = 30;

export type DemandLevel = 'hot' | 'warm' | 'cold';

export interface DemandBooking { startAt: Date; endAt: Date }
export interface OperatingWindow { weekday: number; openMinute: number; closeMinute: number }
export interface HourPrice { weekday: number; hour: number; price: number }

export interface DemandCell { weekday: number; hour: number; bookedHours: number; level: DemandLevel; price: number | null }
export interface DemandHeatmap {
  status: 'ok' | 'insufficient_data';
  bookingCount: number;
  minBookings: number;
  cells: DemandCell[];
  /** Gợi ý giờ vàng cho người chơi: ô dễ đặt, rẻ nhất (template cố định, BR-F05-05). */
  goldenHours: DemandCell[];
  /** Báo cáo cho chủ sân: ô dưới P25 (AC-F05-5). */
  slowSlots: DemandCell[];
  playerTip: string | null;
}

const VN_OFFSET_MS = 7 * 3_600_000;
const WEEKDAY_LABEL = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** Percentile kiểu nearest-rank trên mảng đã sắp xếp tăng dần. */
function percentile(sorted: number[], p: number) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))]!;
}

export function hourLabel(cell: { weekday: number; hour: number }) {
  return `${WEEKDAY_LABEL[cell.weekday]} ${cell.hour}h–${cell.hour + 1}h`;
}

/** Tổng hợp số giờ đã đặt theo `weekday × hour` (giờ Việt Nam) trong các ô sân mở cửa,
 * phân mức theo percentile: ≥ P75 kín, P25–P75 trung bình, < P25 dễ đặt (BR-F05-01). */
export function demandAggregate(input: { bookings: DemandBooking[]; operatingHours: OperatingWindow[]; prices?: HourPrice[]; minBookings?: number }): DemandHeatmap {
  const minBookings = input.minBookings ?? MIN_BOOKINGS_FOR_HEATMAP;
  const empty = { bookingCount: input.bookings.length, minBookings, cells: [], goldenHours: [], slowSlots: [], playerTip: null };
  if (input.bookings.length < minBookings) return { status: 'insufficient_data', ...empty };

  const booked = new Map<string, number>();
  for (const booking of input.bookings) {
    // Cắt lượt đặt theo từng giờ đồng hồ; mỗi phần đóng góp tỉ lệ thời lượng trong giờ đó.
    for (let t = booking.startAt.getTime(); t < booking.endAt.getTime();) {
      const local = new Date(t + VN_OFFSET_MS);
      const hourEnd = t + (60 - local.getUTCMinutes()) * 60_000 - local.getUTCSeconds() * 1000 - local.getUTCMilliseconds();
      const until = Math.min(hourEnd, booking.endAt.getTime());
      const key = `${local.getUTCDay()}:${local.getUTCHours()}`;
      booked.set(key, (booked.get(key) ?? 0) + (until - t) / 3_600_000);
      t = until;
    }
  }

  const priceOf = new Map((input.prices ?? []).map((item) => [`${item.weekday}:${item.hour}`, item.price]));
  const raw: Array<Omit<DemandCell, 'level'>> = [];
  for (const window of input.operatingHours) {
    for (let hour = Math.floor(window.openMinute / 60); hour * 60 < window.closeMinute; hour += 1) {
      const key = `${window.weekday}:${hour}`;
      raw.push({ weekday: window.weekday, hour, bookedHours: Math.round((booked.get(key) ?? 0) * 100) / 100, price: priceOf.get(key) ?? null });
    }
  }
  const sorted = raw.map((cell) => cell.bookedHours).sort((a, b) => a - b);
  const p25 = percentile(sorted, 25); const p75 = percentile(sorted, 75);
  // Phân phối "phẳng" (p25 = p75, vd. sân mở 24h, đa số giờ trống): giờ cao hơn mặt bằng là
  // 'hot', giờ ở mặt bằng là 'cold' nếu có giờ cao hơn; mọi giờ bằng nhau thì 'warm'.
  const flat = p75 === p25;
  const hasPeak = (sorted.at(-1) ?? 0) > p75;
  const cells: DemandCell[] = raw.map((cell) => ({
    ...cell,
    level: flat
      ? cell.bookedHours > p75 ? 'hot' : cell.bookedHours < p75 || hasPeak ? 'cold' : 'warm'
      : cell.bookedHours >= p75 ? 'hot' : cell.bookedHours < p25 ? 'cold' : 'warm',
  }));

  const hot = cells.filter((cell) => cell.level === 'hot');
  const cold = cells.filter((cell) => cell.level === 'cold');
  const peakPrice = Math.max(0, ...hot.map((cell) => cell.price ?? 0));
  // Giờ vàng: dễ đặt và (nếu có giá) không đắt hơn giờ kín; ưu tiên rẻ rồi gần giờ kín.
  const goldenHours = cold
    .filter((cell) => cell.price === null || peakPrice === 0 || cell.price <= peakPrice)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0) || b.hour - a.hour)
    .slice(0, 3);
  const slowSlots = cold.slice().sort((a, b) => a.bookedHours - b.bookedHours || a.weekday - b.weekday || a.hour - b.hour);
  const busiest = hot.slice().sort((a, b) => b.bookedHours - a.bookedHours)[0];
  const playerTip = busiest && goldenHours[0]
    ? `Sân này thường kín ${hourLabel(busiest)}. Thử ${hourLabel(goldenHours[0])}${goldenHours[0].price !== null && goldenHours[0].price < peakPrice ? ' — rẻ hơn và dễ đặt' : ' — dễ đặt hơn'}.`
    : null;
  return { status: 'ok', bookingCount: input.bookings.length, minBookings, cells, goldenHours, slowSlots, playerTip };
}

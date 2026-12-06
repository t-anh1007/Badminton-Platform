/** Biểu giá sân theo hai mức: giá thường + (tùy chọn) một khung giờ cao điểm mỗi ngày. */
export interface PeakFields { peakStart: string; peakEnd: string; peakPrice: string }
export interface PricingRuleInput { weekday: number; startMinute: number; endMinute: number; price: number }

export const NO_PEAK: PeakFields = { peakStart: '', peakEnd: '', peakPrice: '' }

const toMinutes = (value: string) => { const [hours, minutes] = value.split(':').map(Number); return hours * 60 + minutes }
const toTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

/** Trả về các khung giá cho mọi ngày hoạt động, hoặc null nếu giá/khung cao điểm không hợp lệ. */
export function buildPricingRules(weekdays: number[], openTime: string, closeTime: string, hourlyPrice: string, peak: PeakFields): PricingRuleInput[] | null {
  const open = toMinutes(openTime); const close = toMinutes(closeTime); const price = Number(hourlyPrice)
  if (!Number.isSafeInteger(price) || price <= 0 || open >= close) return null
  let windows: Array<[number, number, number]> = [[open, close, price]]
  if (peak.peakPrice || peak.peakStart || peak.peakEnd) {
    if (!peak.peakPrice || !peak.peakStart || !peak.peakEnd) return null
    const start = toMinutes(peak.peakStart); const end = toMinutes(peak.peakEnd); const peakPrice = Number(peak.peakPrice)
    if (!Number.isSafeInteger(peakPrice) || peakPrice <= 0 || start < open || end > close || start >= end || start % 30 || end % 30) return null
    windows = ([[open, start, price], [start, end, peakPrice], [end, close, price]] as Array<[number, number, number]>).filter(([from, to]) => from < to)
  }
  return weekdays.flatMap((weekday) => windows.map(([startMinute, endMinute, windowPrice]) => ({ weekday, startMinute, endMinute, price: windowPrice })))
}

/** Đọc lại giá thường + khung cao điểm từ biểu giá đã lưu (theo ngày hoạt động đầu tiên):
 * 3 khung thì khung giữa là cao điểm; 2 khung thì khung giá cao hơn là cao điểm. */
export function readPricing(rules: Array<{ weekday: number; startMinute: number; endMinute: number; price: string }>): { hourlyPrice: string } & PeakFields {
  if (rules.length === 0) return { hourlyPrice: '100000', ...NO_PEAK }
  const firstDay = Math.min(...rules.map((rule) => rule.weekday))
  const day = rules.filter((rule) => rule.weekday === firstDay).sort((a, b) => a.startMinute - b.startMinute)
  const peak = day.length === 3 ? day[1]! : day.length === 2 ? (Number(day[0]!.price) > Number(day[1]!.price) ? day[0]! : day[1]!) : null
  const base = peak ? day.find((rule) => rule !== peak)! : day[0]!
  return peak && peak.price !== base.price
    ? { hourlyPrice: base.price, peakStart: toTime(peak.startMinute), peakEnd: toTime(peak.endMinute), peakPrice: peak.price }
    : { hourlyPrice: base.price, ...NO_PEAK }
}

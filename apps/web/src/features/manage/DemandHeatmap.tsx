import { useEffect, useState } from 'react'
import type { DemandCell, DemandHeatmap as Heatmap } from '../../api/venueBookingApi'
import { formatMoneyVnd } from '../../shared/lib/formatters'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
const LEVEL = { hot: ['bg-danger', 'Kín'], warm: ['bg-brand-yellow', 'Trung bình'], cold: ['bg-green-200', 'Dễ đặt'] } as const
const slot = (cell: DemandCell) => `${WEEKDAY_NAMES[cell.weekday]} ${cell.hour}h–${cell.hour + 1}h`

/** F-05 — lưới `thứ × giờ`; `audience="provider"` thêm báo cáo khung giờ ế. Chỉ hiển thị, không tự đổi giá. */
export function DemandHeatmap({ load, audience }: { load: () => Promise<Heatmap>; audience: 'player' | 'provider' }) {
  const [data, setData] = useState<Heatmap | null | 'error'>(null)
  useEffect(() => { let alive = true; load().then((value) => { if (alive) setData(value) }, () => { if (alive) setData('error') }); return () => { alive = false } }, [load])
  if (data === null) return <p className="text-sm text-ink-500">Đang tải phân tích nhu cầu…</p>
  if (data === 'error') return <p className="text-sm text-ink-500">Chưa tải được phân tích nhu cầu.</p>
  if (data.status === 'insufficient_data') return <p className="text-sm text-ink-500">Chưa đủ dữ liệu phân tích (cần ít nhất {data.minBookings} lượt đặt trong 30 ngày, hiện có {data.bookingCount}).</p>
  const hours = [...new Set(data.cells.map((cell) => cell.hour))].sort((a, b) => a - b)
  const byKey = new Map(data.cells.map((cell) => [`${cell.weekday}:${cell.hour}`, cell]))
  const days = [1, 2, 3, 4, 5, 6, 0].filter((day) => data.cells.some((cell) => cell.weekday === day))
  return <div className="grid gap-3">
    {audience === 'player' && data.playerTip && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{data.playerTip}</p>}
    <div className="overflow-x-auto"><table className="text-xs" aria-label="Bản đồ nhiệt nhu cầu theo thứ và giờ"><thead><tr><th /> {hours.map((hour) => <th key={hour} className="px-0.5 font-medium text-ink-500">{hour}h</th>)}</tr></thead><tbody>
      {days.map((day) => <tr key={day}><th className="pr-2 text-left font-medium text-ink-500">{WEEKDAYS[day]}</th>{hours.map((hour) => { const cell = byKey.get(`${day}:${hour}`); return <td key={hour} className="p-0.5">{cell ? <span title={`${slot(cell)}: ${LEVEL[cell.level][1]}`} aria-label={`${slot(cell)}: ${LEVEL[cell.level][1]}`} className={`block h-5 w-6 rounded ${LEVEL[cell.level][0]}`} /> : <span className="block h-5 w-6" />}</td> })}</tr>)}
    </tbody></table></div>
    <div className="flex flex-wrap gap-3 text-xs text-ink-500">{Object.values(LEVEL).map(([color, label]) => <span key={label} className="inline-flex items-center gap-1"><span className={`h-3 w-3 rounded ${color}`} />{label}</span>)}<span>Dựa trên {data.bookingCount} lượt đặt 30 ngày qua.</span></div>
    {audience === 'provider' && (data.slowSlots.length
      ? <div><p className="text-sm font-semibold text-ink-900">Khung giờ ế ({data.slowSlots.length})</p><ul className="mt-1 grid gap-1 text-sm text-ink-700">{data.slowSlots.slice(0, 6).map((cell) => <li key={`${cell.weekday}:${cell.hour}`}>{slot(cell)}: {cell.bookedHours} giờ đã đặt{cell.price !== null ? ` · giá ${formatMoneyVnd(cell.price)}` : ''} — cân nhắc giảm giá hoặc mở kèo giờ này.</li>)}</ul></div>
      : <p className="text-sm text-ink-500">Không có khung giờ nào lấp đầy thấp hơn mức thường.</p>)}
  </div>
}

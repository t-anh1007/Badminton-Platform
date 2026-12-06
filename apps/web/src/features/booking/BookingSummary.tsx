import type { BookingRange } from './selection.js'
import { formatDuration, formatMoneyVnd, formatTimeVi } from '../../shared/lib/formatters.js'

function formatDate(value: string) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export function BookingSummary({ venue, court, range }: { venue: string; court: string; range: BookingRange }) {
  return (
    <div className="mt-4 space-y-2 text-sm text-ink-500">
      <p>{venue} · {court}</p>
      <p>{formatDate(range.date)} · {formatTimeVi(range.startAt)}–{formatTimeVi(range.endAt)}</p>
      <p>{range.slotCount} khung giờ · {formatDuration(range.durationMinutes)}</p>
      <strong className="text-figures text-2xl text-ink-900">{formatMoneyVnd(range.totalPrice)}</strong>
    </div>
  )
}

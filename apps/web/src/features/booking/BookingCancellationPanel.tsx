import { useState } from 'react'
import { cancelMyBooking, getBookingDetail, type BookingSummary } from '../../api/venueBookingApi'
import { BookingCard } from './BookingCard.js'
import { BookingPaymentPanel } from './BookingPaymentPanel.js'
import { Button } from '../../shared/ui/ui'

export function BookingCancellationPanel({ bookings, cancellable, onChanged }: { bookings: BookingSummary[]; cancellable: boolean; onChanged: () => Promise<void> }) {
  const [pending, setPending] = useState<{ bookingId: string; refundPercent: number } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [payingId, setPayingId] = useState<string | null>(null)
  /** Lượt giữ chỗ còn hạn (rời trang đặt sân giữa chừng) vẫn thanh toán tiếp được tại đây. */
  const resumable = (booking: BookingSummary) => booking.status === 'held' && !booking.matchDepositPaid && !!booking.holdExpiresAt && new Date(booking.holdExpiresAt).getTime() > Date.now()
  const finishPayment = async (text: string) => { setPayingId(null); await onChanged(); setMessage(text) }
  const preview = async (booking: BookingSummary) => {
    setBusyId(booking.id); setMessage('')
    try { const detail = await getBookingDetail(booking.id); setPending({ bookingId: booking.id, refundPercent: detail.expectedRefundPercent }) }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Không thể xem mức hoàn.') }
    finally { setBusyId(null) }
  }
  const confirm = async (booking: BookingSummary) => {
    if (booking.status !== 'held' && pending?.bookingId !== booking.id) return
    setBusyId(booking.id); setMessage('')
    try { const result = await cancelMyBooking(booking.id); setPending(null); await onChanged(); setMessage(booking.status === 'held' ? 'Đã hủy giữ chỗ và giải phóng khung giờ.' : `Đã hủy lượt đặt sân và yêu cầu hoàn ${result.refundPercent}%.`) }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Không thể hủy lượt đặt sân.') }
    finally { setBusyId(null) }
  }
  return <section aria-label="Danh sách lượt đặt sân"><div className="space-y-3">{bookings.map((booking) => <div key={booking.id}><BookingCard booking={booking} cancellable={cancellable} busy={busyId === booking.id} preview={pending?.bookingId === booking.id ? pending.refundPercent : null} onPreview={() => void preview(booking)} onConfirm={() => void confirm(booking)} onDismiss={() => setPending(null)} />{resumable(booking) && (payingId === booking.id
    ? <div className="mt-2 rounded-2xl border border-line p-4"><BookingPaymentPanel bookingId={booking.id} holdExpiresAt={booking.holdExpiresAt!} onConfirmed={() => void finishPayment('Đã thanh toán lượt đặt sân.')} onRecover={() => void finishPayment('Giữ chỗ đã hết hạn, khung giờ đã được giải phóng.')} /></div>
    : <Button className="mt-2" size="sm" onClick={() => setPayingId(booking.id)}>Tiếp tục thanh toán</Button>)}</div>)}</div>{message && <p role="status" className="mt-3 text-sm">{message}</p>}</section>
}

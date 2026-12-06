import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BookingPaymentPanel } from './BookingPaymentPanel.js'
import { createBookingSepayIntent, payBookingBalance } from '../../api/financeApi.js'
import { waitForBookingTerminal } from '../../api/venueBookingApi.js'

vi.mock('../../api/financeApi.js', () => ({ payBookingBalance: vi.fn(), createBookingSepayIntent: vi.fn() }))
vi.mock('../../api/venueBookingApi.js', () => ({ waitForBookingTerminal: vi.fn() }))

beforeEach(() => { vi.clearAllMocks() })
afterEach(() => { cleanup(); vi.useRealTimers() })

it('pays the held booking, stops waiting at a confirmed terminal state and navigates', async () => {
  vi.mocked(payBookingBalance).mockResolvedValue({ message: 'ok' })
  vi.mocked(waitForBookingTerminal).mockResolvedValue({ booking: { id: 'internal-id', courtId: 'c1', startAt: '2026-08-15T06:00:00.000Z', endAt: '2026-08-15T07:00:00.000Z', status: 'confirmed', priceSnapshot: '180000', terminalStatus: 'confirmed' }, expectedRefundPercent: 0, courtChangeNote: null })
  const onConfirmed = vi.fn()
  render(<BookingPaymentPanel bookingId="internal-id" holdExpiresAt="2026-08-15T00:10:00.000Z" onConfirmed={onConfirmed} onRecover={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /thanh toán số dư/i }))
  await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1))
  expect(screen.queryByText(/Mã booking/i)).not.toBeInTheDocument()
})

it('shows recovery when polling observes a late cancellation', async () => {
  vi.mocked(waitForBookingTerminal).mockResolvedValue({ booking: { id: 'internal-id', courtId: 'c1', startAt: '', endAt: '', status: 'cancelled', priceSnapshot: '0', terminalStatus: 'cancelled' }, expectedRefundPercent: 0, courtChangeNote: null })
  render(<BookingPaymentPanel bookingId="internal-id" holdExpiresAt="2020-01-01T00:00:00.000Z" onConfirmed={vi.fn()} onRecover={vi.fn()} />)
  expect(await screen.findByText(/hết hạn hoặc đã bị hủy/i)).toBeInTheDocument()
})

it('disables payment and enters recovery when the backend expiry is reached after mount', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-08-15T00:00:00.000Z'))
  vi.mocked(waitForBookingTerminal).mockResolvedValue({ booking: { id: 'internal-id', courtId: 'c1', startAt: '', endAt: '', status: 'held', priceSnapshot: '0' }, expectedRefundPercent: 0, courtChangeNote: null })
  render(<BookingPaymentPanel bookingId="internal-id" holdExpiresAt="2026-08-15T00:00:01.000Z" onConfirmed={vi.fn()} onRecover={vi.fn()} />)
  await act(async () => { await vi.advanceTimersByTimeAsync(1100) })
  expect(screen.getByRole('button', { name: /thanh toán số dư/i })).toBeDisabled()
  expect(screen.getByRole('button', { name: /chọn lại khung giờ/i })).toBeInTheDocument()
})

it('DS-10(a): đang chờ chuyển khoản vẫn đổi được sang số dư để trả nốt', async () => {
  const confirmed = { booking: { id: 'internal-id', courtId: 'c1', startAt: '', endAt: '', status: 'confirmed', priceSnapshot: '180000', terminalStatus: 'confirmed' as const }, expectedRefundPercent: 0, courtChangeNote: null }
  vi.mocked(createBookingSepayIntent).mockResolvedValue({ intentId: 'i1', matchCode: 'M1', amount: '180000', payment: { bankCode: 'MB', accountNumber: '1', accountName: 'A', amount: '180000', matchCode: 'M1', qrImageUrl: 'https://qr.test/x.png' } })
  vi.mocked(waitForBookingTerminal).mockImplementationOnce(() => new Promise(() => undefined)).mockResolvedValue(confirmed)
  vi.mocked(payBookingBalance).mockResolvedValue({ message: 'ok' })
  const onConfirmed = vi.fn()
  render(<BookingPaymentPanel bookingId="internal-id" holdExpiresAt={new Date(Date.now() + 600_000).toISOString()} onConfirmed={onConfirmed} onRecover={vi.fn()} />)
  fireEvent.click(screen.getByRole('radio', { name: /chuyển khoản vietqr/i }))
  fireEvent.click(screen.getByRole('button', { name: /tạo mã sepay/i }))
  fireEvent.click(await screen.findByRole('button', { name: /đổi phương thức/i }))
  fireEvent.click(screen.getByRole('button', { name: /thanh toán số dư/i }))
  await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1))
  expect(payBookingBalance).toHaveBeenCalledWith('internal-id')
})

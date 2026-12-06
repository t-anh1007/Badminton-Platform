import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMatchOrganizerContributionSepayIntent, getMyWallets, payMatchOrganizerContributionBalance } from '../../api/financeApi.js'
import { getMatchDetail, waitForMatchOpen } from '../../api/matchApi.js'
import { MatchDepositCheckout } from './MatchDepositCheckout.js'

vi.mock('../../api/financeApi.js', () => ({ getMyWallets: vi.fn(), payMatchOrganizerContributionBalance: vi.fn(), createMatchOrganizerContributionSepayIntent: vi.fn() }))
vi.mock('../../api/matchApi.js', () => ({ waitForMatchOpen: vi.fn(), getMatchDetail: vi.fn() }))
const future = '2026-08-23T03:10:00.000Z'
const sepayIntent = { intentId: 'pi1', matchCode: 'KLTORG01', amount: '60000', payment: { bankCode: 'MBBank', accountNumber: '0123456789', accountName: 'COURTIN', amount: '60000', matchCode: 'KLTORG01', qrImageUrl: 'https://qr.test/code' } }

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date('2026-08-23T03:00:00.000Z'))
  // Phần góp của chủ kèo do backend trả (kèo đơn 7:3 giá 120.000đ -> 84.000đ).
  vi.mocked(getMatchDetail).mockResolvedValue({ funding: { organizerContribution: '84000' } } as never)
  vi.mocked(getMyWallets).mockResolvedValue([{ id: 'wallet-1', walletType: 'personal', available: '250000', pending: '0', reserved: '0', currency: 'VND' }])
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks() })

it('shows the organizer contribution returned by the backend and waits for the match to open', async () => {
  vi.mocked(payMatchOrganizerContributionBalance).mockResolvedValue({} as never)
  vi.mocked(waitForMatchOpen).mockResolvedValue({ status: 'open' } as never)
  const onPaid = vi.fn()
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={vi.fn()} />)
  expect(screen.getByText('Phần góp của chủ kèo')).toBeInTheDocument()
  expect(await screen.findByText('84.000đ')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  await waitFor(() => expect(onPaid).toHaveBeenCalledWith('m1'))
  expect(waitForMatchOpen).toHaveBeenCalledWith('m1')
})

it('shows the personal wallet balance in VND next to the balance method', async () => {
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={vi.fn()} onExpired={vi.fn()} />)
  expect(await screen.findByText('Hiện có 250.000đ')).toBeInTheDocument()
})

it('shows a balance error and allows retrying', async () => {
  vi.mocked(payMatchOrganizerContributionBalance).mockRejectedValue(new Error('Số dư không đủ.'))
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={vi.fn()} onExpired={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Số dư không đủ.')
  expect(screen.getByRole('button', { name: 'Thanh toán số dư' })).toBeEnabled()
})

it('retries the organizer deposit while finance initializes the contribution', async () => {
  vi.mocked(payMatchOrganizerContributionBalance)
    .mockRejectedValueOnce(Object.assign(new Error('Không tìm thấy phần góp organizer.'), { code: 'MATCH_CONTRIBUTION_NOT_FOUND' }))
    .mockResolvedValue({} as never)
  vi.mocked(waitForMatchOpen).mockResolvedValue({ status: 'open' } as never)
  const onPaid = vi.fn()
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={vi.fn()} />)

  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  await Promise.resolve()
  await vi.advanceTimersByTimeAsync(500)

  await waitFor(() => expect(payMatchOrganizerContributionBalance).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(onPaid).toHaveBeenCalledWith('m1'))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('redirects after balance payment under React StrictMode', async () => {
  vi.mocked(payMatchOrganizerContributionBalance).mockResolvedValue({} as never)
  vi.mocked(waitForMatchOpen)
    .mockRejectedValueOnce(new Error('pending'))
    .mockResolvedValue({ status: 'open' } as never)
  const onPaid = vi.fn()
  render(<StrictMode><MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={vi.fn()} /></StrictMode>)
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  await waitFor(() => expect(onPaid).toHaveBeenCalledWith('m1'))
})

it('renders SePay and does not finish while payment is pending', async () => {
  vi.mocked(createMatchOrganizerContributionSepayIntent).mockResolvedValue(sepayIntent as never)
  vi.mocked(waitForMatchOpen).mockImplementation(() => new Promise(() => {}))
  const onPaid = vi.fn()
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={vi.fn()} />)
  fireEvent.click(screen.getByRole('radio', { name: /Chuyển khoản VietQR/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo mã SePay' }))
  expect(await screen.findByText(sepayIntent.matchCode)).toBeInTheDocument()
  expect(waitForMatchOpen).toHaveBeenCalledWith('m1', { intervalMs: 2_500, attempts: 240 })
  expect(onPaid).not.toHaveBeenCalled()
})

it('does not expire while payment confirmation is in progress', async () => {
  vi.mocked(payMatchOrganizerContributionBalance).mockResolvedValue({} as never)
  let resolveOpen!: (value: never) => void
  vi.mocked(waitForMatchOpen).mockImplementation(() => new Promise((resolve) => { resolveOpen = resolve }))
  const onPaid = vi.fn(); const onExpired = vi.fn()
  render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={onExpired} />)
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  await vi.advanceTimersByTimeAsync(10 * 60_000)
  expect(onExpired).not.toHaveBeenCalled()
  resolveOpen({ status: 'open' } as never)
  await waitFor(() => expect(onPaid).toHaveBeenCalledWith('m1'))
})

it('expires before payment and never calls paid after unmount', async () => {
  const onPaid = vi.fn(); const onExpired = vi.fn()
  const view = render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={onExpired} />)
  await vi.advanceTimersByTimeAsync(10 * 60_000)
  expect(onExpired).toHaveBeenCalledTimes(1)
  view.unmount()
  expect(onPaid).not.toHaveBeenCalled()
})

it('does not call paid when confirmation resolves after unmount', async () => {
  vi.mocked(payMatchOrganizerContributionBalance).mockResolvedValue({} as never)
  let resolveOpen!: (value: never) => void
  vi.mocked(waitForMatchOpen).mockImplementation(() => new Promise((resolve) => { resolveOpen = resolve }))
  const onPaid = vi.fn()
  const view = render(<MatchDepositCheckout matchId="m1" fullPrice="120000" holdExpiresAt={future} onPaid={onPaid} onExpired={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán số dư' }))
  await waitFor(() => expect(waitForMatchOpen).toHaveBeenCalled())
  view.unmount()
  resolveOpen({ status: 'open' } as never)
  await Promise.resolve()
  expect(onPaid).not.toHaveBeenCalled()
})

it('rejects cancelled match status instead of treating it as paid', async () => {
  const actual = await vi.importActual<typeof import('../../api/matchApi.js')>('../../api/matchApi.js')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'cancelled' }) }))
  await expect(actual.waitForMatchOpen('m1', { attempts: 1, intervalMs: 0 })).rejects.toThrow('không còn ở trạng thái')
  vi.unstubAllGlobals()
})

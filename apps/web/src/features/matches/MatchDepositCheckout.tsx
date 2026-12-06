import { useEffect, useRef, useState } from 'react'
import { createMatchOrganizerContributionSepayIntent, getMyWallets, payMatchOrganizerContributionBalance, type SepayIntent } from '../../api/financeApi.js'
import { formatMoneyVnd } from '../../shared/lib/formatters.js'
import { getMatchDetail, waitForMatchOpen } from '../../api/matchApi.js'
import { SepayPayBox } from '../booking/SepayPayBox.js'
import { Button } from '../../shared/ui/ui.js'
import { HoldTimer, PaymentMethodPicker } from '../booking/PaymentMethodPicker.js'

type Phase = 'selecting' | 'paying' | 'confirming' | 'expired' | 'failed'

const ORGANIZER_CONTRIBUTION_RETRY_MS = 500
const ORGANIZER_CONTRIBUTION_RETRY_ATTEMPTS = 5

function isOrganizerContributionInitializing(error: unknown) {
  return (error as { code?: unknown } | null)?.code === 'MATCH_CONTRIBUTION_NOT_FOUND'
}

async function retryOrganizerContribution<T>(request: () => Promise<T>): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < ORGANIZER_CONTRIBUTION_RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await request()
    } catch (error) {
      lastError = error
      if (!isOrganizerContributionInitializing(error) || attempt === ORGANIZER_CONTRIBUTION_RETRY_ATTEMPTS - 1) throw error
      await new Promise<void>((resolve) => window.setTimeout(resolve, ORGANIZER_CONTRIBUTION_RETRY_MS))
    }
  }
  throw lastError
}

export function MatchDepositCheckout({ matchId, fullPrice, holdExpiresAt, onPaid, onExpired }: { matchId: string; fullPrice: string; holdExpiresAt: string; onPaid: (matchId: string) => void; onExpired: () => void }) {
  const [method, setMethod] = useState<'balance' | 'sepay'>('balance')
  const [phase, setPhase] = useState<Phase>('selecting')
  const [remaining, setRemaining] = useState(() => Math.max(0, new Date(holdExpiresAt).getTime() - Date.now()))
  const [error, setError] = useState('')
  const [sepay, setSepay] = useState<SepayIntent | null>(null)
  const [walletBalance, setWalletBalance] = useState<string | null>(null)
  const [walletBalanceUnavailable, setWalletBalanceUnavailable] = useState(false)
  const expired = useRef(false)
  const mounted = useRef(true)
  const phaseRef = useRef<Phase>('selecting')
  // Phần góp của chủ kèo do backend tính theo tỷ lệ/hình thức; React không tự chia giá sân.
  const [deposit, setDeposit] = useState<string | null>(null)

  const updatePhase = (next: Phase) => { phaseRef.current = next; setPhase(next) }

  useEffect(() => {
    // React StrictMode runs setup -> cleanup -> setup once in development.
    // Restore the flag in setup so a successful payment is not mistaken for
    // an update on an unmounted checkout.
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    let active = true
    void getMatchDetail(matchId)
      .then((detail) => { if (active) setDeposit(detail.funding?.organizerContribution ?? detail.funding?.viewerAdditionalAmountDue ?? null) })
      .catch(() => undefined)
    return () => { active = false }
  }, [matchId])

  useEffect(() => {
    let active = true
    void getMyWallets()
      .then((wallets) => {
        if (!active) return
        const personalWallet = wallets.find((wallet) => wallet.walletType === 'personal')
        if (personalWallet) setWalletBalance(personalWallet.available)
        else setWalletBalanceUnavailable(true)
      })
      .catch(() => { if (active) setWalletBalanceUnavailable(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    // Recover when payment completed while the UI was remounting or waiting
    // for the event-driven transition. This is read-only and never charges
    // the contribution a second time.
    void waitForMatchOpen(matchId, { attempts: 1, intervalMs: 0 })
      .then(() => { if (mounted.current && !expired.current) onPaid(matchId) })
      .catch(() => undefined)
  }, [matchId, onPaid])

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, new Date(holdExpiresAt).getTime() - Date.now())
      setRemaining(next)
      if (next === 0 && !expired.current && phaseRef.current !== 'paying' && phaseRef.current !== 'confirming') {
        expired.current = true
        updatePhase('expired')
        onExpired()
      }
    }
    tick()
    const timer = window.setInterval(tick, 1_000)
    return () => window.clearInterval(timer)
  }, [holdExpiresAt, onExpired])

  const pay = async () => {
    updatePhase('paying'); setError('')
    try {
      if (method === 'balance') await retryOrganizerContribution(() => payMatchOrganizerContributionBalance(matchId))
      else setSepay(await retryOrganizerContribution(() => createMatchOrganizerContributionSepayIntent(matchId)))
      if (!mounted.current || expired.current) return
      updatePhase('confirming')
      if (method === 'sepay') {
        const intervalMs = 2_500
        const remainingMs = Math.max(0, new Date(holdExpiresAt).getTime() - Date.now())
        await waitForMatchOpen(matchId, { intervalMs, attempts: Math.max(1, Math.ceil(remainingMs / intervalMs)) })
      } else {
        await waitForMatchOpen(matchId)
      }
      if (mounted.current && !expired.current) onPaid(matchId)
    } catch (caught) {
      if (!mounted.current || expired.current) return
      updatePhase('failed')
      setError(caught instanceof Error ? caught.message : 'Không thể xác nhận khoản cọc.')
    }
  }

  const disabled = phase === 'paying' || phase === 'confirming' || phase === 'expired'
  return <div className="mt-5 space-y-4" aria-live="polite">
    <div className="rounded-xl bg-canvas p-4 text-sm text-ink-600">
      <div className="flex justify-between gap-3"><span>Giá sân</span><strong className="text-figures text-ink-900">{formatMoneyVnd(fullPrice)}</strong></div>
      <div className="mt-2 flex justify-between gap-3"><span className="font-semibold text-ink-900">Phần góp của chủ kèo</span><strong className="text-figures text-brand-navy">{deposit ? formatMoneyVnd(deposit) : 'Đang tải…'}</strong></div>
      <p className="mt-3">Khoản này giữ sân và mở kèo tìm người chơi. Người tham gia đóng phần của mình trước hạn chốt kèo.</p>
      <p className="mt-1">Không đủ người trước hạn chốt kèo thì kèo tự hủy và tiền được hoàn vào ví của bạn.</p>
    </div>
    <HoldTimer remainingMs={remaining} label="Thời gian thanh toán còn" />
    {!sepay && <PaymentMethodPicker label="Phương thức thanh toán cọc" value={method} disabled={disabled} balance={walletBalance !== null ? walletBalance : walletBalanceUnavailable ? null : undefined} onChange={setMethod} />}
    {!sepay && <Button size="lg" className="w-full" disabled={disabled} onClick={() => void pay()}>{phase === 'confirming' ? 'Đang xác nhận…' : method === 'balance' ? 'Thanh toán số dư' : 'Tạo mã SePay'}</Button>}
    {sepay && <SepayPayBox payment={sepay.payment} />}
    {error && <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">{error}</p>}
  </div>
}

import { BusinessCode } from '../../shared/ui/BusinessCode.js';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookingCancellationPanel } from '../booking/BookingCancellationPanel';
import { presentLedgerEntry } from '../../shared/lib/presenters';
import { DisputePanel } from '../results/DisputePanel';
import { Avatar, Button, EmptyState, Modal, SegmentedControl, SelectInput, SurfaceCard, Tabs, TextInput } from '../../shared/ui/ui';
import { authorizeAvatarUpload, changePassword, commitAvatarUpload, getMyProfile, updateMyProfile, uploadAvatarFile, type ProfileResult } from '../../api/accountApi';
import { cancelMyPersonalWithdrawal, createPersonalWithdrawal, createTopupIntent, getMyPersonalWithdrawals, getMyWallets, getWalletLedger, type SepayIntent, type WalletLedgerEntry, type WalletRow, type WithdrawalRow } from '../../api/financeApi';
import { SepayPayBox } from '../booking/SepayPayBox.js';
import { PersonalWithdrawalModal } from '../finance/PersonalWithdrawalModal.js';
import { getMyBookingHistory, getMyUpcomingBookings, type BookingSummary } from '../../api/venueBookingApi';
import { RoleBadge } from '../../shared/ui/RoleBadge';
import type { UserRole } from '../../session/session';
import { RouteState } from '../../shared/ui/RouteState.js';
import { Icon } from '../../shared/ui/Icon';
import { formatDateTimeVi, formatMoneyVnd } from '../../shared/lib/formatters.js';
import { getMyConfirmedMatches, type MyConfirmedMatch } from '../../api/matchApi.js';
import { MatchHistoryPanel } from '../matches/MatchHistoryPanel.js';
import { useLiveDataRefresh } from '../../realtime/dataInvalidation.js';

type Tab = 'bookings' | 'history' | 'wallet';
type Period = 'upcoming' | 'past' | 'cancelled' | 'disputes';

const money = (value?: string) => formatMoneyVnd(value ?? '0');

export function ProfilePage() {
  const [params, setParams] = useSearchParams();
  // ?tab=disputes (liên kết cũ) mở thẳng bộ lọc Tranh chấp trong tab Đặt sân & kèo.
  const tab: Tab = params.get('tab') === 'wallet' ? 'wallet' : params.get('tab') === 'history' ? 'history' : 'bookings';
  const [profile, setProfile] = useState<ProfileResult | null>(null);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [ledgerByWallet, setLedgerByWallet] = useState<Record<string, WalletLedgerEntry[]>>({});
  const [upcoming, setUpcoming] = useState<BookingSummary[]>([]);
  const [past, setPast] = useState<BookingSummary[]>([]);
  const [confirmedMatches, setConfirmedMatches] = useState<MyConfirmedMatch[]>([]);
  const [period, setPeriod] = useState<Period>(() => (params.get('tab') === 'disputes' ? 'disputes' : 'upcoming'));
  const [ledgerLimit, setLedgerLimit] = useState(10);
  const [message, setMessage] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState('100000');
  const [topupIntent, setTopupIntent] = useState<SepayIntent | null>(null);
  const [topupBaseline, setTopupBaseline] = useState('0');
  const [topupState, setTopupState] = useState<'idle' | 'pending' | 'completed' | 'timeout'>('idle');
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [form, setForm] = useState({ displayName: '', phone: '', visibility: 'public' as 'public' | 'private' });
  const [password, setPassword] = useState({ current: '', next: '' });
  const [passwordNotice, setPasswordNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Làm mới nền (sự kiện realtime) không bật màn "Đang tải" để không unmount
  // biểu mẫu/toast đang mở (VT-08, DS-11).
  const loadPage = useCallback(async (background = false) => {
    if (!background) { setPageLoading(true); setPageError(''); }
    try {
      const [nextProfile, nextWallets, nextUpcoming, nextPast, nextMatches, nextWithdrawals] = await Promise.all([getMyProfile(), getMyWallets(), getMyUpcomingBookings(), getMyBookingHistory(), getMyConfirmedMatches(), getMyPersonalWithdrawals()]);
        setProfile(nextProfile);
        setWallets(nextWallets);
        setUpcoming(nextUpcoming);
        setPast(nextPast);
        setConfirmedMatches(nextMatches.matches);
        setWithdrawals(nextWithdrawals);
        setForm({
          displayName: nextProfile.playerProfile?.displayName ?? '',
          phone: nextProfile.phone ?? '',
          visibility: nextProfile.playerProfile?.visibility ?? 'public',
        });
        const ledgers = await Promise.all(nextWallets.map(async (wallet) => [wallet.id, (await getWalletLedger(wallet.id)).entries] as const));
        setLedgerByWallet(Object.fromEntries(ledgers));
    } catch (caught) {
      if (!background) setPageError(caught instanceof Error ? caught.message : 'Không thể tải hồ sơ.');
    } finally {
      setPageLoading(false);
    }
  }, []);
  useEffect(() => { void loadPage(); }, [loadPage]);
  useLiveDataRefresh(() => {
    if (!editOpen && !passwordOpen && !topupOpen && !withdrawOpen) return loadPage(true);
  });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateMyProfile(form);
      setProfile(await getMyProfile());
      window.dispatchEvent(new Event('courtin:profile-change'));
      setEditOpen(false);
      setMessage('Đã cập nhật hồ sơ.');
    } catch (caught) {
      setMessage((caught as Error).message);
    }
  };

  const changeAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setMessage('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.'); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage('Ảnh đại diện không được vượt quá 8 MiB.'); return; }
    setAvatarUploading(true);
    try {
      const mimeType = file.type as 'image/jpeg' | 'image/png' | 'image/webp';
      const authorization = await authorizeAvatarUpload(mimeType);
      await uploadAvatarFile(authorization, file);
      const nextProfile = await commitAvatarUpload(authorization.objectKey, mimeType);
      setProfile(nextProfile);
      setMessage('Đã cập nhật ảnh đại diện.');
      window.dispatchEvent(new Event('courtin:profile-change'));
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Không thể cập nhật ảnh đại diện.');
    } finally { setAvatarUploading(false); }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await changePassword({
        currentPassword: password.current,
        newPassword: password.next,
        currentRefreshToken: localStorage.getItem('refreshToken') ?? undefined,
      });
      setPassword({ current: '', next: '' });
      setPasswordNotice({ tone: 'success', text: 'Đổi mật khẩu thành công.' });
    } catch (caught) {
      setPasswordNotice({ tone: 'error', text: caught instanceof Error ? caught.message : 'Không thể đổi mật khẩu.' });
    }
  };

  const openPasswordModal = () => {
    setPasswordNotice(null);
    setPasswordOpen(true);
  };

  const closePasswordModal = () => {
    setPasswordNotice(null);
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setPasswordOpen(false);
  };

  const createTopup = async () => {
    if (!/^\d+$/.test(topupAmount) || BigInt(topupAmount) < 1_000n) {
      setMessage('Số tiền nạp tối thiểu là 1.000đ.');
      return;
    }
    try {
      setTopupBaseline(wallets.find((wallet) => wallet.walletType === 'personal')?.available ?? '0');
      const intent = await createTopupIntent(topupAmount);
      setTopupIntent(intent);
      setTopupState('pending');
    } catch (caught) {
      setMessage((caught as Error).message);
    }
  };

  const submitWithdrawal = async (body: { amount: string; bankCode: string; bankAccountNumber: string; bankAccountName: string }) => {
    setWithdrawBusy(true);
    try {
      await createPersonalWithdrawal(body);
      const [nextWallets, nextWithdrawals] = await Promise.all([getMyWallets(), getMyPersonalWithdrawals()]);
      setWallets(nextWallets); setWithdrawals(nextWithdrawals); setWithdrawOpen(false);
      setMessage('Đã gửi yêu cầu rút tiền.');
    } catch (caught) { setMessage((caught as Error).message); }
    finally { setWithdrawBusy(false); }
  };

  const cancelWithdrawal = async (id: string) => {
    setWithdrawBusy(true);
    try {
      await cancelMyPersonalWithdrawal(id);
      const [nextWallets, nextWithdrawals] = await Promise.all([getMyWallets(), getMyPersonalWithdrawals()]);
      setWallets(nextWallets); setWithdrawals(nextWithdrawals); setWithdrawOpen(false);
      setMessage('Đã hủy yêu cầu rút tiền.');
    } catch (caught) { setMessage((caught as Error).message); }
    finally { setWithdrawBusy(false); }
  };

  useEffect(() => {
    if (!topupIntent || topupState !== 'pending') return;
    let active = true;
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const nextWallets = await getMyWallets();
        if (!active) return;
        const nextPersonal = nextWallets.find((wallet) => wallet.walletType === 'personal');
        if (nextPersonal && BigInt(nextPersonal.available) > BigInt(topupBaseline)) {
          setWallets(nextWallets);
          setTopupState('completed');
          setMessage('Đã ghi nhận tiền nạp vào ví.');
          window.setTimeout(() => {
            setTopupOpen(false);
            setTopupIntent(null);
            setTopupState('idle');
          }, 4000);
          return;
        }
      } catch {
        // Giữ trạng thái chờ; người dùng vẫn có thể đóng modal và kiểm tra ví sau.
      }
      if (attempts >= 20 && active) setTopupState('timeout');
    };
    const timer = window.setInterval(() => { void poll(); }, 1_500);
    return () => { active = false; window.clearInterval(timer); };
  }, [topupBaseline, topupIntent, topupState]);


  const reloadBookings = async () => {
    const [nextUpcoming, nextPast] = await Promise.all([getMyUpcomingBookings(), getMyBookingHistory()]);
    setUpcoming(nextUpcoming);
    setPast(nextPast);
  };

  const allBookings = [...upcoming, ...past];
  const cancelledBookings = allBookings.filter((booking) => booking.status === 'cancelled');
  const bookings = period === 'cancelled'
    ? cancelledBookings
    : (period === 'upcoming' ? upcoming : past).filter((booking) => booking.status !== 'cancelled');
  const matchesForPeriod = period === 'cancelled' || period === 'disputes' ? [] : confirmedMatches.filter((match) => match.status !== 'cancelled' && (
    period === 'upcoming' ? new Date(match.endAt) >= new Date() : new Date(match.endAt) < new Date()
  ));
  const personal = wallets.find((wallet) => wallet.walletType === 'personal');
  const freeWithdrawLeft = (() => {
    const left = BigInt(personal?.dailyFreeWithdrawal ?? '1000000') - BigInt(personal?.withdrawnToday ?? '0');
    return (left > 0n ? left : 0n).toString();
  })();
  const activePersonalWithdrawal = withdrawals.find((row) => row.status === 'pending' || row.status === 'partially_paid') ?? null;
  const ledgerEntries = wallets.flatMap((wallet) => (ledgerByWallet[wallet.id] ?? []).map((entry) => ({ ...entry, walletType: wallet.walletType }))).sort((left, right) => new Date(right.ts).getTime() - new Date(left.ts).getTime());

  if (pageLoading) return <main className="page-container py-8 sm:py-12"><RouteState variant="loading" title="Đang tải hồ sơ và giao dịch" /></main>;
  if (pageError) return <main className="page-container py-8 sm:py-12"><RouteState variant="error" title="Không thể tải hồ sơ" description={pageError} onRetry={() => void loadPage()} /></main>;

  return (
    <main className="page-container py-8 sm:py-12">
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SurfaceCard>
            <label className="group relative inline-grid cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-brand-navy">
              <Avatar label={profile?.playerProfile?.displayName ?? 'N'} src={profile?.playerProfile?.avatarUrl} alt="Ảnh đại diện tài khoản" className="h-20 w-20 text-xl" />
              <span className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-brand-navy text-white shadow-sm" aria-hidden="true">
                {avatarUploading ? '…' : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 4l1.5 2H20a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h4l1.5-2h5z"/><circle cx="12" cy="13" r="3"/></svg>}
              </span>
              <input aria-label="Đổi ảnh đại diện" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={avatarUploading} onChange={(event) => void changeAvatar(event)} />
            </label>
            <h1 className="mt-4 text-h2">Hồ sơ của tôi</h1>
            <p className="mt-1 font-semibold text-ink-900">{profile?.playerProfile?.displayName}</p>
            <p className="mt-1 text-sm text-ink-500">{profile?.email}</p><BusinessCode code={profile?.businessCode} label="Mã tài khoản" />
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Vai trò tài khoản">{profile?.roles.filter((role): role is UserRole => role === 'player' || role === 'provider' || role === 'admin').map((role) => <RoleBadge key={role} role={role} />)}</div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              {([['Sắp tới', upcoming.filter((booking) => booking.status !== 'cancelled').length], ['Đã qua', past.filter((booking) => booking.status !== 'cancelled').length], ['Đã hủy', cancelledBookings.length]] as const).map(([label, count]) => <div key={label} className="rounded-xl bg-canvas px-1 py-2.5"><p className="text-figures text-xl font-semibold text-brand-navy">{count}</p><p className="text-xs text-ink-500">{label}</p></div>)}
            </div>
            <Link to="/passport" className="mt-3 flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-brand-navy hover:bg-green-100">Hồ sơ thi đấu<Icon name="chevronRight" className="h-4 w-4" /></Link>
            <Button tone="secondary" size="sm" className="mt-5 w-full" onClick={() => setEditOpen(true)}>Cập nhật thông tin</Button>
            <Button tone="ghost" className="mt-2 w-full" onClick={openPasswordModal}>Đổi mật khẩu</Button>
          </SurfaceCard>
        </aside>

        <section>
          <Tabs
            tabs={[{ value: 'bookings', label: 'Đặt sân & kèo' }, { value: 'history', label: 'Lịch sử đấu' }, { value: 'wallet', label: 'Ví' }]}
            value={tab}
            onChange={(next) => setParams({ tab: next })}
          />
          {message && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-700">{message}</p>}

          {tab === 'bookings' && (
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3"><SegmentedControl options={[{ value: 'upcoming', label: 'Sắp tới' }, { value: 'past', label: 'Đã qua' }, { value: 'cancelled', label: 'Đã hủy' }, { value: 'disputes', label: 'Tranh chấp' }]} value={period} onChange={(next) => setPeriod(next as Period)} /><Link to="/venues"><Button size="sm">Đặt sân mới</Button></Link></div>
              {matchesForPeriod.length > 0 && (
                <section className="mt-4" aria-label="Kèo đã tham gia">
                  <div className="space-y-3">
                    {matchesForPeriod.map((match) => (
                      <Link key={match.id} to={`/matches/${match.id}`} className="surface-card block p-4 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-raised)]">
                        <div className="flex justify-between gap-3"><div><p className="font-semibold">{match.venue.name} — {match.court.name}</p><BusinessCode code={match.businessCode} label="Mã kèo" /><p className="mt-1 text-sm text-ink-500">{formatDateTimeVi(match.startAt)}</p><p className="mt-2 inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-brand-navy">Kèo đã tham gia · Đã xác nhận</p></div><strong className="text-figures text-brand-navy">{formatMoneyVnd(match.feePerSlot)}</strong></div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              {period === 'disputes' ? <div className="mt-4"><DisputePanel /></div> : <div className="mt-4">{bookings.length ? <BookingCancellationPanel bookings={bookings} cancellable={period === 'upcoming'} onChanged={reloadBookings} /> : matchesForPeriod.length === 0 ? <EmptyState title="Chưa có lượt đặt sân" description="Khi bạn đặt sân hoặc tham gia kèo, lịch sử sẽ hiển thị tại đây." /> : null}</div>}
            </div>
          )}

          {tab === 'history' && <MatchHistoryPanel matches={confirmedMatches} />}

          {tab === 'wallet' && (
            <div className="mt-6">
              <SurfaceCard>
                <p className="courtin-kicker">Ví cá nhân</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:divide-x sm:divide-line">
                  <div><p className="text-sm text-ink-500">Tổng số dư</p><p className="text-figures mt-1 text-2xl font-medium">{money(personal?.available)}</p></div>
                  <div className="sm:pl-5"><p className="text-sm text-ink-500">Hôm nay còn rút miễn phí</p><p className="text-figures mt-1 text-xl font-medium text-success">{money(freeWithdrawLeft)}</p><p className="mt-1 text-xs text-ink-500">Miễn phí 1.000.000đ/ngày, phần vượt chịu phí 1%</p></div>
                </div>
                <div className="mt-5 flex gap-2 border-t border-line pt-4"><Button className="flex-1" onClick={() => { setTopupIntent(null); setTopupState('idle'); setTopupOpen(true); }}>Nạp tiền</Button><Button tone="secondary" className="flex-1" onClick={() => setWithdrawOpen(true)}>Rút tiền</Button></div>
              </SurfaceCard>
              <SurfaceCard className="mt-6"><h2 className="text-h3">Giao dịch gần đây</h2>{ledgerEntries.length ? <><ul className="mt-4 divide-y divide-line">{ledgerEntries.slice(0, ledgerLimit).map((entry) => { const shown = presentLedgerEntry(entry); return <li key={entry.id} className="flex items-center justify-between gap-4 py-3 text-sm"><div><p className="font-medium text-ink-900">{shown.title}</p>{shown.subtitle && <p className="mt-1 text-ink-700">{shown.subtitle}</p>}<p className="mt-1 text-xs text-ink-500">Giao dịch lúc {formatDateTimeVi(entry.ts)}</p></div><strong className={`text-figures ${shown.amountTone === 'debit' ? 'text-danger' : 'text-green-700'}`}>{shown.amountTone === 'debit' ? '' : '+'}{money(entry.amount)}</strong></li>})}</ul>{ledgerEntries.length > ledgerLimit && <Button tone="secondary" size="sm" className="mt-3 w-full" onClick={() => setLedgerLimit((limit) => limit + 10)}>Xem thêm giao dịch</Button>}</> : <p className="mt-3 text-sm text-ink-500">Chưa có giao dịch.</p>}</SurfaceCard>
            </div>
          )}

        </section>
      </div>

      <Modal open={editOpen} title="Cập nhật thông tin" onClose={() => setEditOpen(false)}>
        <form onSubmit={save} className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">Tên hiển thị<TextInput required value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Số điện thoại<TextInput value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Hiển thị<SelectInput value={form.visibility} onChange={(event) => setForm({ ...form, visibility: event.target.value as 'public' | 'private' })}><option value="public">Công khai</option><option value="private">Riêng tư</option></SelectInput></label>
          <Button type="submit">Lưu thay đổi</Button>
        </form>
      </Modal>

      <Modal open={passwordOpen} title="Đổi mật khẩu" onClose={closePasswordModal}>
        <form onSubmit={savePassword} className="grid gap-4">
          {passwordNotice && <p role={passwordNotice.tone === 'error' ? 'alert' : 'status'} aria-live="polite" className={`rounded-xl p-3 text-sm ${passwordNotice.tone === 'error' ? 'bg-danger-bg text-danger' : 'bg-success-bg text-success'}`}>{passwordNotice.text}</p>}
          <label className="grid gap-1.5 text-sm font-medium">Mật khẩu hiện tại<div className="relative"><TextInput type={showCurrentPassword ? 'text' : 'password'} required value={password.current} onChange={(event) => setPassword({ ...password, current: event.target.value })} className="pr-12" /><button type="button" aria-label={showCurrentPassword ? 'Ẩn mật khẩu hiện tại' : 'Hiển thị mật khẩu hiện tại'} aria-pressed={showCurrentPassword} onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[var(--radius-control)] text-ink-500 hover:text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">{showCurrentPassword ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 4.2A10.7 10.7 0 0112 4c5.5 0 9.3 4.6 10 8-.3 1.4-1.2 3.1-2.7 4.6M6.2 6.2C4.2 7.8 2.7 10.1 2 12c.7 3.4 4.5 8 10 8 1.4 0 2.7-.3 3.8-.8"/></> : <><path d="M2 12s3.5-8 10-8 10 8 10 8-3.5 8-10 8S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></div></label>
          <label className="grid gap-1.5 text-sm font-medium">Mật khẩu mới<div className="relative"><TextInput type={showNewPassword ? 'text' : 'password'} required minLength={8} value={password.next} onChange={(event) => setPassword({ ...password, next: event.target.value })} className="pr-12" /><button type="button" aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiển thị mật khẩu mới'} aria-pressed={showNewPassword} onClick={() => setShowNewPassword(!showNewPassword)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[var(--radius-control)] text-ink-500 hover:text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">{showNewPassword ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 4.2A10.7 10.7 0 0112 4c5.5 0 9.3 4.6 10 8-.3 1.4-1.2 3.1-2.7 4.6M6.2 6.2C4.2 7.8 2.7 10.1 2 12c.7 3.4 4.5 8 10 8 1.4 0 2.7-.3 3.8-.8"/></> : <><path d="M2 12s3.5-8 10-8 10 8 10 8-3.5 8-10 8S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></div></label>
          <Button type="submit">Đổi mật khẩu</Button>
        </form>
      </Modal>

      <Modal open={topupOpen} title="Nạp tiền bằng SePay" onClose={() => { setTopupOpen(false); if (topupState === 'completed') { setTopupIntent(null); setTopupState('idle'); } }}>
        <div className="grid gap-4">
          <p className="text-sm text-danger">Tiền bạn chủ động nạp vào ví không thể rút về tài khoản ngân hàng.</p>
          {topupState === 'completed' ? (
            <div role="status" aria-live="assertive" className="rounded-xl border-2 border-green-500 bg-green-50 p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success text-white" aria-hidden="true"><Icon name="check" className="h-7 w-7" /></div>
              <h3 className="mt-3 text-h3 text-green-700">Nạp tiền thành công!</h3>
              {topupIntent && <p className="mt-1 text-figures text-2xl font-bold text-green-700">+{formatMoneyVnd(topupIntent.payment.amount)}</p>}
              <p className="mt-2 text-sm text-ink-500">Số dư ví đã được cập nhật. Cửa sổ sẽ tự đóng…</p>
              <Button className="mt-4" onClick={() => { setTopupOpen(false); setTopupIntent(null); setTopupState('idle'); }}>Đóng ngay</Button>
            </div>
          ) : (
            <>
              {!topupIntent ? <>
                <label className="grid gap-1.5 text-sm font-medium">Số tiền (VNĐ)<TextInput inputMode="numeric" min="1000" type="number" value={topupAmount} onChange={(event) => setTopupAmount(event.target.value)} /></label>
                <div className="flex flex-wrap gap-2">{['100000', '200000', '500000'].map((amount) => <button key={amount} type="button" onClick={() => setTopupAmount(amount)} className={`min-h-9 rounded-full border px-4 text-sm font-semibold ${topupAmount === amount ? 'border-brand-navy bg-brand-navy text-surface' : 'border-line text-ink-700 hover:border-brand-navy'}`}>{formatMoneyVnd(amount)}</button>)}</div>
                <div className="flex gap-2" data-testid="personal-topup-actions"><Button tone="secondary" className="flex-1" onClick={() => setTopupOpen(false)}>Hủy</Button><Button className="flex-1" onClick={() => void createTopup()}>Tạo mã chuyển khoản</Button></div>
              </> : <div role="status" aria-live="polite"><SepayPayBox payment={topupIntent.payment} />{topupState === 'timeout' && <p className="mt-3 text-sm text-ink-500">Chưa thấy giao dịch. Bạn có thể kiểm tra lại ví sau.</p>}</div>}
            </>
          )}
        </div>
      </Modal>
      <PersonalWithdrawalModal open={withdrawOpen} available={personal?.available ?? '0'} freeLeft={freeWithdrawLeft} active={activePersonalWithdrawal} busy={withdrawBusy} onClose={() => setWithdrawOpen(false)} onSubmit={(body) => void submitWithdrawal(body)} onCancel={(id) => void cancelWithdrawal(id)} />
    </main>
  );
}

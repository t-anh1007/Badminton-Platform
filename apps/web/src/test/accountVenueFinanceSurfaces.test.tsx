import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ProfilePage } from '../features/profile/ProfilePage.js'
import { VenueListPage } from '../features/venues/VenueListPage.js'
import { DisputePanel } from '../features/results/DisputePanel.js'
import { AuthForm } from '../features/auth/AuthForm.js'
import { ResetPasswordPage } from '../features/auth/ResetPasswordPage.js'
import { SessionProvider } from '../session/SessionProvider.js'
import { createTopupIntent, createDispute, createPersonalWithdrawal } from '../api/financeApi.js'
import { authorizeAvatarUpload, changePassword, commitAvatarUpload, register, requestPasswordReset, resendVerificationEmail, resetPassword, updateMyProfile, uploadAvatarFile, verifyEmail, verifyPasswordResetCode } from '../api/accountApi.js'
import { searchVenues } from '../api/venueBookingApi.js'
import { getMyConfirmedMatches } from '../api/matchApi.js'

vi.mock('../api/accountApi.js', () => ({
  getMyProfile: vi.fn().mockResolvedValue({ id: 'u1', email: 'player@example.com', phone: '0900000000', roles: ['player', 'provider'], playerProfile: { displayName: 'Người chơi A', avatarUrl: 'https://cdn.example/avatar.webp', visibility: 'public' } }),
  updateMyProfile: vi.fn().mockResolvedValue({}), changePassword: vi.fn().mockResolvedValue({}),
  authorizeAvatarUpload: vi.fn().mockResolvedValue({ objectKey: 'profile/avatars/u1/new.webp', uploadUrl: 'https://storage.test/put', headers: {}, expiresAt: 'x' }),
  uploadAvatarFile: vi.fn().mockResolvedValue(undefined),
  commitAvatarUpload: vi.fn().mockResolvedValue({ id: 'u1', email: 'player@example.com', phone: '0900000000', roles: ['player', 'provider'], playerProfile: { displayName: 'Người chơi A', avatarUrl: 'https://cdn.example/new.webp', visibility: 'public' } }),
  register: vi.fn().mockResolvedValue({ message: 'Đã gửi mã' }), verifyEmail: vi.fn().mockResolvedValue({ message: 'Đã xác minh' }), resendVerificationEmail: vi.fn().mockResolvedValue({ message: 'Đã gửi lại' }),
  login: vi.fn(), refreshSession: vi.fn(), logout: vi.fn(), requestPasswordReset: vi.fn().mockResolvedValue({ message: 'Đã gửi mã' }), verifyPasswordResetCode: vi.fn().mockResolvedValue({ resetToken: 'safe-reset-token' }), resetPassword: vi.fn().mockResolvedValue({ message: 'Đã đổi mật khẩu' }),
}))
vi.mock('../api/financeApi.js', () => ({
  getMyWallets: vi.fn().mockResolvedValue([{ id: 'wallet-safe', walletType: 'personal', available: '140000', dailyFreeWithdrawal: '1000000', withdrawnToday: '880000', pending: '0', reserved: '0', currency: 'VND' }]),
  getWalletLedger: vi.fn().mockResolvedValue({ wallet: {}, entries: [] }),
  getMyPersonalWithdrawals: vi.fn().mockResolvedValue([]),
  createPersonalWithdrawal: vi.fn().mockResolvedValue({ id: 'pw1', amount: '100000', walletType: 'personal', status: 'pending', transferCode: 'WDP1' }),
  cancelMyPersonalWithdrawal: vi.fn().mockResolvedValue({}),
  createTopupIntent: vi.fn().mockResolvedValue({ intentId: 'must-not-render', matchCode: 'KLTABC123', amount: '100000', payment: { bankCode: 'MBBank', accountNumber: '0123456789', accountName: 'CAU LONG PLATFORM', amount: '100000', matchCode: 'KLTABC123', qrImageUrl: 'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=100000&des=KLTABC123' } }),
  getEligibleDisputeBookings: vi.fn().mockResolvedValue([{ bookingId: 'booking-must-not-render', venueId: 'venue-id', gross: '180000', endAt: '2026-08-15T09:00:00Z', deadlineAt: '2026-08-16T09:00:00Z' }]),
  getMyDisputes: vi.fn().mockResolvedValue([]), createDispute: vi.fn().mockResolvedValue({}),
  authorizeDisputeEvidence: vi.fn(), uploadDisputeEvidence: vi.fn(),
}))
vi.mock('../api/venueBookingApi.js', () => ({
  getMyUpcomingBookings: vi.fn().mockResolvedValue([]), getMyBookingHistory: vi.fn().mockResolvedValue([]),
  getVenueDetail: vi.fn().mockResolvedValue({ id: 'venue-id', name: 'Sân Phú Nhuận' }),
  searchVenues: vi.fn().mockResolvedValue([]),
}))
vi.mock('../api/matchApi.js', () => ({
  getMyConfirmedMatches: vi.fn().mockResolvedValue({ matches: [] }),
}))

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(() => { cleanup(); vi.clearAllMocks() })

it('shows account roles/avatar and updates all editable profile fields', async () => {
  render(<MemoryRouter initialEntries={['/profile']}><ProfilePage /></MemoryRouter>)
  expect(await screen.findByAltText('Ảnh đại diện tài khoản')).toHaveAttribute('src', 'https://cdn.example/avatar.webp')
  expect(screen.getByText('Người chơi')).toBeInTheDocument()
  expect(screen.getByText('Chủ sân')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Đổi ảnh đại diện'), { target: { files: [new File(['avatar'], 'avatar.webp', { type: 'image/webp' })] } })
  await waitFor(() => expect(authorizeAvatarUpload).toHaveBeenCalledWith('image/webp'))
  expect(uploadAvatarFile).toHaveBeenCalled()
  await waitFor(() => expect(commitAvatarUpload).toHaveBeenCalledWith('profile/avatars/u1/new.webp', 'image/webp'))
  fireEvent.click(screen.getByRole('button', { name: 'Cập nhật thông tin' }))
  fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: 'Tên mới' } })
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0911111111' } })
  fireEvent.change(screen.getByLabelText('Hiển thị'), { target: { value: 'private' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await waitFor(() => expect(updateMyProfile).toHaveBeenCalledWith({ displayName: 'Tên mới', phone: '0911111111', visibility: 'private' }))
  fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
  fireEvent.change(screen.getByLabelText('Mật khẩu hiện tại'), { target: { value: 'OldPassword1' } })
  fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'NewPassword1' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đổi mật khẩu' }))
  await waitFor(() => expect(changePassword).toHaveBeenCalledWith({ currentPassword: 'OldPassword1', newPassword: 'NewPassword1', currentRefreshToken: undefined }))
})

it('supports registration, verification and resend without losing the email', async () => {
  render(<MemoryRouter><SessionProvider><AuthForm initialMode="register" /></SessionProvider></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Tên hiển thị'), { target: { value: 'Người chơi mới' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.com' } })
  fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Password1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  await waitFor(() => expect(register).toHaveBeenCalledWith({ email: 'new@example.com', password: 'Password1', displayName: 'Người chơi mới' }))
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lại email xác minh' }))
  await waitFor(() => expect(resendVerificationEmail).toHaveBeenCalledWith('new@example.com'))
  fireEvent.change(screen.getByLabelText('Mã xác minh'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Xác minh email' }))
  await waitFor(() => expect(verifyEmail).toHaveBeenCalledWith({ email: 'new@example.com', code: '123456' }))
})

it('supports forgot password with an email code before allowing a new password', async () => {
  render(<MemoryRouter initialEntries={['/reset-password']}><ResetPasswordPage /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'player@example.com' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))
  await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledWith('player@example.com'))
  expect(screen.getByRole('heading', { name: 'Xác minh mã' })).toBeInTheDocument()
  expect(screen.getByText('05:00')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Mã xác minh'), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Xác minh mã' }))
  await waitFor(() => expect(verifyPasswordResetCode).toHaveBeenCalledWith({ email: 'player@example.com', code: '123456' }))
  fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'NewPassword1' } })
  fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu'), { target: { value: 'NewPassword1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu mật khẩu mới' }))
  await waitFor(() => expect(resetPassword).toHaveBeenCalledWith({ token: 'safe-reset-token', newPassword: 'NewPassword1' }))
})

it('renders a safe top-up instruction with copy action and no intent UUID', async () => {
  render(<MemoryRouter initialEntries={['/profile?tab=wallet']}><ProfilePage /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Nạp tiền' }))
  fireEvent.click(screen.getByRole('button', { name: 'Tạo mã chuyển khoản' }))
  expect(await screen.findByText('KLTABC123')).toBeInTheDocument()
  expect(screen.queryByText('must-not-render')).not.toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Chép' })[1]!)
  await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('KLTABC123'))
  expect(createTopupIntent).toHaveBeenCalledWith('100000')
})

it('ignores radius in list view and only applies it in map view', async () => {
  render(<MemoryRouter initialEntries={['/venues']}><VenueListPage /></MemoryRouter>)
  await waitFor(() => expect(searchVenues).toHaveBeenCalledWith(expect.not.objectContaining({ radiusKm: expect.anything() })))
  fireEvent.change(screen.getByLabelText('Bán kính'), { target: { value: '20' } })
  fireEvent.click(screen.getByRole('button', { name: /Mọi mức/ }))
  fireEvent.change(screen.getByLabelText('Giá tối thiểu (nhập tay)'), { target: { value: '100000' } })
  fireEvent.change(screen.getByLabelText('Giá tối đa (nhập tay)'), { target: { value: '250000' } })
  fireEvent.change(screen.getByLabelText('Sắp xếp'), { target: { value: 'price' } })
  fireEvent.change(screen.getByLabelText('Ngày chơi'), { target: { value: '2026-08-15' } })
  fireEvent.change(screen.getByLabelText('Giờ bắt đầu'), { target: { value: '08:00' } })
  fireEvent.change(screen.getByLabelText('Giờ kết thúc'), { target: { value: '10:30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Tìm sân' }))
  await waitFor(() => expect(searchVenues).toHaveBeenLastCalledWith(expect.objectContaining({ minPrice: 100000, maxPrice: 250000, sortBy: 'price', date: '2026-08-15', startMinute: 480, endMinute: 630 })))
  expect(searchVenues).toHaveBeenLastCalledWith(expect.not.objectContaining({ radiusKm: expect.anything() }))

  fireEvent.click(screen.getByRole('tab', { name: 'Bản đồ' }))
  await waitFor(() => expect(searchVenues).toHaveBeenLastCalledWith(expect.objectContaining({ radiusKm: 20 })))
})

it('shows the daily free withdrawal allowance, the over-limit fee and keeps both modal actions on one row', async () => {
  render(<MemoryRouter initialEntries={['/profile?tab=wallet']}><ProfilePage /></MemoryRouter>)
  expect(await screen.findByText('Tổng số dư')).toBeInTheDocument()
  expect(screen.getByText('Hôm nay còn rút miễn phí').nextElementSibling).toHaveTextContent('120.000đ')

  fireEvent.click(screen.getByRole('button', { name: 'Rút tiền' }))
  const withdrawalDialog = screen.getByRole('dialog')
  expect(within(withdrawalDialog).getByText('Rút miễn phí tới 1.000.000đ mỗi ngày. Phần vượt chịu phí 1%, trừ vào số tiền nhận.')).toBeInTheDocument()
  fireEvent.change(within(withdrawalDialog).getByLabelText('Số tiền rút'), { target: { value: '140000' } })
  expect(within(withdrawalDialog).getByText(/Phí vượt hạn mức/)).toHaveTextContent('Phí vượt hạn mức: 200đ · Bạn nhận về: 139.800đ')
  const withdrawalActions = within(withdrawalDialog).getByTestId('personal-withdrawal-actions')
  expect(withdrawalActions).toHaveClass('flex')
  expect(within(withdrawalActions).getByRole('button', { name: 'Hủy' })).toBeInTheDocument()
  fireEvent.change(within(withdrawalDialog).getByLabelText('Số tiền rút'), { target: { value: '100000' } })
  fireEvent.change(within(withdrawalDialog).getByLabelText('Mã ngân hàng'), { target: { value: 'VCB' } })
  fireEvent.change(within(withdrawalDialog).getByLabelText('Số tài khoản nhận'), { target: { value: '0123' } })
  fireEvent.change(within(withdrawalDialog).getByLabelText('Tên chủ tài khoản'), { target: { value: 'NGUYEN TUAN ANH' } })
  fireEvent.click(within(withdrawalActions).getByRole('button', { name: 'Gửi yêu cầu rút tiền' }))
  await waitFor(() => expect(createPersonalWithdrawal).toHaveBeenCalledWith(expect.objectContaining({ amount: '100000' })))

  fireEvent.click(screen.getByRole('button', { name: 'Nạp tiền' }))
  const topupDialog = screen.getByRole('dialog')
  expect(within(topupDialog).getByText('Tiền bạn chủ động nạp vào ví không thể rút về tài khoản ngân hàng.')).toHaveClass('text-danger')
  expect(within(topupDialog).getByTestId('personal-topup-actions')).toHaveClass('flex')
})

it('shows a confirmed match in booking history with a link for the participant', async () => {
  vi.mocked(getMyConfirmedMatches).mockResolvedValueOnce({ matches: [{
    id: 'match-confirmed', status: 'confirmed', participationRole: 'participant', participationLabel: 'Kèo đã tham gia', teamSide: 'B', result: null, cancellation: null, feePerSlot: '90000',
    startAt: new Date(Date.now() + 60_000).toISOString(), endAt: new Date(Date.now() + 3_600_000).toISOString(),
    court: { id: 'court-1', name: 'Sân 1' }, venue: { id: 'venue-1', name: 'Sân Linh Xuân', address: 'Thủ Đức', lat: 10.8, lng: 106.7 },
  }] })
  render(<MemoryRouter initialEntries={['/profile']}><ProfilePage /></MemoryRouter>)
  expect(await screen.findByText('Kèo đã tham gia · Đã xác nhận')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Sân Linh Xuân/ })).toHaveAttribute('href', '/matches/match-confirmed')
})

it('creates a booking-first dispute with category, contact phone and no exposed UUID', async () => {
  render(<DisputePanel />)
  fireEvent.click(await screen.findByRole('button', { name: 'Báo vấn đề' }))
  expect(screen.getByText('Sân Phú Nhuận')).toBeInTheDocument()
  expect(screen.queryByText(/booking-must-not-render/)).not.toBeInTheDocument()
  expect(screen.getByLabelText('Số điện thoại liên hệ')).toHaveValue('0900000000')
  fireEvent.click(screen.getByLabelText('Sân đóng cửa / không thể chơi'))
  fireEvent.change(screen.getByLabelText('Mô tả vấn đề'), { target: { value: 'Cổng sân khóa khi tôi đến.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
  await waitFor(() => expect(createDispute).toHaveBeenCalledWith({
    bookingId: 'booking-must-not-render', reason: 'Sân đóng cửa / không thể chơi — Cổng sân khóa khi tôi đến.',
    contactPhone: '0900000000', evidence: [],
  }))
})

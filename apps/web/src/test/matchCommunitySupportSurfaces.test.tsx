import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MatchDetailPage } from '../features/matches/MatchDetailPage.js'
import { PassportPage } from '../features/passport/PassportPage.js'
import { CommunityPage } from '../features/community/CommunityPage.js'
import { CommunityDetailPage } from '../features/community/CommunityDetailPage.js'
import { SupportPage } from '../features/support/SupportPage.js'
import { cancelMatch, getMatchDetail, getMyScheduleConflicts, requestMatchJoin, withdrawMatchJoin } from '../api/matchApi.js'
import { createMatchJoinSepayIntent, payMatchJoinBalance, payMatchOrganizerContributionBalance } from '../api/financeApi.js'
import { submitMatchEvaluation } from '../api/passportApi.js'
import {
  addSupportTicketMessage,
  createCommunityComment,
  createCommunityReport,
  createSupportTicket,
  editCommunityPost,
  removeCommunityComment,
  removeCommunityPost,
} from '../api/communityApi.js'

vi.mock('../api/matchApi.js', () => ({
  getMatchDetail: vi.fn(), getMyScheduleConflicts: vi.fn().mockResolvedValue({ conflicts: [] }), requestMatchJoin: vi.fn().mockResolvedValue({}), withdrawMatchJoin: vi.fn().mockResolvedValue({}), cancelMatch: vi.fn().mockResolvedValue({}),
}))
vi.mock('../api/financeApi.js', () => ({
  payMatchJoinBalance: vi.fn().mockResolvedValue({}), createMatchJoinSepayIntent: vi.fn().mockResolvedValue({ intentId: 'participant-intent-hidden', matchCode: 'KLTJOIN01', amount: '45000', payment: { bankCode: 'MBBank', accountNumber: '0123456789', accountName: 'CAU LONG PLATFORM', amount: '45000', matchCode: 'KLTJOIN01', qrImageUrl: 'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=45000&des=KLTJOIN01' } }),
  payMatchOrganizerContributionBalance: vi.fn().mockResolvedValue({}), createMatchOrganizerContributionSepayIntent: vi.fn().mockResolvedValue({ intentId: 'organizer-intent-hidden', matchCode: 'KLTORG01', amount: '45000', payment: { bankCode: 'MBBank', accountNumber: '0123456789', accountName: 'CAU LONG PLATFORM', amount: '45000', matchCode: 'KLTORG01', qrImageUrl: 'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=45000&des=KLTORG01' } }),
}))
vi.mock('../api/rewardApi', () => ({ listMyRewardPayouts: vi.fn().mockResolvedValue({ items: [] }), PAYOUT_STATUS_LABELS: {} }))
vi.mock('../api/passportApi.js', () => ({
  api: vi.fn().mockRejectedValue(new Error('offline')),
  getMatchHistory: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 5 }),
  getOwnPassport: vi.fn().mockResolvedValue({ userId: 'owner-user-id', singles: null, doubles: null, canDeclare: { singles: true, doubles: true }, badges: [], evaluationScore: null, evaluationCount: 0, flaggedEvaluationCount: 0, recentMatches: [{ id: 'match-id-must-not-render', bookingId: 'booking-id-must-not-render', completedAt: new Date().toISOString(), evaluationCandidates: [{ userId: 'candidate-id-must-not-render', submitted: false }] }] }),
  getPublicPassport: vi.fn(), declarePassportTier: vi.fn(), submitMatchEvaluation: vi.fn().mockResolvedValue({}),
}))
const { post, comment, ticket } = vi.hoisted(() => {
  const post = { id: 'post-internal-id', authorUserId: 'player-internal-uuid', body: 'Hẹn giao lưu cuối tuần', status: 'published', createdAt: '2026-08-15T00:00:00Z', editedAt: null, commentCount: 1, images: [] }
  const comment = { id: 'comment-internal-id', postId: post.id, authorUserId: 'player-internal-uuid', body: 'Tôi tham gia', status: 'published', createdAt: '2026-08-15T01:00:00Z' }
  const ticket = { id: 'ticket-internal-uuid', requesterUserId: 'player-internal-uuid', subject: 'Không thấy lịch đặt sân', status: 'open', createdAt: '2026-08-15T02:00:00Z' }
  return { post, comment, ticket }
})
vi.mock('../api/communityApi.js', () => ({
  getCommunitySession: vi.fn(() => ({ userId: 'player-internal-uuid', roles: ['player'] })),
  listCommunityPosts: vi.fn().mockResolvedValue({ posts: [post] }),
  listOwnPosts: vi.fn().mockResolvedValue({ posts: [post] }),
  getCommunityPost: vi.fn().mockResolvedValue({ ...post, comments: [comment] }),
  createCommunityPost: vi.fn(), authorizeCommunityPostImage: vi.fn(), authorizeTicketEvidence: vi.fn(), uploadAuthorizedFile: vi.fn(),
  editCommunityPost: vi.fn().mockResolvedValue({ ...post, body: 'Nội dung đã sửa', editedAt: '2026-08-15T03:00:00Z' }),
  removeCommunityPost: vi.fn().mockResolvedValue({ ...post, status: 'removed' }),
  createCommunityComment: vi.fn().mockResolvedValue({ ...comment, id: 'new-comment', body: 'Bình luận mới' }),
  removeCommunityComment: vi.fn().mockResolvedValue({ ...comment, status: 'removed' }),
  createCommunityReport: vi.fn().mockResolvedValue({ id: 'report-internal-id', reporterUserId: 'player-internal-uuid', targetType: 'post', targetId: post.id, reason: 'Nội dung quảng cáo', status: 'open', createdAt: '2026-08-15T03:00:00Z' }),
  listOwnReports: vi.fn().mockResolvedValue({ reports: [{ id: 'report-internal-id', reporterUserId: 'player-internal-uuid', targetType: 'post', targetId: post.id, reason: 'Nội dung quảng cáo', status: 'open', createdAt: '2026-08-15T03:00:00Z' }] }),
  listSupportTickets: vi.fn().mockResolvedValue({ tickets: [ticket] }),
  getSupportTicket: vi.fn().mockResolvedValue({ ...ticket, messages: [{ id: 'message-internal-id', ticketId: ticket.id, senderUserId: 'player-internal-uuid', senderRole: 'player', body: 'Nhờ kiểm tra giúp', createdAt: '2026-08-15T02:00:00Z' }] }),
  createSupportTicket: vi.fn().mockResolvedValue(ticket),
  addSupportTicketMessage: vi.fn().mockResolvedValue({ id: 'reply-id', ticketId: ticket.id, senderUserId: 'player-internal-uuid', senderRole: 'player', body: 'Tôi bổ sung thông tin', createdAt: '2026-08-15T04:00:00Z' }),
  setSupportTicketStatus: vi.fn(),
}))

const detail = (actions: Record<string, unknown>) => ({
  id: 'match-1', capacity: 4, openSlots: 2, paymentPending: false, feePerSlot: '45000', skillMin: 'beginner', skillMax: 'advanced', cutoffAt: '2026-08-15T08:00:00Z', startAt: '2026-08-15T09:00:00Z', endAt: '2026-08-15T10:00:00Z', court: { id: 'c1', name: 'Sân 1' }, venue: { id: 'v1', name: 'Nhà thi đấu A', address: 'Quận 1', lat: 10.8, lng: 106.6 }, status: 'open', organizer: { displayName: 'Organizer A', avatarUrl: null, identityVisibility: 'public', tier: 'intermediate' }, confirmedParticipants: 0, actions,
})

beforeEach(() => {
  localStorage.setItem('accessToken', 'token')
  vi.mocked(getMyScheduleConflicts).mockResolvedValue({ conflicts: [] })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
})
afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear() })

it('shows organizer payment and cancel controls without an approval queue', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: false, isOrganizer: true, canPayOrganizerContribution: true, ownJoin: null }) as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Bạn là chủ kèo')).toBeInTheDocument()
  expect(screen.queryByText(/participant-internal-uuid/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Đặt cọc chốt sân' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Đặt cọc chốt sân' })).getByRole('button', { name: 'Thanh toán số dư' }))
  await waitFor(() => expect(payMatchOrganizerContributionBalance).toHaveBeenCalledWith('match-1'))
  fireEvent.click(screen.getByRole('button', { name: 'Đặt cọc chốt sân' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Đặt cọc chốt sân' })).getByRole('radio', { name: /Chuyển khoản VietQR/ }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Đặt cọc chốt sân' })).getByRole('button', { name: 'Tạo mã SePay' }))
  expect(await screen.findByText('KLTORG01')).toBeInTheDocument()
  expect(screen.queryByText('organizer-intent-hidden')).not.toBeInTheDocument()
  const organizerDialog = screen.getByText('KLTORG01').closest('[role="dialog"]') as HTMLElement
  fireEvent.click(within(organizerDialog).getAllByRole('button', { name: 'Chép' })[1]!)
  await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('KLTORG01'))
  const organizerPaymentDialog = screen.getByText('KLTORG01').closest('[role="dialog"]') as HTMLElement
  fireEvent.click(within(organizerPaymentDialog).getByRole('button', { name: 'Đóng hộp thoại' }))
  fireEvent.click(screen.getByRole('button', { name: 'Hủy kèo' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Xác nhận hủy kèo' })).getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() => expect(cancelMatch).toHaveBeenCalledWith('match-1'))
})

it('redirects to the match list after organizer cancellation', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: false, isOrganizer: true, canPayOrganizerContribution: true, ownJoin: null }) as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /><Route path="/matches" element={<h1>Danh sách sau hủy</h1>} /></Routes></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Hủy kèo' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Xác nhận hủy kèo' })).getByRole('button', { name: 'Xác nhận' }))
  expect(await screen.findByRole('heading', { name: 'Danh sách sau hủy' })).toBeInTheDocument()
})

it('describes awaiting-deposit participants without claiming they are confirmed', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue({ ...detail({ canJoin: false, isOrganizer: true, canPayOrganizerContribution: true, ownJoin: null }), status: 'awaiting_deposit' } as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Chủ kèo đang chờ đặt cọc để mở kèo tìm đối.')).toBeInTheDocument()
  expect(screen.queryByText('Organizer và người chơi đã xác nhận. Danh tính người tham gia được giữ riêng tư.')).not.toBeInTheDocument()
})

it('requests a match join only when MatchDetail.actions allows it', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: true, isOrganizer: false, canPayOrganizerContribution: false, ownJoin: null }) as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Tham gia kèo' }))
  await waitFor(() => expect(requestMatchJoin).toHaveBeenCalledWith('match-1', 'B'))
})

it('warns about an overlapping schedule before reserving a match slot', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: true, isOrganizer: false, canPayOrganizerContribution: false, ownJoin: null }) as never)
  vi.mocked(getMyScheduleConflicts).mockResolvedValue({ conflicts: [{
    kind: 'booking', role: 'booker', startAt: '2026-08-15T09:00:00Z', endAt: '2026-08-15T10:00:00Z',
    court: { id: 'c2', name: 'Sân 2' }, venue: { id: 'v2', name: 'Cơ sở đã đặt', address: 'Quận 3' },
  }] } as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Tham gia kèo' }))

  const warning = await screen.findByRole('dialog', { name: 'Cảnh báo trùng lịch' })
  expect(requestMatchJoin).not.toHaveBeenCalled()
  expect(within(warning).getByText(/Cơ sở đã đặt/)).toBeInTheDocument()
  fireEvent.click(within(warning).getByRole('button', { name: 'Vẫn tiếp tục' }))
  await waitFor(() => expect(requestMatchJoin).toHaveBeenCalledWith('match-1', 'B'))
})

it('keeps a reserved match visible but disables joining while another player pays', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue({ ...detail({ canJoin: false, isOrganizer: false, canPayOrganizerContribution: false, ownJoin: null }), openSlots: 0, paymentPending: true } as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Đang chờ thanh toán')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tham gia kèo' })).toBeDisabled()
})

it('shows participant payment/withdraw controls only from ownJoin state', async () => {
  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: false, isOrganizer: false, canPayOrganizerContribution: false, ownJoin: { id: 'own-join', status: 'approved', approvedAt: new Date().toISOString() } }) as never)
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Thanh toán phần còn lại' }))
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Chọn phương thức thanh toán' })).getByRole('button', { name: 'Thanh toán số dư' }))
  await waitFor(() => expect(payMatchJoinBalance).toHaveBeenCalledWith('match-1', 'own-join'))
  fireEvent.click(screen.getByRole('button', { name: 'Thanh toán phần còn lại' }))
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Chọn phương thức thanh toán' })).getByRole('radio', { name: /Chuyển khoản VietQR/ }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Chọn phương thức thanh toán' })).getByRole('button', { name: 'Tạo mã SePay' }))
  await waitFor(() => expect(createMatchJoinSepayIntent).toHaveBeenCalledWith('match-1', 'own-join'))
  expect(await screen.findByText('KLTJOIN01')).toBeInTheDocument()

  vi.mocked(getMatchDetail).mockResolvedValue(detail({ canJoin: false, isOrganizer: false, canPayOrganizerContribution: false, ownJoin: { id: 'own-join', status: 'confirmed', approvedAt: new Date().toISOString() } }) as never)
  cleanup()
  render(<MemoryRouter initialEntries={['/matches/match-1']}><Routes><Route path="/matches/:id" element={<MatchDetailPage />} /></Routes></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Rút khỏi kèo' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }))
  await waitFor(() => expect(withdrawMatchJoin).toHaveBeenCalledWith('match-1', 'own-join'))
})

it('submits post-match evaluation from a business label without rendering match, booking or player IDs', async () => {
  render(<MemoryRouter initialEntries={['/passport']}><Routes><Route path="/passport" element={<PassportPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Trận hoàn thành 1')).toBeInTheDocument()
  expect(screen.queryByText(/match-id-must-not-render|booking-id-must-not-render|candidate-id-must-not-render/)).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Đánh giá người cùng kèo 1' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Gửi đánh giá' }))
  await waitFor(() => expect(submitMatchEvaluation).toHaveBeenCalledWith('match-id-must-not-render', 'candidate-id-must-not-render', 'intermediate'))
})

it('renders public and own Community activity with business labels and creates a report', async () => {
  render(<MemoryRouter initialEntries={['/community']}><Routes><Route path="/community" element={<CommunityPage />} /></Routes></MemoryRouter>)
  expect(await screen.findAllByText('Hẹn giao lưu cuối tuần')).not.toHaveLength(0)
  expect(await screen.findByText('Bài viết đã báo cáo')).toBeInTheDocument()
  expect(screen.queryByText(/player-internal-uuid|post-internal-id|report-internal-id/)).not.toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: 'Tùy chọn bài viết' })[0])
  fireEvent.click(screen.getByRole('menuitem', { name: 'Báo cáo' }))
  const reportDialog = screen.getByRole('dialog', { name: 'Báo cáo nội dung' })
  fireEvent.change(within(reportDialog).getByPlaceholderText('Mô tả rõ nội dung cần xem xét'), { target: { value: 'Nội dung quảng cáo' } })
  fireEvent.click(within(reportDialog).getByRole('button', { name: 'Gửi báo cáo' }))
  await waitFor(() => expect(createCommunityReport).toHaveBeenCalledWith('post', post.id, 'Nội dung quảng cáo'))
})

it('keeps post/comment ownership actions inside Community detail cards', async () => {
  render(<MemoryRouter initialEntries={['/community/posts/post-internal-id']}><Routes><Route path="/community/posts/:postId" element={<CommunityDetailPage />} /><Route path="/community" element={<div>Đã về bảng tin</div>} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Hẹn giao lưu cuối tuần')).toBeInTheDocument()
  expect(screen.getAllByText('Bạn').length).toBeGreaterThan(0)
  expect(screen.queryByText(/player-internal-uuid|comment-internal-id/)).not.toBeInTheDocument()

  fireEvent.change(screen.getByPlaceholderText('Viết bình luận công khai...'), { target: { value: 'Bình luận mới' } })
  fireEvent.click(screen.getByRole('button', { name: 'Bình luận' }))
  await waitFor(() => expect(createCommunityComment).toHaveBeenCalledWith(post.id, 'Bình luận mới'))

  fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn bài viết' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Chỉnh sửa' }))
  const editDialog = screen.getByRole('dialog', { name: 'Chỉnh sửa bài viết' })
  fireEvent.change(within(editDialog).getByRole('textbox'), { target: { value: 'Nội dung đã sửa' } })
  fireEvent.click(within(editDialog).getByRole('button', { name: 'Lưu thay đổi' }))
  await waitFor(() => expect(editCommunityPost).toHaveBeenCalledWith(post.id, 'Nội dung đã sửa'))

  fireEvent.click(screen.getAllByRole('button', { name: 'Gỡ bình luận' })[0])
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Gỡ bình luận?' })).getByRole('button', { name: 'Gỡ bình luận' }))
  await waitFor(() => expect(removeCommunityComment).toHaveBeenCalledWith(comment.id))

  fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn bài viết' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Gỡ bài' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Gỡ bài viết?' })).getByRole('button', { name: 'Gỡ bài' }))
  await waitFor(() => expect(removeCommunityPost).toHaveBeenCalledWith(post.id))
})

it('supports player ticket list, detail, create and reply without exposing ticket IDs or admin transitions', async () => {
  render(<MemoryRouter initialEntries={['/support?ticket=ticket-internal-uuid']}><Routes><Route path="/support" element={<SupportPage />} /></Routes></MemoryRouter>)
  expect(await screen.findByText('Nhờ kiểm tra giúp')).toBeInTheDocument()
  expect(screen.queryByText(/ticket-internal-uuid|message-internal-id/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Đã giải quyết' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Đóng yêu cầu' })).not.toBeInTheDocument()

  fireEvent.change(screen.getByPlaceholderText('Viết phản hồi bất đồng bộ...'), { target: { value: 'Tôi bổ sung thông tin' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi phản hồi' }))
  await waitFor(() => expect(addSupportTicketMessage).toHaveBeenCalledWith(ticket.id, 'Tôi bổ sung thông tin'))

  fireEvent.click(screen.getByRole('button', { name: 'Tạo yêu cầu mới' }))
  const createDialog = screen.getByRole('dialog', { name: 'Tạo yêu cầu hỗ trợ' })
  fireEvent.change(within(createDialog).getByPlaceholderText('Ví dụ: Không thấy lượt đặt sân trong tài khoản'), { target: { value: 'Booking chưa hiển thị' } })
  fireEvent.change(within(createDialog).getByPlaceholderText('Mô tả điều đã xảy ra và thông tin liên quan'), { target: { value: 'Tôi đã thanh toán nhưng chưa thấy lịch.' } })
  fireEvent.click(within(createDialog).getByRole('button', { name: 'Gửi yêu cầu' }))
  await waitFor(() => expect(createSupportTicket).toHaveBeenCalledWith('Booking chưa hiển thị', 'Tôi đã thanh toán nhưng chưa thấy lịch.', []))
})

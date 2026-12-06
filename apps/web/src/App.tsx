import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { RoleGuard } from './app/routing/RoleGuard';
import { AppLayout } from './app/layout/AppLayout';
import { HomePage } from './features/home/HomePage';
import { AuthPage } from './features/auth/AuthPage';
import { BookingPage } from './features/booking/BookingPage';
import { BookingConfirmationPage } from './features/booking/BookingConfirmationPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { AdminLayout } from './app/layout/AdminLayout';
import { AdminAccountsPage } from './features/admin/AdminAccountsPage';
import { AdminProvidersPage } from './features/admin/AdminProvidersPage';
import { AdminBookingsPage } from './features/admin/AdminBookingsPage';
import { AdminFinancePage } from './features/admin/AdminFinancePage';
import { AdminDisputesPage } from './features/admin/AdminDisputesPage';
import { AdminModerationPage } from './features/admin/AdminModerationPage';
import { AdminEvaluationsPage } from './features/admin/AdminEvaluationsPage';
import { AdminTicketsPage } from './features/admin/AdminTicketsPage';
import { AdminMatchResultsPage } from './features/admin/AdminMatchResultsPage';
import { AdminSeasonsPage } from './features/admin/AdminSeasonsPage';
import { AdminRewardProgramsPage } from './features/admin/AdminRewardProgramsPage';
import { AdminRewardPayoutsPage } from './features/admin/AdminRewardPayoutsPage';
import { ManageMatchResultsPage } from './features/manage/ManageMatchResultsPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { VenueDetailPage } from './features/venues/VenueDetailPage';
import { VenueListPage } from './features/venues/VenueListPage';
import { MatchListPage } from './features/matches/MatchListPage';
import { MatchDetailPage } from './features/matches/MatchDetailPage';
import { PassportPage } from './features/passport/PassportPage';
import { LeaderboardPage } from './features/passport/LeaderboardPage';
import { RewardPayoutsPage, RewardProgramDetailPage, RewardProgramsPage } from './features/rewards/RewardPages';
import { CommunityPage } from './features/community/CommunityPage';
import { CommunityDetailPage } from './features/community/CommunityDetailPage';
import { SupportPage } from './features/support/SupportPage';
import { ProviderOnboardingPage } from './features/profile/ProviderOnboardingPage';
import { ManageLayout } from './app/layout/ManageLayout'; import { ManageVenuesPage } from './features/manage/ManageVenuesPage'; import { ManageVenueDetailPage } from './features/manage/ManageVenueDetailPage';
import { ManageFinancePage } from './features/manage/ManageFinancePage';
import { ManageBookingsPage } from './features/manage/ManageBookingsPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { NotificationProvider } from './features/notifications/NotificationProvider';
import { FooterInformationPage } from './features/home/FooterInformationPage';

function App() {
  return (
    <BrowserRouter><NotificationProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/verify-email" element={<AuthPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/venues" element={<VenueListPage />} />
          <Route path="/venues/:id" element={<VenueDetailPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/booking/confirmation" element={<BookingConfirmationPage />} />
          <Route path="/matches" element={<MatchListPage />} />
          <Route path="/matches/:id" element={<MatchDetailPage />} />
          <Route path="/passport" element={<PassportPage />} />
          <Route path="/passport/:userId" element={<PassportPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/rewards" element={<RewardProgramsPage />} />
          <Route path="/rewards/payouts" element={<RewardPayoutsPage />} />
          <Route path="/rewards/payouts/:payoutId" element={<RewardPayoutsPage />} />
          <Route path="/rewards/:programId" element={<RewardProgramDetailPage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/community/:postId" element={<CommunityDetailPage />} />
          <Route path="/support" element={<SupportPage />} />
          {/* Trang cá nhân: khách chưa đăng nhập được chuyển sang đăng nhập thay vì thấy lỗi thiếu phiên. */}
          <Route element={<RoleGuard allow={['player', 'provider', 'admin']} />}>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="/about" element={<FooterInformationPage />} />
          <Route path="/contact" element={<FooterInformationPage />} />
          <Route path="/terms" element={<FooterInformationPage />} />
          <Route path="/cancellation-policy" element={<FooterInformationPage />} />
          <Route path="/privacy" element={<FooterInformationPage />} />
          <Route path="/provider-onboarding" element={<ProviderOnboardingPage />} />
          <Route element={<RoleGuard allow={['provider']} />}><Route path="/manage" element={<ManageLayout />}><Route index element={<ManageFinancePage/>}/><Route path="venues" element={<ManageVenuesPage/>}/><Route path="venues/:venueId" element={<ManageVenueDetailPage/>}/><Route path="calendar" element={<Navigate to="/manage/bookings?view=calendar" replace/>}/><Route path="bookings" element={<ManageBookingsPage/>}/><Route path="incidents" element={<Navigate to="/manage/bookings" replace/>}/><Route path="match-results" element={<ManageMatchResultsPage/>}/><Route path="finance" element={<Navigate to="/manage" replace/>}/></Route></Route>
          <Route element={<RoleGuard allow={['admin']} />}><Route path="/admin" element={<AdminLayout />}><Route index element={<AdminFinancePage />} /><Route path="accounts" element={<AdminAccountsPage />} /><Route path="providers" element={<AdminProvidersPage />} /><Route path="bookings" element={<AdminBookingsPage />} /><Route path="finance" element={<Navigate to="/admin" replace />} /><Route path="disputes" element={<AdminDisputesPage />} /><Route path="moderation" element={<AdminModerationPage />} /><Route path="evaluations" element={<AdminEvaluationsPage />} /><Route path="tickets" element={<AdminTicketsPage />} /><Route path="match-results" element={<AdminMatchResultsPage />} /><Route path="seasons" element={<AdminSeasonsPage />} /><Route path="reward-programs" element={<AdminRewardProgramsPage />} /><Route path="reward-payouts" element={<AdminRewardPayoutsPage />} /><Route path="reward-payouts/:payoutId" element={<AdminRewardPayoutsPage />} /></Route></Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </NotificationProvider></BrowserRouter>
  );
}

export default App;

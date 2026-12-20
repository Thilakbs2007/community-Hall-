import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PublicLayout } from '@/layouts/PublicLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';

// Public Pages
import { HomePage } from '@/pages/public/HomePage';
import { BrowseHallsPage } from '@/pages/public/BrowseHallsPage';
import { HallDetailsPage } from '@/pages/public/HallDetailsPage';
import { NearbyHallsPage } from '@/pages/public/NearbyHallsPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { RegisterPage } from '@/pages/public/RegisterPage';
import { AboutPage } from '@/pages/public/AboutPage';

// Member Dashboard Pages
import { MemberOverviewPage } from '@/pages/member/MemberOverviewPage';
import { MemberCalendarPage } from '@/pages/member/MemberCalendarPage';
import { NewBookingPage } from '@/pages/member/NewBookingPage';
import { MyBookingsPage } from '@/pages/member/MyBookingsPage';
import { BookingDetailsPage } from '@/pages/member/BookingDetailsPage';
import { MemberProfilePage } from '@/pages/member/MemberProfilePage';

// Admin Dashboard Pages
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { HallManagementPage } from '@/pages/admin/HallManagementPage';
import { HallFormPage } from '@/pages/admin/HallFormPage';
import { BookingRequestsPage } from '@/pages/admin/BookingRequestsPage';
import { AllBookingsPage } from '@/pages/admin/AllBookingsPage';
import { AdminCalendarPage } from '@/pages/admin/AdminCalendarPage';
import { MaintenanceManagementPage } from '@/pages/admin/MaintenanceManagementPage';
import { UserManagementPage } from '@/pages/admin/UserManagementPage';
import { ReportsAnalyticsPage } from '@/pages/admin/ReportsAnalyticsPage';
import { SettingsPage } from '@/pages/admin/SettingsPage';

// Maintenance Dashboard Pages
import { MaintenanceOverviewPage } from '@/pages/maintenance/MaintenanceOverviewPage';
import { AssignedTasksPage } from '@/pages/maintenance/AssignedTasksPage';
import { MaintenanceSchedulePage } from '@/pages/maintenance/MaintenanceSchedulePage';
import { TaskDetailsPage } from '@/pages/maintenance/TaskDetailsPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Portal */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/halls" element={<BrowseHallsPage />} />
              <Route path="/halls/:id" element={<HallDetailsPage />} />
              <Route path="/nearby" element={<NearbyHallsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/about" element={<AboutPage />} />
            </Route>

            {/* Member Dashboard */}
            <Route
              path="/member"
              element={
                <ProtectedRoute allowedRoles={['member', 'admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<MemberOverviewPage />} />
              <Route
                path="halls"
                element={
                  <BrowseHallsPage
                    embedded
                    detailPathPrefix="/member/halls"
                    bookPath="/member/bookings/new"
                  />
                }
              />
              <Route path="halls/:id" element={<HallDetailsPage embedded />} />
              <Route path="nearby" element={<NearbyHallsPage embedded />} />
              <Route path="calendar" element={<MemberCalendarPage />} />
              <Route path="bookings/new" element={<NewBookingPage />} />
              <Route path="bookings" element={<MyBookingsPage />} />
              <Route path="bookings/:id" element={<BookingDetailsPage />} />
              <Route path="profile" element={<MemberProfilePage />} />
            </Route>

            {/* Admin Dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="halls" element={<HallManagementPage />} />
              <Route path="halls/new" element={<HallFormPage />} />
              <Route path="halls/:id/edit" element={<HallFormPage />} />
              <Route path="nearby" element={<NearbyHallsPage embedded />} />
              <Route path="requests" element={<BookingRequestsPage />} />
              <Route path="bookings" element={<AllBookingsPage />} />
              <Route path="bookings/:id" element={<BookingDetailsPage />} />
              <Route path="calendar" element={<AdminCalendarPage />} />
              <Route path="maintenance" element={<MaintenanceManagementPage />} />
              <Route path="users" element={<UserManagementPage />} />
              <Route path="reports" element={<ReportsAnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Maintenance Staff Dashboard */}
            <Route
              path="/maintenance"
              element={
                <ProtectedRoute allowedRoles={['maintenance', 'admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<MaintenanceOverviewPage />} />
              <Route path="tasks" element={<AssignedTasksPage />} />
              <Route path="tasks/:id" element={<TaskDetailsPage />} />
              <Route path="schedule" element={<MaintenanceSchedulePage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import {
  Activity,
  BarChart3,
  CheckSquare,
  ClipboardList,
  Copy,
  FilePlus2,
  HelpCircle,
  History,
  LayoutDashboard,
  MapPin,
  Map as MapIcon,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { AuthProvider } from './auth/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { DashboardLayout } from './layouts/DashboardLayout.jsx';

const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const HelpPage = lazy(() => import('./pages/HelpPage.jsx'));

const CitizenDashboard = lazy(() => import('./pages/citizen/CitizenDashboard.jsx'));
const ReportComplaintPage = lazy(() => import('./pages/citizen/ReportComplaintPage.jsx'));
const MyComplaintsPage = lazy(() => import('./pages/citizen/MyComplaintsPage.jsx'));
const NearbyPage = lazy(() => import('./pages/citizen/NearbyPage.jsx'));
const CitizenComplaintDetailPage = lazy(() => import('./pages/citizen/ComplaintDetailPage.jsx'));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminComplaintsPage = lazy(() => import('./pages/admin/AdminComplaintsPage.jsx'));
const AdminComplaintDetailPage = lazy(() => import('./pages/admin/AdminComplaintDetailPage.jsx'));
const AdminVerificationPage = lazy(() => import('./pages/admin/AdminVerificationPage.jsx'));
const AdminDuplicatesPage = lazy(() => import('./pages/admin/AdminDuplicatesPage.jsx'));
const AdminHotspotsPage = lazy(() => import('./pages/admin/AdminHotspotsPage.jsx'));
const AdminWorkersPage = lazy(() => import('./pages/admin/AdminWorkersPage.jsx'));
const AdminWorkerDetailPage = lazy(() => import('./pages/admin/AdminWorkerDetailPage.jsx'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage.jsx'));
const AdminActivityPage = lazy(() => import('./pages/admin/AdminActivityPage.jsx'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage.jsx'));

const WorkerDashboard = lazy(() => import('./pages/worker/WorkerDashboard.jsx'));
const WorkerTasksPage = lazy(() => import('./pages/worker/WorkerTasksPage.jsx'));
const WorkerTaskDetailPage = lazy(() => import('./pages/worker/WorkerTaskDetailPage.jsx'));

const CITIZEN_NAV = [
  { to: '/citizen', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/citizen/report', label: 'Report', icon: FilePlus2 },
  { to: '/citizen/nearby', label: 'Nearby', icon: MapPin },
  { to: '/citizen/complaints', label: 'My Complaints', icon: ClipboardList },
  { to: '/citizen/profile', label: 'Profile', icon: User },
  { to: '/citizen/help', label: 'Help', icon: HelpCircle },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/complaints', label: 'Complaints', icon: ClipboardList },
  { to: '/admin/verification', label: 'Verification', icon: CheckSquare },
  { to: '/admin/duplicates', label: 'Duplicates', icon: Copy },
  { to: '/admin/hotspots', label: 'Hotspots', icon: MapIcon },
  { to: '/admin/workers', label: 'Workers', icon: Users },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity', icon: Activity },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const WORKER_NAV = [
  { to: '/worker', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/worker/tasks', label: 'Tasks', icon: ClipboardList },
  { to: '/worker/history', label: 'History', icon: History },
  { to: '/worker/profile', label: 'Profile', icon: User },
];

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense
            fallback={
              <div role="status" className="flex min-h-[50vh] items-center justify-center text-sm text-slate-600">
                Loading page...
              </div>
            }
          >
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin/login" element={<LoginPage heading="Admin Sign In" />} />
              <Route path="/worker/login" element={<LoginPage heading="Worker Sign In" />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Citizen routes */}
              <Route
                path="/citizen"
                element={
                  <ProtectedRoute allowedRoles={['CITIZEN']}>
                    <DashboardLayout roleTitle="Citizen Workspace" navItems={CITIZEN_NAV} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<CitizenDashboard />} />
                <Route path="report" element={<ReportComplaintPage />} />
                <Route path="nearby" element={<NearbyPage />} />
                <Route path="complaints" element={<MyComplaintsPage />} />
                <Route path="complaints/:id" element={<CitizenComplaintDetailPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="help" element={<HelpPage />} />
              </Route>

              {/* Admin routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <DashboardLayout roleTitle="Admin Operations" navItems={ADMIN_NAV} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="complaints" element={<AdminComplaintsPage />} />
                <Route path="complaints/:id" element={<AdminComplaintDetailPage />} />
                <Route path="verification" element={<AdminVerificationPage />} />
                <Route path="duplicates" element={<AdminDuplicatesPage />} />
                <Route path="hotspots" element={<AdminHotspotsPage />} />
                <Route path="workers" element={<AdminWorkersPage />} />
                <Route path="workers/:id" element={<AdminWorkerDetailPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="activity" element={<AdminActivityPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              {/* Worker routes */}
              <Route
                path="/worker"
                element={
                  <ProtectedRoute allowedRoles={['WORKER']}>
                    <DashboardLayout roleTitle="Field Worker Portal" navItems={WORKER_NAV} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<WorkerDashboard />} />
                <Route path="tasks" element={<WorkerTasksPage mode="active" />} />
                <Route path="tasks/:id" element={<WorkerTaskDetailPage />} />
                <Route path="history" element={<WorkerTasksPage mode="history" />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

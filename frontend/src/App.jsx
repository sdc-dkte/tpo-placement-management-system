import React from 'react';
import { createBrowserRouter, RouterProvider, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import LoginPage from './pages/auth/LoginPage';
import TpoLayout from './pages/tpo/TpoLayout';
import TpoDashboardPage from './pages/tpo/TpoDashboardPage';
import TpoDrivesPage from './pages/tpo/TpoDrivesPage';
import TpoDriveDetailPage from './pages/tpo/drives/TpoDriveDetailPage';
import TpoCompaniesPage from './pages/tpo/TpoCompaniesPage';
import StudentDirectoryPage from './pages/tpo/student-directory/StudentDirectoryPage';
import TpoAnalyticsPage from './pages/tpo/TpoAnalyticsPage';
import TpoSettingsPage from './pages/tpo/TpoSettingsPage';
import StudentDossierPage from './pages/student/StudentDossierPage';
import StudentDrivesPage from './pages/student/StudentDrivesPage';
import StudentGuidePage from './pages/student/StudentGuidePage';
import StudentLayout from './pages/student/StudentLayout';
import ProtectedRoute, { UnsupportedRoleNotice } from './components/auth/ProtectedRoute';
import { resolvePostAuthTarget } from './components/auth/authRouting';
import PublicOnlyRoute from './components/auth/PublicOnlyRoute';

function RootRedirect() {
  const { user, logout } = useAuth();
  const target = resolvePostAuthTarget(user?.role);
  if (target) {
    return <Navigate to={target} replace />;
  }
  return <UnsupportedRoleNotice role={user?.role} onLogout={logout} />;
}

function AppRoutes() {
  return (
      <MotionConfig reducedMotion="user">
        <AuthProvider>
        <Routes>
          {/* Public Authentication Route */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          {/* Protected Routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<RootRedirect />} />

            {/* TPO Operations Console with Universal Sidebar (TPO Only) */}
            <Route element={<ProtectedRoute allowedRoles={['TPO']} />}>
              <Route element={<TpoLayout />}>
                <Route path="/dashboard" element={<TpoDashboardPage />} />
                <Route path="/drives" element={<TpoDrivesPage />} />
                <Route path="/drives/:driveId" element={<TpoDriveDetailPage />} />
                <Route path="/companies" element={<TpoCompaniesPage />} />
                <Route path="/students" element={<StudentDirectoryPage />} />
                <Route path="/analytics" element={<TpoAnalyticsPage />} />
                <Route path="/settings" element={<TpoSettingsPage />} />

                {/* /tpo/* aliases for backwards compatibility */}
                <Route path="/tpo" element={<Navigate to="/dashboard" replace />} />
                <Route path="/tpo/dashboard" element={<Navigate to="/dashboard" replace />} />
                <Route path="/tpo/students" element={<Navigate to="/students" replace />} />
                <Route path="/tpo/drives" element={<Navigate to="/drives" replace />} />
                <Route path="/tpo/companies" element={<Navigate to="/companies" replace />} />
                <Route path="/tpo/analytics" element={<Navigate to="/analytics" replace />} />
                <Route path="/tpo/settings" element={<Navigate to="/settings" replace />} />
              </Route>
            </Route>

            {/* Student Portal (Student Only) */}
            <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
              <Route element={<StudentLayout />}>
                <Route path="/portal/dossier" element={<StudentDossierPage />} />
                <Route path="/portal/drives" element={<StudentDrivesPage />} />
                <Route path="/portal/guide" element={<StudentGuidePage />} />
                <Route path="/portal" element={<Navigate to="/portal/dossier" replace />} />
              </Route>
            </Route>
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </AuthProvider>
      </MotionConfig>
  );
}

const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);

export default function App() {
  return <RouterProvider router={router} />;
}

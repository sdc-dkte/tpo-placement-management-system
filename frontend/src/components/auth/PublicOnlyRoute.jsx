import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { Loader2 } from 'lucide-react';
import { UnsupportedRoleNotice } from './ProtectedRoute';
import { resolvePostAuthTarget } from './authRouting';

export default function PublicOnlyRoute() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#111827]" />
          <span className="text-xs text-gray-500 font-medium tracking-wide">
            Loading...
          </span>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    const target = resolvePostAuthTarget(user?.role, location.state?.from);
    if (target) {
      return <Navigate to={target} replace />;
    }
    return <UnsupportedRoleNotice role={user?.role} onLogout={logout} />;
  }

  return <Outlet />;
}

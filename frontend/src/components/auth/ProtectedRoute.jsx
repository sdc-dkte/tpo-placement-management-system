import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { Loader2, LogOut, ShieldAlert } from 'lucide-react';

import { resolvePostAuthTarget } from './authRouting';

export function UnsupportedRoleNotice({ role, onLogout }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded p-6 text-center space-y-4">
        <div className="mx-auto w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h1 className="text-base font-bold text-gray-900">Unsupported Account Role</h1>
          <p className="text-xs text-gray-600">
            Your account role ({role || 'unknown'}) does not have an assigned portal.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-[#111827] text-white text-xs font-semibold hover:bg-gray-800 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export default function ProtectedRoute({ allowedRoles }) {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#111827]" />
          <span className="text-xs text-gray-500 font-medium tracking-wide">
            Verifying session...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    const fallback = resolvePostAuthTarget(user?.role);
    if (fallback) {
      return <Navigate to={fallback} replace />;
    }
    return <UnsupportedRoleNotice role={user?.role} onLogout={logout} />;
  }

  return <Outlet />;
}

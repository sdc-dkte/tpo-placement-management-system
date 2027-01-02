import React, { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { AuthContext } from './authContextInstance';
import { loginApi, getMeApi, logoutApi } from '../api/auth';
import { clearSession, getSessionToken, saveSession, subscribeToSession } from '../api/session';
import { ConsoleButton } from '../components/console/ConsoleUI';

export function AuthProvider({ children }) {
  const token = useSyncExternalStore(subscribeToSession, getSessionToken);
  const [profile, setProfile] = useState(null);
  const [authError, setAuthError] = useState(null);
  const isLoading = Boolean(token && profile?.token !== token);
  const user = token && profile?.token === token ? profile.user : null;

  useEffect(() => {
    if (!token) {
      setProfile(null);
      return;
    }
    if (!isLoading) return;

    let cancelled = false;
    async function hydrateSession() {
      try {
        const response = await getMeApi(token);
        if (!response?.success || !response.user) throw new Error('Invalid user profile response');
        if (!cancelled) setProfile({ token, user: response.user });
      } catch (err) {
        if (cancelled) return;
        if (err.status === 401 || err.status === 403) {
          clearSession(token);
        } else {
          setProfile({ token, user: null });
        }
      }
    }

    hydrateSession();
    return () => {
      cancelled = true;
    };
  }, [token, isLoading]);

  const login = useCallback(async ({ email, password, role }) => {
    setAuthError(null);
    try {
      const response = await loginApi({ email, password, role });
      if (response.success && response.token && response.user) {
        setProfile({ token: response.token, user: response.user });
        saveSession(response.token);
        return response;
      }
      throw new Error(response.message || 'Login failed.');
    } catch (err) {
      setAuthError(err.message || 'Failed to authenticate.');
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutApi(token);
    } finally {
      clearSession(token);
      setAuthError(null);
    }
  }, [token]);

  if (token && !isLoading && !user) {
    return (
      <main className="min-h-screen grid place-items-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-md rounded border border-gray-200 bg-white p-6 space-y-4">
          <div role="alert" className="space-y-1">
            <h1 className="text-base font-bold text-gray-900">Unable to verify your session</h1>
            <p className="text-sm text-gray-600">Check your connection and try again.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ConsoleButton variant="primary" onClick={() => setProfile(null)}>Try again</ConsoleButton>
            <ConsoleButton onClick={() => clearSession(token)}>Sign out</ConsoleButton>
          </div>
        </div>
      </main>
    );
  }

  const value = {
    user,
    token,
    isLoading,
    authError,
    isAuthenticated: Boolean(token && user),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

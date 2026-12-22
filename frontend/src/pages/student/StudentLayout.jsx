
import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from '../../context/useAuth';

import {
  LayoutGrid,
  Calendar,
  BookOpen,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

import dkteLogo from '../../assets/dkte-logo.png';

const NAV_LINKS = [
  { label: 'Dashboard', path: '/portal/dossier', icon: LayoutGrid },
  { label: 'Placement Drives', path: '/portal/drives', icon: Calendar },
  { label: 'Guide', path: '/portal/guide', icon: BookOpen },
];

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    try {
      setIsLoggingOut(true);
      setLogoutError('');
      setMobileMenuOpen(false);

      if (typeof logout === 'function') {
        await logout();
      }

      navigate('/login', { replace: true });
    } catch (error) {
      setLogoutError(
        error?.message || 'Unable to log out. Please try again.'
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  const initials = user?.name
    ? user.name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
    : 'ST';

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] font-sans text-gray-900 antialiased">

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-gray-800 bg-[#111827] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-16 items-center justify-between gap-3">

            {/* Branding */}
            <div className="flex min-w-0 shrink-0 items-center gap-3">
              <img
                src={dkteLogo}
                alt="DKTE Logo"
                className="h-8 w-auto object-contain"
              />

              <span className="hidden h-6 w-px bg-gray-700 sm:block" />

              <div className="hidden sm:block">
                <p className="text-sm font-bold leading-tight text-white">
                  DKTE Placement
                </p>
                <p className="text-[10px] uppercase tracking-wider text-gray-400">
                  Student Portal
                </p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav
              className="hidden items-center gap-2 lg:flex"
              aria-label="Student navigation"
            >
              {NAV_LINKS.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/portal/dossier'}
                  className={({ isActive }) =>
                    `inline-flex whitespace-nowrap items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECC00] ${isActive
                      ? 'bg-[#FECC00] text-[#111827]'
                      : 'text-gray-300 hover:bg-white/[0.08] hover:text-white'
                    }`
                  }
                >
                  {React.createElement(Icon, {
                    size: 16,
                    'aria-hidden': true,
                  })}
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            {/* Student Information and Logout */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-700 bg-gray-800 text-xs font-bold text-white"
                  aria-hidden="true"
                >
                  {initials}
                </div>

                <div className="hidden max-w-[130px] sm:block">
                  <p className="truncate text-xs font-semibold text-gray-100">
                    {user?.name || 'Student'}
                  </p>
                  <p className="truncate text-[10px] text-gray-400">
                    {user?.email || 'Student Account'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Log out of student portal"
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-700 px-3 py-2 text-xs font-semibold text-gray-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECC00] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
              </button>

              {/* Mobile Menu Toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((previous) => !previous)}
                className="rounded-lg p-2 text-gray-300 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECC00] lg:hidden"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls="student-mobile-navigation"
              >
                {mobileMenuOpen ? (
                  <X size={20} aria-hidden="true" />
                ) : (
                  <Menu size={20} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <Motion.nav
              id="student-mobile-navigation"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-1 border-t border-gray-800 bg-[#0B1117] px-4 py-3 lg:hidden"
              aria-label="Mobile student navigation"
            >
              {NAV_LINKS.map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/portal/dossier'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FECC00] ${isActive
                      ? 'bg-[#FECC00] text-[#111827]'
                      : 'text-gray-300 hover:bg-white/[0.08]'
                    }`
                  }
                >
                  {React.createElement(Icon, {
                    size: 16,
                    'aria-hidden': true,
                  })}
                  <span>{label}</span>
                </NavLink>
              ))}
            </Motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Logout Error */}
      {logoutError && (
        <div
          role="alert"
          className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-sm text-rose-700"
        >
          {logoutError}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Motion.div
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Outlet />
        </Motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white px-4 py-3 text-center text-xs text-gray-400">
        DKTE Society's Textile &amp; Engineering Institute &bull; Central
        Training &amp; Placement Cell
      </footer>
    </div>
  );
}

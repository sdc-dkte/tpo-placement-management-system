import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  Users,
  BarChart3,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";

import { useDialogModal } from "../../hooks/useDialogModal";

const NAV_ITEMS = [
  {
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Recruitment drives",
    path: "/drives",
    icon: Briefcase,
  },
  {
    label: "Company directory",
    path: "/companies",
    icon: Building2,
  },
  {
    label: "Student directory",
    path: "/students",
    icon: Users,
  },
  {
    label: "Analytics & reports",
    path: "/analytics",
    icon: BarChart3,
  },
];

export default function TpoLayout() {
  const menuRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  useDialogModal(menuRef, mobileMenuOpen);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      if (logout) {
        await logout();
      }
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const getInitials = (name = "") => {
    if (!name) return "TP";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const navContent = (
    <div className="tpo-sidebar-content">
      <div className="tpo-sidebar-brand">
        <img src="/dkte-logo.png" alt="DKTE" className="h-8 w-auto object-contain self-start" />
        <div>
          <p className="text-lg font-semibold tracking-tight text-white">Placement console</p>
          <p className="mt-1 text-[13px] leading-5 text-slate-400">Training &amp; Placement Cell</p>
        </div>
      </div>

      <nav aria-label="Main navigation" className="tpo-sidebar-nav">
        <p className="px-4 pb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Workspace</p>
        <div className="space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) => `tpo-sidebar-link ${isActive ? "tpo-sidebar-link-active" : ""}`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <div className="tpo-sidebar-account">
        <div className="flex items-center gap-3 px-2 py-2 min-w-0">
          <div aria-hidden="true" className="h-10 w-10 rounded-md bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center font-semibold text-sm shrink-0">
            {getInitials(user?.name || "TPO Administrator")}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate" title={user?.name}>{user?.name || "TPO Administrator"}</p>
            <p className="mt-1 text-xs text-slate-400 truncate" title={user?.email}>{user?.email || "Training & Placement"}</p>
          </div>
        </div>
        <button type="button" onClick={handleLogout} disabled={isLoggingOut} className="tpo-sidebar-link w-full mt-3 disabled:opacity-50 disabled:cursor-not-allowed">
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{isLoggingOut ? "Signing out…" : "Sign out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="tpo-shell min-h-screen bg-[#F8FAFC] flex text-gray-900 font-sans antialiased">
      <a href="#tpo-workspace" className="tpo-skip-link">Skip to workspace</a>
      <aside className="tpo-sidebar hidden lg:flex">
        {navContent}
      </aside>

      <div className="tpo-mobile-bar lg:hidden fixed top-0 left-0 right-0 h-16 bg-[#111827] border-b border-gray-800 flex items-center justify-between px-4 z-30">
        <div className="flex items-center gap-2.5">
          <img
            src="/dkte-logo.png"
            alt="DKTE Logo"
            className="h-6 w-auto object-contain flex-shrink-0"
          />
          <span className="text-white text-sm font-semibold">Placement console</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="tpo-mobile-drawer"
          className="text-gray-300 hover:text-white min-h-11 min-w-11 p-2 rounded hover:bg-gray-800 transition"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
        </button>
      </div>

      {mobileMenuOpen && <dialog ref={menuRef} id="tpo-mobile-drawer" aria-labelledby="tpo-navigation-title" onCancel={event => { event.preventDefault(); setMobileMenuOpen(false); }} className="tpo-mobile-navigation fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-80 max-w-[90vw] p-0 border-0 bg-[#111827] text-white">
        <div className="flex flex-col h-full min-h-0">
          <div className="flex items-center justify-between p-3 border-b border-gray-800"><h2 id="tpo-navigation-title" tabIndex={-1} className="text-sm font-semibold">Navigation</h2><button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu" className="p-2 min-h-11"><X className="h-5 w-5" /></button></div>
          <div className="flex-1 min-h-0">{navContent}</div>
        </div>
      </dialog>}

      <div id="tpo-workspace" tabIndex={-1} className="flex-1 flex flex-col min-w-0 lg:pt-0 pt-16 bg-[#F8FAFC]">
        <Motion.div
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="flex-1 flex flex-col min-w-0"
        >
          <Outlet />
        </Motion.div>
      </div>
    </div>
  );
}

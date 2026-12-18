import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Inbox, UserCheck, Award,
  Users, BarChart3, LogOut, Activity, Menu, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';
import { TopBar } from './TopBar';
import { CityPinLogo } from '../common/CityPinLogo';
import { CityAssistChat } from '../common/CityAssistChat';

export const AdminLayout = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: "Overview", path: "/admin", icon: LayoutDashboard, exact: true },
    { name: "Complaint Queue", path: "/admin/queue", icon: Inbox },
    { name: "Officers", path: "/admin/officers", icon: UserCheck },
    { name: "Compensation", path: "/admin/compensation", icon: Award },
    { name: "Citizens", path: "/admin/citizens", icon: Users },
    { name: "Reports", path: "/admin/reports", icon: BarChart3 }
  ];

  const renderSidebarBody = (onLinkClick) => (
    <div className="flex flex-col h-full bg-navy-800 text-gray-100">
      {/* Brand Header */}
      <div className="min-h-[68px] flex items-center justify-between gap-3 px-5 py-3 border-b border-navy-700">
        <div className="flex items-center gap-3 min-w-0">
          <CityPinLogo className="w-10 h-10 shrink-0 border border-navy-600 rounded-portal" />
          <div className="min-w-0">
            <span className="text-lg font-bold text-white tracking-tight block leading-tight">
              FixMyCity
            </span>
            <span className="text-xs text-amber-300 font-semibold tracking-wide uppercase">
              Admin Command
            </span>
          </div>
        </div>
        {onLinkClick && (
          <button
            type="button"
            onClick={onLinkClick}
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-portal text-gray-200 hover:bg-navy-700 hover:text-white"
            aria-label="Close Admin Navigation Menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Live SLA System Status Indicator */}
      <div className="mx-4 mt-4 px-3 py-2 rounded-[3px] bg-navy-900 border border-navy-700 text-xs flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
        </span>
        <span className="text-gray-100 font-medium">Real-time SLA Active</span>
      </div>

      {/* Nav Items */}
      <nav aria-label="Admin navigation" className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.exact}
              onClick={onLinkClick}
              className={({ isActive }) =>
                `flex items-center gap-3 min-h-[44px] px-3.5 py-2 rounded-[3px] text-sm font-medium border-l-[3px] transition-colors ${
                  isActive
                    ? 'border-portal-saffron bg-white text-navy-800 font-bold'
                    : 'border-transparent text-gray-100 hover:text-white hover:bg-navy-700'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-navy-800' : 'text-amber-300'}`}
                    aria-hidden="true"
                  />
                  <span>{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Admin Profile & Logout at Bottom */}
      <div className="p-4 border-t border-navy-700 bg-navy-900">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-navy-700 border border-navy-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
            {currentUser?.initials || 'AD'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white truncate">
              {currentUser?.name || 'Administrator'}
            </p>
            <p className="text-xs text-gray-300 truncate">
              Central Administrator
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn-danger w-full min-h-[44px]"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-portal-bg text-portal-text font-sans selection:bg-amber-100 selection:text-navy-900">
      <BackendOfflineBanner />
      <TopBar />

      <div className="flex flex-1 min-h-0">
        {/* Desktop Dark Navy Left Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 border-r border-navy-900">
          <div className="sticky top-0 h-screen">
            {renderSidebarBody(undefined)}
          </div>
        </aside>

        {/* Mobile Admin Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-navy-950/60"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-72 max-w-[85vw] h-full">
              {renderSidebarBody(() => setMobileMenuOpen(false))}
            </aside>
          </div>
        )}

        {/* Right Content Wrapper */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Admin Bar */}
          <header className="min-h-[68px] py-2 bg-white border-b border-portal-border sticky top-0 z-30 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-portal border border-portal-borderStrong text-navy-800 hover:bg-portal-surfaceMuted transition-colors shrink-0"
                aria-label="Toggle Admin Navigation Menu"
                aria-expanded={mobileMenuOpen}
              >
                <Menu className="w-6 h-6" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-navy-800 truncate">
                  {location.pathname === '/admin/queue' ? 'Complaint Redressal Queue' :
                   location.pathname === '/admin/officers' ? 'Field Officers & Ward Dispatch' :
                   location.pathname === '/admin/compensation' ? 'SLA Delay Compensation Audit' :
                   location.pathname === '/admin/citizens' ? 'Registered Citizens Directory' :
                   location.pathname === '/admin/reports' ? 'Civic Performance Reports' :
                   'Central Command Overview'}
                </h1>
                <p className="text-xs text-portal-textMuted font-medium truncate">
                  Statutory Redressal Framework • SLA Monitoring Console
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-2 min-h-[38px] px-3 rounded-portal bg-portal-surfaceMuted border border-portal-border text-xs text-portal-textSecondary font-medium">
                <Activity className="w-4 h-4 text-status-resolvedText shrink-0" aria-hidden="true" />
                <span>Ward 1 to 14 Monitored</span>
              </div>

              <div className="flex items-center gap-2 pl-3 border-l border-portal-border">
                <div className="w-8 h-8 rounded-full bg-navy-50 text-navy-800 border border-navy-200 flex items-center justify-center font-bold text-xs">
                  ADM
                </div>
                <span className="text-xs font-semibold text-portal-textSecondary hidden md:inline">
                  Command Mode
                </span>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full mx-auto focus:outline-none">
            <Outlet />
          </main>
        </div>
      </div>
      <CityAssistChat />
    </div>
  );
};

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
  const { currentUser, logout, changeUserPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const handleForcedPasswordChange = async (e) => {
    e.preventDefault();
    setPwError('');
    if (newPw.length < 10) {
      setPwError('New password must be at least 10 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await changeUserPassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err) {
      setPwError(err.message || 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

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
      <div className="min-h-[56px] flex items-center justify-between gap-2.5 px-4 py-2.5 border-b border-navy-700">
        <div className="flex items-center gap-2.5 min-w-0">
          <CityPinLogo className="w-8 h-8 shrink-0 border border-navy-600 rounded-[3px]" />
          <div className="min-w-0">
            <span className="text-base font-bold text-white tracking-tight block leading-tight">
              FixMyCity
            </span>
            <span className="text-[11px] text-amber-300 font-semibold tracking-wide uppercase">
              Admin Command
            </span>
          </div>
        </div>
        {onLinkClick && (
          <button
            type="button"
            onClick={onLinkClick}
            className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[3px] text-gray-200 hover:bg-navy-700 hover:text-white"
            aria-label="Close Admin Navigation Menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Live SLA System Status Indicator */}
      <div className="mx-3 mt-3 px-2.5 py-1.5 rounded-[2px] bg-navy-900 border border-navy-700 text-[11px] flex items-center gap-2">
        <span className="inline-flex rounded-full h-2 w-2 bg-green-500 shrink-0"></span>
        <span className="text-gray-100 font-medium">SLA Monitoring Active</span>
      </div>

      {/* Nav Items */}
      <nav aria-label="Admin navigation" className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.exact}
              onClick={onLinkClick}
              className={({ isActive }) =>
                `flex items-center gap-2.5 min-h-[40px] px-3 py-1.5 rounded-[2px] text-xs sm:text-sm font-medium border-l-[3px] transition-colors ${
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
                  <span className="truncate">{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Admin Profile & Logout at Bottom */}
      <div className="p-3 border-t border-navy-700 bg-navy-900">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-8 h-8 rounded-[3px] bg-navy-700 border border-navy-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
            {currentUser?.initials || 'AD'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white truncate">
              {currentUser?.name || 'Administrator'}
            </p>
            <p className="text-[11px] text-gray-300 truncate">
              Central Administrator
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn-danger w-full min-h-[38px] text-xs py-1.5"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
        {/* Desktop Dark Navy Left Sidebar (Compact) */}
        <aside className="hidden lg:block w-56 shrink-0 border-r border-navy-900">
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
            {currentUser?.mustChangePassword ? (
              <div className="portal-card max-w-md mx-auto p-6 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-navy-800">Change Initial Admin Password</h2>
                  <p className="text-xs text-portal-textMuted mt-1">
                    You must change the bootstrap password before accessing administrative operations.
                  </p>
                </div>
                {pwError && (
                  <div className="p-3 bg-status-breachedBg border border-status-breachedBorder/60 rounded-portal text-xs text-status-breachedText">
                    {pwError}
                  </div>
                )}
                <form onSubmit={handleForcedPasswordChange} className="space-y-3">
                  <div>
                    <label className="portal-label">Initial Password</label>
                    <input
                      type="password"
                      value={curPw}
                      onChange={(e) => setCurPw(e.target.value)}
                      className="portal-input text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="portal-label">New Password (min 10 chars)</label>
                    <input
                      type="password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      className="portal-input text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="portal-label">Confirm New Password</label>
                    <input
                      type="password"
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      className="portal-input text-sm"
                      required
                    />
                  </div>
                  <button type="submit" disabled={pwSaving} className="btn-primary w-full min-h-[44px]">
                    {pwSaving ? 'Updating...' : 'Update Password & Continue'}
                  </button>
                </form>
              </div>
            ) : (
              <Outlet />
            )}
          </main>
        </div>
      </div>
      <CityAssistChat />
    </div>
  );
};

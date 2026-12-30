import React, { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Inbox,
  UserCheck,
  Award,
  Users,
  BarChart3,
  LogOut,
  ArrowLeft,
  ShieldCheck,
  Menu,
  X,
  Sliders,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';
import { DemoModeBanner } from '../common/DemoModeBanner';
import { CityAssistChat } from '../common/CityAssistChat';
import { NotificationBell } from '../common/NotificationBell';

const FixMyCityLogo = () => (
  <svg width="38" height="38" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="shrink-0">
    <rect width="40" height="40" rx="10" fill="#0F2942" />
    <path d="M25.5 9C21.91 9 19 11.91 19 15.5C19 20.38 25.5 27.5 25.5 27.5C25.5 27.5 32 20.38 32 15.5C32 11.91 29.09 9 25.5 9Z" fill="#EA580C" />
    <path d="M23 15.5L24.75 17.25L28.25 13.75" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AdminLayout = () => {
  const { currentUser, isSuperAdmin, isOfficer, isAuditor, logout, changeUserPassword } = useAuth();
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

  const allNavItems = [
    { name: 'Overview', path: '/admin', icon: LayoutDashboard, exact: true, roles: ['SuperAdmin', 'Admin'] },
    { name: 'Escalation Queue', path: '/admin/escalation', icon: AlertTriangle, roles: ['SuperAdmin', 'Admin', 'Officer', 'Auditor'] },
    { name: 'Complaint Queue', path: '/admin/queue', icon: Inbox, roles: ['SuperAdmin', 'Admin', 'Officer'] },
    { name: 'Auditor View', path: '/admin/auditor', icon: Eye, roles: ['SuperAdmin', 'Admin', 'Auditor'] },
    { name: 'Model Card', path: '/admin/model-card', icon: ShieldCheck, roles: ['SuperAdmin', 'Admin', 'Officer', 'Auditor'] },
    { name: 'Levels & SLA', path: '/admin/escalation-settings', icon: Sliders, roles: ['SuperAdmin', 'Admin'] },
    { name: 'Officers', path: '/admin/officers', icon: UserCheck, roles: ['SuperAdmin', 'Admin'] },
    { name: 'Citizens', path: '/admin/citizens', icon: Users, roles: ['SuperAdmin', 'Admin'] },
    { name: 'Reports', path: '/admin/reports', icon: BarChart3, roles: ['SuperAdmin', 'Admin'] },
  ];
  const navItems = allNavItems.filter((item) => item.roles.includes(currentUser?.role || ''));

  const pageTitle =
    location.pathname === '/admin/escalation'
      ? 'Escalation Queue'
      : location.pathname === '/admin/escalation-settings'
        ? 'Levels & SLA Settings'
        : location.pathname === '/admin/auditor'
          ? 'Auditor Read-Only Oversight'
          : location.pathname === '/admin/queue'
            ? 'Complaint Redressal Queue'
            : location.pathname === '/admin/officers'
              ? 'Field Officers & Ward Dispatch'
              : location.pathname === '/admin/citizens'
                ? 'Registered Citizens Directory'
                : location.pathname === '/admin/reports'
                  ? 'Civic Performance Reports'
                  : 'Municipal Operations Desk';

  const renderSidebarBody = (onLinkClick) => (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col gap-5">
        {/* Brand */}
        <Link to="/" onClick={onLinkClick} className="flex items-center gap-2.5">
          <FixMyCityLogo />
          <div className="flex flex-col">
            <span className="text-[18px] font-bold text-[#001428] leading-none">FixMyCity</span>
            <span className="text-[12px] font-semibold text-[#4A3F35] mt-0.5">Municipal Command</span>
          </div>
        </Link>

        {/* Nav Links */}
        <nav aria-label="Admin command navigation" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                onClick={onLinkClick}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-[14px] px-4 py-2.5 text-[14px] font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#FAF6F0] text-[#001428] border border-[#D8CCB9] shadow-sm'
                      : 'text-[#4A3F35] hover:bg-[#F3ECE2]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Control Room Status Card */}
        <div className="rounded-[16px] bg-[#FAF6F0] p-4 border border-[#D8CCB9] flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-[#001428]">
            <span className="w-2 h-2 rounded-full bg-[#15803D]" />
            <span className="text-[12px] font-semibold">Control Room Online</span>
          </div>
          <span className="text-[12px] text-[#4A3F35]">
            SLA Monitoring &amp; Dispatch Active
          </span>
        </div>
      </div>

      {/* Admin Profile Footer */}
      <div className="flex flex-col gap-2.5 pt-4 mt-4 border-t border-[#D8CCB9]">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full bg-[#FAF6F0] border border-[#D8CCB9] text-[#001428] flex items-center justify-center font-bold text-[14px] shrink-0">
            {currentUser?.initials || 'AD'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[14px] font-semibold text-[#001428] truncate">
              {currentUser?.name || 'Admin Officer'}
            </span>
            <span className="text-[12px] text-[#4A3F35] truncate">Chief Civic Officer</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Link
            to="/"
            onClick={onLinkClick}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4A3F35] hover:text-[#001428]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Public Landing Page</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#BA1A1A] hover:underline text-left"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F3ECE2] text-[#191C1E]">
      <DemoModeBanner />
      <BackendOfflineBanner />

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Municipal Command Sidebar (Warm Sandstone Nude) */}
        <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto w-64 shrink-0 bg-[#E9DFD1] text-[#2B211B] flex-col p-5 border-r border-[#D8CCB9]">
          {renderSidebarBody(undefined)}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-[#001428]/50"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[#E9DFD1] p-6 overflow-y-auto border-r border-[#D8CCB9]">
              <div className="flex justify-end mb-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full bg-[#FAF6F0] border border-[#D8CCB9] text-[#001428]"
                  aria-label="Close Admin Navigation Menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebarBody(() => setMobileMenuOpen(false))}
            </div>
          </div>
        )}

        {/* Main Command Workspace with Warm Nude / Sandstone Backdrop */}
        <div className="flex-1 flex flex-col min-w-0 bg-gradient-to-br from-[#F3ECE2] via-[#FAF6F0] to-[#E9DFD1]">
          {/* Top Bar */}
          <header className="bg-[#FAF6F0]/90 backdrop-blur-sm border-b border-[#D8CCB9] px-4 md:px-8 h-20 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E9DFD1] border border-[#D8CCB9] text-[#001428] shrink-0"
                aria-label="Open Admin Navigation Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-[#E9DFD1] text-[#4A3F35] px-3.5 py-1.5 border border-[#D8CCB9] shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[12px] font-semibold">Gov Command Desk</span>
              </div>

              <div className="flex flex-col min-w-0">
                <h1 className="text-[17px] md:text-[18px] font-bold text-[#001428] truncate">
                  {pageTitle}
                </h1>
                <p className="text-[12px] text-[#4A3F35] truncate">
                  Real-time complaint triage, crew dispatch &amp; SLA governance
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <NotificationBell />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9DFD1] text-[#4A3F35] px-3.5 py-1.5 border border-[#D8CCB9]">
                <span className="w-2 h-2 rounded-full bg-[#15803D]" />
                <span className="text-[12px] font-semibold">Live Sync</span>
              </span>
            </div>
          </header>

          {/* Main Content Area */}
          <main id="main-content" tabIndex={-1} className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto focus:outline-none">
            {currentUser?.mustChangePassword ? (
              <div className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] max-w-md mx-auto p-6 space-y-4 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-[#001428]">Change Initial Admin Password</h2>
                  <p className="text-xs text-[#4A3F35] mt-1">
                    You must change the bootstrap password before accessing administrative operations.
                  </p>
                </div>
                {pwError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-[12px] text-xs text-red-800">
                    {pwError}
                  </div>
                )}
                <form onSubmit={handleForcedPasswordChange} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#001428] mb-1">Initial Password</label>
                    <input
                      type="password"
                      value={curPw}
                      onChange={(e) => setCurPw(e.target.value)}
                      className="w-full rounded-[10px] border border-[#D8CCB9] bg-[#F3ECE2] px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#001428] mb-1">New Password (min 10 chars)</label>
                    <input
                      type="password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      className="w-full rounded-[10px] border border-[#D8CCB9] bg-[#F3ECE2] px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#001428] mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      className="w-full rounded-[10px] border border-[#D8CCB9] bg-[#F3ECE2] px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="w-full rounded-full bg-[#001428] text-white py-2.5 text-sm font-semibold hover:bg-[#0F2942]"
                  >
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

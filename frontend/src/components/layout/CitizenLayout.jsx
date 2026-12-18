import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, PlusCircle, FileText, Users,
  Gift, Settings, LogOut, ChevronDown, ShieldCheck, MapPin, Award, Menu, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCivic } from '../../context/CivicContext';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';
import { TopBar } from './TopBar';
import { CityPinLogo } from '../common/CityPinLogo';
import { CityAssistChat } from '../common/CityAssistChat';

export const CitizenLayout = () => {
  const { currentUser, logout } = useAuth();
  const { rewardPoints } = useCivic();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const navLinks = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard, exact: true },
    { name: "Report Issue", path: "/report", icon: PlusCircle, highlight: true },
    { name: "My Complaints", path: "/my-complaints", icon: FileText },
    { name: "Community", path: "/community", icon: Users },
    { name: "Rewards", path: "/rewards", icon: Gift, badge: `${rewardPoints} pts` },
    { name: "Profile & Settings", path: "/profile", icon: Settings },
  ];

  const renderSidebarContent = (onLinkClick) => (
    <div className="portal-card p-5 space-y-5">
      {/* Profile Card Summary */}
      <div>
        <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider mb-3">
          CITIZEN PROFILE
        </p>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-sm shrink-0">
            {currentUser?.initials || "U"}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-portal-text text-sm truncate">
                {currentUser?.name || ""}
              </h3>
              <ShieldCheck className="w-4 h-4 text-status-resolvedText shrink-0" title="Verified Citizen" />
            </div>
            <p className="text-xs text-portal-textMuted truncate">
              {currentUser?.email || ""}
            </p>
            <div className="flex items-center gap-1 text-xs text-portal-textMuted mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-navy-800 shrink-0" aria-hidden="true" />
              <span>{currentUser?.ward || ""}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav aria-label="Citizen portal navigation" className="space-y-1 pt-4 border-t border-portal-border">
        {navLinks.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.name}
              to={link.path}
              end={link.exact}
              onClick={onLinkClick}
              className={({ isActive }) =>
                `flex items-center justify-between min-h-[44px] px-3 py-2 rounded-portal text-sm font-medium border-l-[3px] transition-colors ${
                  isActive
                    ? 'border-portal-saffron bg-navy-800 text-white font-bold'
                    : link.highlight
                      ? 'border-portal-saffron bg-status-pendingBg text-status-pendingText hover:opacity-90 font-semibold'
                      : 'border-transparent text-portal-textSecondary hover:text-navy-800 hover:bg-portal-surfaceMuted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-white'
                          : link.highlight
                            ? 'text-status-pendingText'
                            : 'text-navy-800'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{link.name}</span>
                  </div>
                  {link.badge && (
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-[2px] shrink-0 ${
                        isActive
                          ? 'bg-white text-navy-800'
                          : 'bg-status-pendingBg text-status-pendingText border border-status-pendingBorder/50'
                      }`}
                    >
                      {link.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-portal text-sm font-semibold text-status-breachedText hover:bg-status-breachedBg transition-colors mt-2"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </nav>

      {/* Civic Points Info */}
      <div className="bg-navy-50 border border-navy-200 rounded-portal p-3.5 text-xs text-navy-900 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-portal-textSecondary font-medium">Civic Participation</span>
          <span className="font-bold text-navy-800">Active Citizen</span>
        </div>
        <div className="w-full bg-portal-border h-2 rounded-[2px] overflow-hidden">
          <div className="bg-portal-saffron h-2 w-4/5"></div>
        </div>
        <p className="text-xs text-portal-textMuted">
          Earn +15 points for every verified resolved complaint!
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-portal-bg text-portal-text font-sans selection:bg-amber-100 selection:text-navy-900">
      <BackendOfflineBanner />
      <TopBar />

      {/* Top Citizen Header */}
      <header className="bg-white border-b border-portal-border sticky top-0 z-40">
        <div className="portal-container">
          <div className="flex items-center justify-between py-2.5 gap-4">
            <Link to="/dashboard" className="flex items-center gap-3 min-h-[44px]">
              <CityPinLogo className="w-10 h-10 shrink-0" />
              <div>
                <span className="text-xl font-bold tracking-tight text-navy-800 block leading-tight">
                  FixMyCity
                </span>
                <span className="text-xs text-portal-textMuted font-medium">
                  Citizen Civic Dashboard
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                to="/rewards"
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-portal bg-status-pendingBg border border-status-pendingBorder/60 text-status-pendingText text-xs font-bold hover:opacity-90 transition-opacity"
                title="Your Civic Reward Points"
              >
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{rewardPoints} Points</span>
              </Link>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 min-h-[44px] px-2.5 py-1 rounded-portal border border-portal-border hover:bg-portal-surfaceMuted transition-colors"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${currentUser?.avatarBg || 'bg-navy-800 text-white'}`}>
                    {currentUser?.initials || 'U'}
                  </div>
                  <div className="text-left hidden md:block">
                    <span className="text-sm font-bold text-portal-text block leading-tight">
                      {currentUser?.name || ''}
                    </span>
                    <span className="text-xs text-portal-textMuted block leading-tight">
                      {currentUser?.ward || ''}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-card shadow-md border border-portal-border py-1.5 z-50">
                    <div className="px-4 py-2 border-b border-portal-border">
                      <p className="text-xs text-portal-textMuted">Signed in as Citizen</p>
                      <p className="text-sm font-bold text-navy-900 truncate">{currentUser?.email || ''}</p>
                      <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-[2px] bg-status-resolvedBg text-status-resolvedText border border-status-resolvedBorder/40">
                        Verified Citizen
                      </span>
                    </div>

                    <Link
                      to="/dashboard"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                    >
                      <LayoutDashboard className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
                      <span>Dashboard Overview</span>
                    </Link>

                    <Link
                      to="/profile"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                    >
                      <Settings className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
                      <span>Profile &amp; Settings</span>
                    </Link>

                    <Link
                      to="/rewards"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                    >
                      <Gift className="w-4 h-4 text-status-pendingText shrink-0" aria-hidden="true" />
                      <span>Redeem Rewards</span>
                    </Link>

                    <div className="border-t border-portal-border mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-status-breachedText hover:bg-status-breachedBg text-left font-semibold"
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-portal border border-portal-borderStrong text-navy-800 hover:bg-portal-surfaceMuted transition-colors"
                aria-label="Toggle Citizen Navigation Menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[85vw] h-full bg-portal-bg p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-navy-800 uppercase tracking-wider">
                Citizen Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-portal border border-portal-border bg-white text-navy-800"
                aria-label="Close Citizen Navigation Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Layout Area: Left Sidebar + Content */}
      <div className="portal-container py-6 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <aside className="hidden lg:block lg:col-span-1 space-y-6">
            {renderSidebarContent(undefined)}
          </aside>

          <main id="main-content" tabIndex={-1} className="lg:col-span-3 focus:outline-none">
            <Outlet />
          </main>
        </div>
      </div>
      <CityAssistChat />
    </div>
  );
};

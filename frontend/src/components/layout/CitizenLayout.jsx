import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  Users,
  Gift,
  Settings,
  LogOut,
  ChevronDown,
  Headphones,
  ArrowLeft,
  Award,
  Landmark,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCivic } from '../../context/CivicContext';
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

export const CitizenLayout = () => {
  const { currentUser, logout } = useAuth();
  const { rewardPoints = 0, portalContent = {} } = useCivic() || {};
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
    { name: 'Overview', path: '/dashboard', icon: LayoutDashboard, exact: true },
    { name: 'My Complaints', path: '/my-complaints', icon: FileText },
    { name: 'Report Issue', path: '/report', icon: PlusCircle },
    { name: 'Community', path: '/community', icon: Users },
    { name: 'Civic Rewards', path: '/rewards', icon: Gift, badge: `${rewardPoints} pts` },
    { name: 'Profile & Settings', path: '/profile', icon: Settings },
  ];

  const renderSidebarBody = (onLinkClick) => (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col gap-5">
        {/* Brand */}
        <Link to="/" onClick={onLinkClick} className="flex items-center gap-2.5">
          <FixMyCityLogo />
          <div className="flex flex-col">
            <span className="text-[18px] font-bold text-[#001428] leading-none">FixMyCity</span>
            <span className="text-[12px] font-semibold text-[#4A3F35] mt-0.5">Citizen Seva Portal</span>
          </div>
        </Link>

        {/* Nav Links */}
        <nav aria-label="Citizen panel navigation" className="flex flex-col gap-1.5">
          {navLinks.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.name}
                to={link.path}
                end={link.exact}
                onClick={onLinkClick}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-[14px] px-4 py-2.5 text-[14px] font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#FAF6F0] text-[#001428] border border-[#D8CCB9] shadow-sm'
                      : 'text-[#4A3F35] hover:bg-[#F3ECE2]'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{link.name}</span>
                </span>
                {link.badge && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F3ECE2] text-[#001428] border border-[#D8CCB9]">
                    {link.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Ward Helpline Card */}
        {portalContent?.orgSettings?.helpline && (
          <div className="rounded-[16px] bg-[#FAF6F0] p-4 border border-[#D8CCB9] flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-[#4A3F35]">
              <Headphones className="w-4 h-4" aria-hidden="true" />
              <span className="text-[12px] font-semibold">24x7 {portalContent?.orgSettings?.areaLabel || 'Ward'} Helpline</span>
            </div>
            <span className="text-[20px] font-bold text-[#001428] tabular-nums">{portalContent?.orgSettings?.helpline || ''}</span>
            <span className="text-[12px] text-[#4A3F35]">
              Municipal Control Room{currentUser?.ward ? `, ${currentUser.ward}` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Citizen Profile Footer */}
      <div className="flex flex-col gap-2.5 pt-4 mt-4 border-t border-[#D8CCB9]">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full bg-[#FAF6F0] border border-[#D8CCB9] text-[#001428] flex items-center justify-center font-bold text-[14px] shrink-0">
            {currentUser?.initials || 'U'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[14px] font-semibold text-[#001428] truncate">
              {currentUser?.name || 'Citizen'}
            </span>
            <span className="text-[12px] text-[#4A3F35] truncate">
              {currentUser?.ward || currentUser?.email || ''}
            </span>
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
        {/* Left Sidebar (Warm Sandstone Nude) */}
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
                  aria-label="Close Citizen Navigation Menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebarBody(() => setMobileMenuOpen(false))}
            </div>
          </div>
        )}

        {/* Main Workspace with Warm Nude / Sandstone Backdrop */}
        <div className="flex-1 flex flex-col min-w-0 bg-gradient-to-br from-[#F3ECE2] via-[#FAF6F0] to-[#E9DFD1]">
          {/* Top Bar */}
          <header className="bg-[#FAF6F0]/90 backdrop-blur-sm border-b border-[#D8CCB9] px-4 md:px-8 h-20 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#E9DFD1] border border-[#D8CCB9] text-[#001428] shrink-0"
                aria-label="Open Citizen Navigation Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-[#E9DFD1] text-[#4A3F35] px-3.5 py-1.5 border border-[#D8CCB9] shrink-0">
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[12px] font-semibold">Verified Citizen ID</span>
              </div>

              <div className="flex flex-col min-w-0">
                <h1 className="text-[17px] md:text-[18px] font-bold text-[#001428] truncate">
                  Welcome back, {currentUser?.name || 'Citizen'}
                </h1>
                <p className="text-[12px] text-[#4A3F35] truncate">
                  {currentUser?.ward || 'Municipal Zone'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <NotificationBell />

              <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-[#E9DFD1] text-[#4A3F35] px-3.5 py-1.5 border border-[#D8CCB9]">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[12px] font-semibold tabular-nums">
                  {rewardPoints} Civic Points
                </span>
              </div>

              <Link
                to="/report"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#001428] text-white px-4 sm:px-5 py-2 text-[13px] font-semibold shadow-sm hover:bg-[#0F2942] transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Report an Issue</span>
              </Link>

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E9DFD1] hover:bg-[#D8CCB9]/70 border border-[#D8CCB9] px-2.5 py-1.5 text-[#001428]"
                  aria-label="Account menu"
                >
                  <span className="w-6 h-6 rounded-full bg-[#001428] text-white flex items-center justify-center text-[11px] font-bold">
                    {currentUser?.initials || 'U'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#4A3F35]" aria-hidden="true" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-[#FAF6F0] rounded-[16px] shadow-lg border border-[#D8CCB9] py-2 z-50">
                    <div className="px-4 py-2 border-b border-[#D8CCB9]">
                      <p className="text-[11px] text-[#4A3F35]">Signed in as Citizen</p>
                      <p className="text-[13px] font-bold text-[#001428] truncate">
                        {currentUser?.email || ''}
                      </p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-[#001428] hover:bg-[#E9DFD1]/60"
                    >
                      <Settings className="w-4 h-4 text-[#4A3F35]" />
                      <span>Profile &amp; Settings</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-[#BA1A1A] hover:bg-[#FFDAD6]/40 text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto focus:outline-none">
            <Outlet />
          </main>
        </div>
      </div>

      <CityAssistChat />
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  PhoneCall, LogOut, Menu, X, User, ChevronDown, Award, Settings, ShieldCheck, Megaphone
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCivic } from '../../context/CivicContext';
import { CityPinLogo } from '../common/CityPinLogo';
import { Mascot } from '../common/Mascot';
import { NotificationBell } from '../common/NotificationBell';

export const Header = () => {
  const { currentUser, isAuthenticated, isAdmin, isCitizen, isGuest, logout, switchRole, allowDevRoleSwitch } = useAuth();
  const { t } = useLanguage();
  const { portalContent } = useCivic();
  const location = useLocation();
  const navigate = useNavigate();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = [
    { name: t('home') || 'Home', path: '/', exact: true },
    { name: t('services') || 'Services', path: '/services' },
    { name: t('community') || 'Community', path: '/community' },
    { name: 'Track Complaint', path: '/track' },
    { name: t('aboutUs') || 'About Us', path: '/about' },
    { name: t('contact') || 'Contact', path: '/contact' }
  ];

  const announcements = portalContent?.announcements || [];

  const handleLogout = () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="bg-white sticky top-0 z-40">
      {/* Row 1: White Brand Header (Logo + 2-line title left, Helpline + small Chintu right) */}
      <div className="border-b border-portal-border bg-white">
        <div className="portal-container">
          <div className="flex items-center justify-between py-3 gap-4">
            <Link to="/" className="flex items-center gap-3 shrink-0 min-h-[44px]">
              <CityPinLogo className="w-10 h-10 sm:w-11 sm:h-11 shrink-0" />
              <div>
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-navy-800 block leading-tight">
                  FixMyCity
                </span>
                <p className="text-xs text-portal-textMuted font-medium leading-tight">
                  Citizen Civic Services Portal
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden md:flex items-center gap-3 border border-portal-border bg-portal-surfaceMuted/60 px-3 py-1.5 rounded-portal">
                <Mascot mood="wave" className="w-8 h-8 shrink-0" />
                <div className="text-left leading-tight">
                  <div className="flex items-center gap-1 text-xs font-bold text-navy-800">
                    <PhoneCall className="w-3.5 h-3.5 text-portal-saffron shrink-0" aria-hidden="true" />
                    <span>24x7 Helpline: 1800-120-2255</span>
                  </div>
                  <span className="text-xs text-portal-textMuted block">
                    Civic Grievance Redressal Desk
                  </span>
                </div>
              </div>

              {/* Mobile Hamburger Menu Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-portal border border-portal-borderStrong text-navy-800 hover:bg-portal-surfaceMuted transition-colors"
                aria-label="Toggle Navigation Menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Full-width Solid Navy Navigation Bar + Right Sign In / Register */}
      <nav aria-label="Primary navigation" className="hidden lg:block bg-navy-800 border-b border-navy-900">
        <div className="portal-container">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center whitespace-nowrap">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.exact}
                  className={({ isActive }) =>
                    `inline-flex items-center min-h-[46px] px-3.5 text-xs font-bold uppercase tracking-wide border-b-[3px] transition-colors ${
                      isActive
                        ? 'border-portal-saffron bg-navy-700 text-white'
                        : 'border-transparent text-gray-100 hover:bg-navy-700 hover:text-white'
                    }`
                  }
                >
                  {item.name}
                </NavLink>
              ))}
            </div>

            {/* Right: Sign In / Register or Authenticated Dropdown */}
            <div className="flex items-center gap-2 shrink-0 py-1.5">
              {!isGuest && <NotificationBell />}
              
              {isGuest ? (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center min-h-[36px] px-3.5 rounded-[3px] text-xs font-bold uppercase tracking-wide text-white border border-white/60 hover:bg-navy-700 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center min-h-[36px] px-3.5 rounded-[3px] text-xs font-bold uppercase tracking-wide bg-portal-saffron text-navy-950 hover:bg-portal-saffronHover transition-colors"
                  >
                    Register
                  </Link>
                </>
              ) : (
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 min-h-[36px] px-2.5 py-1 rounded-[3px] bg-navy-700 hover:bg-navy-600 text-white border border-navy-600 transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-portal-saffron text-navy-950 flex items-center justify-center font-bold text-xs">
                      {currentUser.initials || 'U'}
                    </div>
                    <span className="text-xs font-semibold truncate max-w-[140px]">
                      {currentUser.name}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-200 shrink-0" aria-hidden="true" />
                  </button>

                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-card shadow-md border border-portal-border py-1.5 z-50">
                      <div className="px-4 py-2 border-b border-portal-border">
                        <p className="text-xs text-portal-textMuted">Signed in as</p>
                        <p className="text-sm font-bold text-navy-900 truncate">{currentUser.email}</p>
                        <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-[2px] bg-navy-50 text-navy-800 border border-navy-200">
                          {currentUser.role}
                        </span>
                      </div>

                      {isCitizen && (
                        <>
                          <Link
                            to="/dashboard"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                          >
                            <User className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
                            <span>Citizen Dashboard</span>
                          </Link>
                          <Link
                            to="/rewards"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                          >
                            <Award className="w-4 h-4 text-status-pendingText shrink-0" aria-hidden="true" />
                            <span>Civic Rewards</span>
                          </Link>
                          <Link
                            to="/profile"
                            onClick={() => setUserDropdownOpen(false)}
                            className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800"
                          >
                            <Settings className="w-4 h-4 text-portal-textMuted shrink-0" aria-hidden="true" />
                            <span>Profile &amp; Settings</span>
                          </Link>
                        </>
                      )}

                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 min-h-[40px] px-4 text-sm text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800 font-medium"
                        >
                          <ShieldCheck className="w-4 h-4 text-navy-800 shrink-0" aria-hidden="true" />
                          <span>Admin Console</span>
                        </Link>
                      )}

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
              )}

              {allowDevRoleSwitch && (
                <button
                  type="button"
                  onClick={() => switchRole(isAdmin ? 'Citizen' : 'Admin')}
                  className="min-h-[36px] text-xs px-2.5 bg-status-pendingBg text-status-pendingText rounded-[2px] border border-status-pendingBorder font-mono"
                  title="Dev toggle"
                >
                  Dev: {isAdmin ? 'Admin' : 'Citizen'}
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Latest Updates Ticker Strip (from /api/portal/content) */}
      {announcements.length > 0 && (
        <div className="bg-white border-b border-portal-border">
          <div className="portal-container flex items-center gap-3 py-1.5 overflow-hidden">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-portal-saffron text-navy-950 text-xs font-bold uppercase tracking-wide shrink-0">
              <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Latest Updates</span>
            </span>

            <div className="flex-1 min-w-0 overflow-hidden">
              <div className="portal-ticker-track items-center gap-6 text-xs text-portal-text">
                {[...announcements, ...announcements].map((item, idx) => (
                  <Link
                    key={`${item.id}-${idx}`}
                    to="/about"
                    className="inline-flex items-center gap-2 hover:text-navy-800 hover:underline shrink-0"
                  >
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-navy-50 text-navy-800 border border-navy-200 font-bold uppercase text-[11px]">
                      {item.tag}
                    </span>
                    <span className="font-medium">{item.title}</span>
                    <span className="text-portal-textMuted">({item.date})</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-portal-border px-4 pt-3 pb-5 space-y-3 shadow-md">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center min-h-[44px] px-3.5 rounded-portal text-xs font-bold uppercase tracking-wide border-l-4 transition-colors ${
                    isActive
                      ? 'border-portal-saffron bg-navy-800 text-white'
                      : 'border-transparent text-portal-textSecondary hover:bg-portal-surfaceMuted hover:text-navy-800'
                  }`
                }
              >
                {item.name}
              </NavLink>
            ))}
          </nav>

          <div className="pt-3 border-t border-portal-border flex flex-col gap-2">
            {isGuest ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-secondary min-h-[44px] text-center"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-saffron min-h-[44px] text-center"
                >
                  Register
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="px-2 py-1 text-xs text-portal-textMuted">
                  Signed in as <strong className="text-portal-text">{currentUser.name}</strong> ({currentUser.role})
                </div>
                {isCitizen && (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-primary w-full min-h-[44px]"
                  >
                    Citizen Dashboard
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-primary w-full min-h-[44px]"
                  >
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-danger w-full min-h-[44px]"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

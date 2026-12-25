import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useSpring, useMotionValueEvent } from 'framer-motion';
import {
  LogOut,
  Menu,
  X,
  User,
  ChevronDown,
  Award,
  Settings,
  ShieldCheck,
  MapPinPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { NotificationBell } from '../common/NotificationBell';

const FixMyCityBrandLogo = () => (
  <svg width="42" height="42" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="shrink-0 drop-shadow-sm">
    <defs>
      <linearGradient id="fmcLogoBg" x1="0" y1="0" x2="44" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2B1F17" />
        <stop offset="100%" stopColor="#4A382C" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="42" height="42" rx="12" fill="url(#fmcLogoBg)" stroke="#B39B80" strokeOpacity="0.45" strokeWidth="1.2" />
    {/* Civic skyline / sandstone colonnade */}
    <path d="M9 33H35" stroke="#D8CCB9" strokeWidth="1.6" strokeLinecap="round" />
    <rect x="11" y="24" width="3" height="9" rx="1" fill="#E9DFD1" fillOpacity="0.55" />
    <rect x="16" y="20" width="3.5" height="13" rx="1" fill="#E9DFD1" fillOpacity="0.75" />
    <rect x="30" y="23" width="3" height="10" rx="1" fill="#E9DFD1" fillOpacity="0.55" />
    {/* Terracotta location pin with civic checkmark */}
    <path
      d="M25.5 8.5C21.36 8.5 18 11.86 18 16C18 21.62 25.5 30 25.5 30C25.5 30 33 21.62 33 16C33 11.86 29.64 8.5 25.5 8.5Z"
      fill="#B85D3B"
      stroke="#FAF6F0"
      strokeWidth="1.3"
    />
    <path d="M22.5 16L24.5 18L28.7 13.8" stroke="#FAF6F0" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    {/* Subtle saffron/green civic spark */}
    <circle cx="12" cy="13" r="1.8" fill="#E8890C" />
  </svg>
);

export const Header = () => {
  const { currentUser, isAdmin, isCitizen, isGuest, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const dropdownRef = useRef(null);

  const { scrollY, scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setIsScrolled(latest > 24);
  });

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
    { name: 'Transparency', path: '/transparency' },
    { name: t('aboutUs') || 'About Us', path: '/about' },
    { name: t('contact') || 'Contact', path: '/contact' },
  ];

  const handleReportNav = () => {
    setMobileMenuOpen(false);
    if (isGuest) {
      navigate('/login?redirect=/report');
    } else {
      navigate('/report');
    }
  };

  const handleLogout = () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header
      className={`sticky top-0 z-40 bg-[#FAF6F0]/95 backdrop-blur-sm border-b border-[#D8CCB9] transition-all duration-200 ${
        isScrolled ? 'shadow-md' : ''
      }`}
    >
      {/* Thin tricolor scroll-progress bar */}
      <div className="w-full h-[3px] bg-[#E9DFD1] overflow-hidden" aria-hidden="true">
        <motion.div
          className="h-full w-full origin-left"
          style={{
            scaleX,
            background: 'linear-gradient(90deg, #FF9933 0%, #FFFFFF 50%, #138808 100%)',
          }}
        />
      </div>
      <div
        className={`max-w-7xl mx-auto px-4 md:px-8 flex items-center justify-between gap-4 transition-all duration-200 ${
          isScrolled ? 'h-16' : 'h-20'
        }`}
      >
        {/* Left: Brand Logo */}
        <Link to="/" className="flex items-center gap-3 shrink-0 rounded-[12px] p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85D3B]">
          <FixMyCityBrandLogo />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-[19px] font-extrabold tracking-tight text-[#2B1F17] leading-none">
                FixMyCity
              </span>
              <span className="hidden xl:inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F4E3DC] text-[#8C3B2B] border border-[#B85D3B]/25">
                Civic
              </span>
            </div>
            <span className="hidden sm:block text-[11px] font-semibold tracking-wide text-[#6B5D52] mt-1">
              Smart Civic Portal
            </span>
          </div>
        </Link>

        {/* Center: Desktop Nav Pill Rail */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1 rounded-full bg-[#EFE6D8]/90 border border-[#D8CCB9] px-2 py-1.5 shadow-inner"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) =>
                `px-3.5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#3D312A] text-[#FAF6F0] shadow-sm'
                    : 'text-[#4A3F35] hover:text-[#B85D3B] hover:bg-[#FAF6F0]/70'
                }`
              }
            >
              {item.name}
            </NavLink>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {!isGuest && <NotificationBell />}

          {isGuest ? (
            <>
              <Link
                to="/login"
                className="hidden md:inline-flex items-center justify-center rounded-full bg-[#FAF6F0] text-[#3D312A] border border-[#D8CCB9] px-5 py-2 text-[13px] font-bold whitespace-nowrap hover:bg-[#E9DFD1] transition-colors"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-full bg-[#B85D3B] text-[#FAF6F0] px-4 sm:px-5 py-2 text-[13px] font-bold whitespace-nowrap shadow-sm hover:bg-[#9E4B2D] transition-colors"
              >
                Register
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              {isCitizen && (
                <button
                  type="button"
                  onClick={handleReportNav}
                  className="hidden sm:inline-flex items-center justify-center gap-2 rounded-full bg-[#3D312A] text-[#FAF6F0] px-4 py-2 text-[14px] font-semibold whitespace-nowrap shadow-sm hover:bg-[#4A3F35] transition-colors"
                >
                  <MapPinPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Report an Issue</span>
                </button>
              )}

              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F2F4F6] hover:bg-[#ECEEF0] text-[#001428] border border-[#C3C6CE] px-3 py-1.5 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-[#001428] text-white flex items-center justify-center font-bold text-xs">
                    {currentUser?.initials || 'U'}
                  </div>
                  <span className="text-[13px] font-semibold truncate max-w-[120px] hidden sm:inline">
                    {currentUser?.name}
                  </span>
                  <ChevronDown className="w-4 h-4 text-[#43474D] shrink-0" aria-hidden="true" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-[16px] shadow-lg border border-[#C3C6CE]/70 py-2 z-50">
                    <div className="px-4 py-2 border-b border-[#ECEEF0]">
                      <p className="text-[11px] text-[#43474D]">Signed in as</p>
                      <p className="text-[13px] font-bold text-[#001428] truncate">{currentUser?.email}</p>
                      <span className="inline-block mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#DBE1FF] text-[#001849]">
                        {currentUser?.role}
                      </span>
                    </div>

                    {isCitizen && (
                      <>
                        <Link
                          to="/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#191C1E] hover:bg-[#F2F4F6]"
                        >
                          <User className="w-4 h-4 text-[#43474D]" aria-hidden="true" />
                          <span>Citizen Dashboard</span>
                        </Link>
                        <Link
                          to="/rewards"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#191C1E] hover:bg-[#F2F4F6]"
                        >
                          <Award className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                          <span>Civic Rewards</span>
                        </Link>
                        <Link
                          to="/profile"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium text-[#191C1E] hover:bg-[#F2F4F6]"
                        >
                          <Settings className="w-4 h-4 text-[#43474D]" aria-hidden="true" />
                          <span>Profile &amp; Settings</span>
                        </Link>
                      </>
                    )}

                    {isAdmin && (
                      <Link
                        to={currentUser?.role === 'Auditor' ? '/admin/auditor' : currentUser?.role === 'Officer' ? '/admin/escalation' : '/admin'}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#001428] hover:bg-[#F2F4F6]"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#0A53CE]" aria-hidden="true" />
                        <span>{currentUser?.role === 'Auditor' ? 'Auditor Console' : currentUser?.role === 'Officer' ? 'Officer Workspace' : 'Admin Command Center'}</span>
                      </Link>
                    )}

                    <div className="border-t border-[#ECEEF0] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[#BA1A1A] hover:bg-[#FFDAD6]/40 text-left"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#F2F4F6] text-[#001428] border border-[#C3C6CE]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#ECEEF0] bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `block px-4 py-2.5 rounded-[12px] text-[14px] font-semibold ${
                  isActive ? 'bg-[#001428] text-white' : 'text-[#191C1E] hover:bg-[#F2F4F6]'
                }`
              }
            >
              {item.name}
            </NavLink>
          ))}
          {isGuest && (
            <div className="pt-2 border-t border-[#D8CCB9] flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center rounded-full border border-[#D8CCB9] bg-[#FAF6F0] py-2.5 text-[14px] font-semibold text-[#3D312A]"
              >
                Login
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center rounded-full bg-[#3D312A] py-2.5 text-[14px] font-semibold text-[#FAF6F0]"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

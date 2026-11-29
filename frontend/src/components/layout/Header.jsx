import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Building2, Home, Briefcase, Users, Info, Phone,
  Search, LogOut, Menu, X, User, ChevronDown, Award, Settings, ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const Header = () => {
  const { currentUser, isAuthenticated, isAdmin, isCitizen, isGuest, logout, switchRole, allowDevRoleSwitch } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 5 Nav links - strictly 5 items, merged Community & Complaints
  const navItems = [
    { name: t('home') || 'Home', path: '/', exact: true },
    { name: t('services') || 'Services', path: '/services' },
    { name: t('community') || 'Community', path: '/community' },
    { name: t('aboutUs') || 'About Us', path: '/about' },
    { name: t('contact') || 'Contact', path: '/contact' }
  ];

  const handleLogout = () => {
    setUserDropdownOpen(false);
    logout();
    navigate('/');
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-20">
          
          {/* 1. Left: Brand Logo & Title */}
          <Link to="/" className="flex items-center gap-3.5 group shrink-0">
            <div className="w-11 h-11 rounded-xl bg-navy-800 text-white flex items-center justify-center shadow-md group-hover:bg-navy-900 transition-colors">
              <Building2 className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-bold tracking-tight text-navy-800 block">
                FixMyCity
              </span>
              <p className="text-xs text-gray-500 font-medium tracking-normal -mt-0.5">
                Citizen Civic Services Portal
              </p>
            </div>
          </Link>

          {/* 2. Center: 5 Nav items with single active highlight and whitespace-nowrap */}
          <nav className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
            {navItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.exact}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-navy-50 text-navy-900 font-bold border border-navy-100 shadow-2xs'
                      : 'text-gray-600 hover:text-navy-900 hover:bg-gray-50'
                  }`
                }
              >
                {item.name}
              </NavLink>
            ))}
          </nav>

          {/* 3. Right: Action Buttons */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            {/* Quick Track link */}
            <Link
              to="/track"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium text-gray-700 hover:text-navy-900 hover:bg-gray-100 transition-colors"
            >
              <Search className="w-4 h-4 text-gray-500" />
              <span>Track Complaint</span>
            </Link>

            {/* Guest Actions */}
            {isGuest ? (
              <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-navy-800 border border-navy-800 hover:bg-navy-50 transition-colors shadow-2xs"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs"
                >
                  Register
                </Link>
              </div>
            ) : (
              /* Authenticated User Menu */
              <div className="relative pl-2 border-l border-gray-200" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-gray-100 transition-colors border border-transparent hover:border-gray-200"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${currentUser.avatarBg || 'bg-navy-800 text-white'} shadow-2xs`}>
                    {currentUser.initials || 'U'}
                  </div>
                  <div className="text-left hidden md:block">
                    <span className="text-xs font-bold text-gray-900 block leading-tight">
                      {currentUser.name}
                    </span>
                    <span className="text-[11px] text-gray-500 block leading-none">
                      {currentUser.role} {currentUser.ward ? `• ${currentUser.ward}` : ''}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="px-4 py-2.5 border-b border-gray-100">
                      <p className="text-xs text-gray-500">Signed in as</p>
                      <p className="text-sm font-bold text-navy-900 truncate">{currentUser.email}</p>
                      <span className={`inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        isAdmin ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {currentUser.role}
                      </span>
                    </div>

                    {isCitizen && (
                      <>
                        <Link
                          to="/dashboard"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          <User className="w-4 h-4 text-gray-500" />
                          <span>Citizen Dashboard</span>
                        </Link>
                        <Link
                          to="/rewards"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          <Award className="w-4 h-4 text-amber-500" />
                          <span>Civic Rewards</span>
                        </Link>
                        <Link
                          to="/profile"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          <Settings className="w-4 h-4 text-gray-500" />
                          <span>Profile & Settings</span>
                        </Link>
                      </>
                    )}

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 font-medium"
                      >
                        <ShieldCheck className="w-4 h-4 text-navy-800" />
                        <span>Admin Console</span>
                      </Link>
                    )}

                    <div className="border-t border-gray-100 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 text-left font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Optional Dev Role Switcher strictly behind flag */}
            {allowDevRoleSwitch && (
              <button
                type="button"
                onClick={() => switchRole(isAdmin ? 'Citizen' : 'Admin')}
                className="text-xs px-2 py-1 bg-amber-100 text-amber-800 rounded border border-amber-300 font-mono"
                title="Dev toggle"
              >
                Dev: {isAdmin ? 'Admin' : 'Citizen'}
              </button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="lg:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-gray-600 hover:text-navy-900 hover:bg-gray-100"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-gray-200 px-4 pt-2 pb-6 space-y-3">
          <nav className="flex flex-col space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.exact}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-navy-50 text-navy-900 font-bold' : 'text-gray-700 hover:bg-gray-50'
                  }`
                }
              >
                {item.name}
              </NavLink>
            ))}
          </nav>

          <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
            <Link
              to="/track"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg flex items-center gap-2"
            >
              <Search className="w-4 h-4" />
              <span>Track Complaint</span>
            </Link>

            {isGuest ? (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-navy-800 border border-navy-800 hover:bg-navy-50"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center px-4 py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Register
                </Link>
              </div>
            ) : (
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <div className="px-3 py-1 text-xs text-gray-500">
                  Signed in as <strong className="text-gray-800">{currentUser.name}</strong> ({currentUser.role})
                </div>
                {isCitizen && (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-sm font-semibold bg-navy-800 text-white text-center"
                  >
                    Citizen Dashboard
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-sm font-semibold bg-navy-800 text-white text-center"
                  >
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-center px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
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

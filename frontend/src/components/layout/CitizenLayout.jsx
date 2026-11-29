import React, { useState, useRef, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Building2, LayoutDashboard, PlusCircle, FileText, Users,
  Gift, Settings, LogOut, ChevronDown, Bell, ShieldCheck, MapPin, Award
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCivic } from '../../context/CivicContext';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';

export const CitizenLayout = () => {
  const { currentUser, logout } = useAuth();
  const { rewardPoints } = useCivic();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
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
    logout();
    navigate('/login');
  };

  const navLinks = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard, exact: true },
    { name: "Report Issue", path: "/report", icon: PlusCircle, highlight: true },
    { name: "My Complaints", path: "/my-complaints", icon: FileText },
    { name: "Community", path: "/community", icon: Users },
    { name: "Rewards", path: "/rewards", icon: Gift, badge: `${rewardPoints || 100} pts` },
    { name: "Profile & Settings", path: "/profile", icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-gray-900 font-sans selection:bg-amber-100 selection:text-navy-900">
      <BackendOfflineBanner />

      {/* Top Citizen Bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-18">
            
            {/* Logo */}
            <Link to="/dashboard" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center shadow-xs">
                <Building2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight text-navy-800 block">
                  FixMyCity
                </span>
                <span className="text-xs text-gray-500 font-medium">
                  Citizen Civic Dashboard
                </span>
              </div>
            </Link>

            {/* Right: Points badge + User Avatar Dropdown */}
            <div className="flex items-center gap-3">
              {/* Rewards Points Badge */}
              <Link
                to="/rewards"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100 transition-colors"
                title="Your Civic Reward Points"
              >
                <Award className="w-3.5 h-3.5 text-amber-500" />
                <span>{rewardPoints || 100} Points</span>
              </Link>

              {/* User Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-gray-100 transition-colors"
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${currentUser?.avatarBg || 'bg-navy-800 text-white'} shadow-xs`}>
                    {currentUser?.initials || 'AS'}
                  </div>
                  <div className="text-left hidden md:block">
                    <span className="text-sm font-bold text-gray-900 block leading-tight">
                      {currentUser?.name || 'Amit Sharma'}
                    </span>
                    <span className="text-xs text-gray-500 block leading-none">
                      {currentUser?.ward || 'Ward 12'}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-gray-500" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="px-4 py-2.5 border-b border-gray-100">
                      <p className="text-xs text-gray-500">Signed in as Citizen</p>
                      <p className="text-sm font-bold text-navy-900 truncate">{currentUser?.email || 'amit.sharma@example.com'}</p>
                      <span className="inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Verified Citizen
                      </span>
                    </div>

                    <Link
                      to="/dashboard"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <LayoutDashboard className="w-4 h-4 text-gray-500" />
                      <span>Dashboard Overview</span>
                    </Link>

                    <Link
                      to="/profile"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <Settings className="w-4 h-4 text-gray-500" />
                      <span>Profile & Settings</span>
                    </Link>

                    <Link
                      to="/rewards"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <Gift className="w-4 h-4 text-amber-500" />
                      <span>Redeem Rewards</span>
                    </Link>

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
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout Area: Left Sidebar + Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Left Sidebar */}
          <aside className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-6 space-y-6">
              
              {/* Profile Card Summary */}
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">
                  CITIZEN PROFILE
                </p>
                <div className="flex items-center gap-3.5">
                  <div className="w-13 h-13 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-base shadow-xs">
                    {currentUser?.initials || "AS"}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-gray-900 text-base truncate">
                        {currentUser?.name || "Amit Sharma"}
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" title="Verified Citizen" />
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {currentUser?.email || "amit.sharma@example.com"}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      <span>{currentUser?.ward || "Ward 12"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Menu */}
              <nav className="space-y-1.5 pt-4 border-t border-gray-100">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <NavLink
                      key={link.name}
                      to={link.path}
                      end={link.exact}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-navy-50 text-navy-900 font-bold border border-navy-100'
                            : link.highlight
                              ? 'text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100 font-semibold'
                              : 'text-gray-600 hover:text-navy-900 hover:bg-gray-50'
                        }`
                      }
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${link.highlight ? 'text-emerald-600' : 'text-gray-500'}`} />
                        <span>{link.name}</span>
                      </div>
                      {link.badge && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          {link.badge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors pt-3"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </nav>

              {/* Civic Points Progress */}
              <div className="bg-navy-50/70 border border-navy-100 rounded-xl p-3.5 text-xs text-navy-900 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600 font-medium">Civic Participation</span>
                  <span className="font-bold text-emerald-600">Active Champion</span>
                </div>
                <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-2 rounded-full w-4/5"></div>
                </div>
                <p className="text-xs text-gray-500 pt-1">
                  Earn +15 points for every verified resolved complaint!
                </p>
              </div>

            </div>
          </aside>

          {/* Main Citizen Content */}
          <main className="lg:col-span-3">
            <Outlet />
          </main>

        </div>
      </div>
    </div>
  );
};

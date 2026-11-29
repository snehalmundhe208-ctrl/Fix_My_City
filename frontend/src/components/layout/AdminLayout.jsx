import React from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Building2, LayoutDashboard, Inbox, UserCheck, Award,
  Users, BarChart3, LogOut, ShieldCheck, Bell, Activity
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BackendOfflineBanner } from '../common/BackendOfflineBanner';

export const AdminLayout = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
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

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-gray-900 font-sans selection:bg-amber-100 selection:text-navy-900">
      
      {/* 1. Dark Navy Left Sidebar */}
      <aside className="w-64 bg-[#0F1F3D] text-gray-200 flex flex-col shrink-0 fixed inset-y-0 left-0 z-50 shadow-xl">
        
        {/* Brand Header */}
        <div className="h-20 flex items-center gap-3 px-6 border-b border-navy-700/60">
          <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center border border-navy-600 shadow-sm">
            <Building2 className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <span className="text-lg font-bold text-white tracking-tight block">
              FixMyCity
            </span>
            <span className="text-xs text-emerald-400 font-semibold tracking-wide uppercase">
              Admin Command
            </span>
          </div>
        </div>

        {/* Live SLA System Status Indicator */}
        <div className="mx-4 mt-4 px-3.5 py-2.5 rounded-lg bg-navy-900/80 border border-navy-700/70 text-xs flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-gray-300 font-medium">Real-time SLA Active</span>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.exact}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500 text-white font-bold shadow-md'
                      : 'text-gray-300 hover:text-white hover:bg-navy-800/80'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Admin Profile & Logout at Bottom */}
        <div className="p-4 border-t border-navy-700/60 bg-navy-900/50">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shadow-inner">
              {currentUser?.initials || 'SV'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white truncate">
                {currentUser?.name || 'Sunil K. Verma'}
              </p>
              <p className="text-xs text-gray-400 truncate">
                Central Administrator
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-navy-800 hover:bg-red-900/60 text-red-300 hover:text-white border border-navy-700 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* 2. Right Content Wrapper with Left Margin for Fixed Sidebar */}
      <div className="flex-1 ml-64 flex flex-col min-h-screen">
        <BackendOfflineBanner />

        {/* Top Admin Bar */}
        <header className="h-20 bg-white border-b border-gray-200 sticky top-0 z-40 px-6 sm:px-8 flex items-center justify-between shadow-2xs">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              {location.pathname === '/admin/queue' ? 'Complaint Redressal Queue' :
               location.pathname === '/admin/officers' ? 'Field Officers & Ward Dispatch' :
               location.pathname === '/admin/compensation' ? 'SLA Delay Compensation Audit' :
               location.pathname === '/admin/citizens' ? 'Registered Citizens Directory' :
               location.pathname === '/admin/reports' ? 'Civic Performance Reports' :
               'Central Command Overview'}
            </h1>
            <p className="text-xs text-gray-500 font-medium">
              Statutory Redressal Framework • SLA Monitoring Console
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs text-gray-600 font-medium">
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span>Ward 1 to 14 Monitored</span>
            </div>

            <div className="flex items-center gap-2 pl-3 border-l border-gray-200">
              <div className="w-8 h-8 rounded-full bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center font-bold text-xs">
                ADM
              </div>
              <span className="text-xs font-semibold text-gray-700 hidden md:inline">
                Command Mode
              </span>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

    </div>
  );
};

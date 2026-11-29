import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AccessDenied403 = () => {
  const { currentUser, isCitizen, isAdmin } = useAuth();

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-5 border border-red-100 shadow-inner">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-100 text-red-700 mb-3">
          Error 403 • Access Denied
        </span>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Restricted Command Area
        </h1>

        <p className="text-gray-600 text-sm leading-relaxed mb-6">
          You do not have administrative privileges to access the municipal backend console. 
          {currentUser && (
            <span className="block mt-2 font-medium text-navy-800">
              Current account: {currentUser.name} ({currentUser.role})
            </span>
          )}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {isCitizen ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-navy-800 hover:bg-navy-900 text-white shadow-sm transition-all"
            >
              <User className="w-4 h-4" />
              <span>Citizen Dashboard</span>
            </Link>
          ) : isAdmin ? (
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-navy-800 hover:bg-navy-900 text-white shadow-sm transition-all"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Admin Console</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-navy-800 hover:bg-navy-900 text-white shadow-sm transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Sign In</span>
            </Link>
          )}

          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Home Portal</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

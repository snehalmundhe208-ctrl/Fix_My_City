import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, ShieldCheck, Mail, Lock, ArrowRight, UserCheck, ShieldAlert, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { initiateLogin } = useAuth();

  const isExpired = searchParams.get('expired') === 'true';
  const redirectPath = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('amit.sharma@example.com');
  const [password, setPassword] = useState('citizenPass123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide both email and password');
      return;
    }
    setError('');
    setLoading(true);

    const role = email.toLowerCase().includes('admin') ? 'Admin' : 'Citizen';
    try {
      await initiateLogin(email, password, role);
      navigate(redirectPath ? `/mfa?redirect=${encodeURIComponent(redirectPath)}` : '/mfa');
    } catch (err) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCitizen = () => {
    setEmail('amit.sharma@example.com');
    setPassword('citizenPass123');
  };

  const setDemoAdmin = () => {
    setEmail('admin@fixmycity.org');
    setPassword('adminSecure123');
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex flex-col lg:flex-row bg-white">
      
      {/* Left Half: Calm local SVG illustration with gradient */}
      <div className="relative lg:w-1/2 min-h-[300px] lg:min-h-auto flex flex-col justify-between p-8 sm:p-12 text-white overflow-hidden bg-navy-900">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40 mix-blend-overlay"
          style={{ backgroundImage: `url('/images/auth-bg.svg')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/80 to-navy-900/60" />

        <div className="relative z-10">
          <Link to="/" className="flex items-center gap-3 w-fit group">
            <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center border border-navy-700 shadow-sm group-hover:bg-navy-700 transition-colors">
              <Building2 className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-xl font-bold tracking-tight">FixMyCity</span>
          </Link>
        </div>

        <div className="relative z-10 max-w-md my-8">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Citizen & Admin Portal Access
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-3 leading-snug">
            Civic Participation Made Simple, Transparent & Accountable.
          </h2>
          <p className="text-sm text-gray-300 mt-2 leading-relaxed">
            Sign in to submit complaints, monitor field repair status with audit photos, claim monthly municipal rewards, or manage central redressal dispatch.
          </p>
        </div>

        <div className="relative z-10 text-xs text-gray-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Encrypted with standard 256-bit civic portal credentials</span>
        </div>
      </div>

      {/* Right Half: Clean White Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-[#F8F9FB]">
        <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-gray-200/90 shadow-xs">
          
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Sign in to your account</h1>
            <p className="text-xs text-gray-500 mt-1">
              Select a quick demo credential or enter your civic account details
            </p>
          </div>

          {/* Session Expired Alert if redirected */}
          {isExpired && (
            <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Your session has expired. Please sign in again to continue.</span>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Demo Fillers */}
          <div className="mb-6 p-3 bg-navy-50/80 rounded-xl border border-navy-100 space-y-2">
            <p className="text-xs font-bold text-navy-800 uppercase tracking-wider">
              Quick Demo Fillers:
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={setDemoCitizen}
                className="flex-1 py-1.5 px-2 bg-white hover:bg-navy-100 text-navy-800 border border-navy-200 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <UserCheck className="w-3.5 h-3.5 text-navy-800" />
                <span>Citizen Demo</span>
              </button>
              <button
                type="button"
                onClick={setDemoAdmin}
                className="flex-1 py-1.5 px-2 bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-purple-700" />
                <span>Admin Demo</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full text-sm pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-navy-800 hover:text-navy-900 font-semibold"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full text-sm pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl text-sm font-bold bg-navy-800 hover:bg-navy-900 text-white disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-xs"
            >
              <span>{loading ? 'Authenticating...' : 'Sign in'}</span>
              <ArrowRight className="w-4 h-4 text-emerald-400" />
            </button>
          </form>

          <p className="text-center text-xs text-gray-500 mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="font-bold text-navy-800 hover:text-navy-950 underline">
              Create account
            </Link>
          </p>

        </div>
      </div>
    </div>
  );
};

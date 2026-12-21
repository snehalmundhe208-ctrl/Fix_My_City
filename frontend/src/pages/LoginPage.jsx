import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Mascot } from '../components/common/Mascot';
import { PageHeader } from '../components/common/PageHeader';
import { CityPinLogo } from '../components/common/CityPinLogo';

export const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { initiateLogin } = useAuth();

  const isExpired = searchParams.get('expired') === 'true';
  const redirectPath = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      const result = await initiateLogin(email, password, role);
      const target =
        result?.user?.role === 'Admin'
          ? '/admin'
          : (redirectPath || '/dashboard');
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Portal Sign In"
        subtitle="Access your Citizen or Admin account using email verification OTP"
        breadcrumb={[{ label: 'Sign In' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Info Panel (Flat Navy, no image overlay) */}
        <div className="lg:col-span-5 bg-navy-800 text-white rounded-card border border-navy-900 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-3">
            <CityPinLogo className="w-10 h-10 shrink-0 border border-navy-600 rounded-portal" />
            <span className="text-xl font-bold tracking-tight">FixMyCity</span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded-[2px] text-xs font-bold bg-portal-saffron text-navy-950">
                Citizen &amp; Admin Access
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                Civic Participation Made Simple &amp; Accountable
              </h2>
              <p className="text-xs sm:text-sm text-gray-200 leading-relaxed">
                Sign in to submit complaints, monitor field repair status, claim rewards, or manage central redressal dispatch.
              </p>
            </div>
            <div className="hidden sm:flex items-center justify-center shrink-0 bg-white rounded-card p-1.5 border border-navy-600">
              <Mascot mood="wave" className="w-16 h-16" />
            </div>
          </div>

          <div className="text-xs text-gray-200 flex items-center gap-2 pt-4 border-t border-navy-700">
            <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Protected with 6-digit email OTP verification</span>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 portal-card p-6 sm:p-8 flex items-center">
          <div className="w-full max-w-md mx-auto">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-navy-800">Sign in to your account</h2>
              <p className="text-xs text-portal-textMuted mt-1">
                Enter your registered email and password. A 6-digit OTP will be sent to your email.
              </p>
            </div>

            {isExpired && (
              <div className="mb-4 p-3 bg-status-pendingBg border border-status-pendingBorder/60 rounded-portal text-xs text-status-pendingText flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Your session has expired. Please sign in again to continue.</span>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 bg-status-breachedBg border border-status-breachedBorder/60 rounded-portal text-xs text-status-breachedText flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="portal-label">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="portal-input pl-10 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-semibold text-portal-text">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-navy-800 hover:underline font-semibold"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="portal-input pl-10 text-sm"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full min-h-[44px]"
              >
                <span>{loading ? 'Authenticating...' : 'Sign in'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <p className="text-center text-xs text-portal-textMuted mt-5 pt-4 border-t border-portal-border">
              Don't have an account?{' '}
              <Link to="/register" className="font-bold text-navy-800 underline">
                Create account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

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
      const r = result?.user?.role;
      const target =
        r === 'Auditor'
          ? '/admin/auditor'
          : r === 'Officer'
            ? '/admin/escalation'
            : ['SuperAdmin', 'Admin'].includes(r)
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
        {/* Left Info Panel (Warm Espresso / Secretariat Backdrop) */}
        <div className="lg:col-span-5 relative overflow-hidden bg-[#2B1F17] text-[#FAF6F0] rounded-[24px] border border-[#D8CCB9] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-sm">
          <img
            src="/images/hero-building.jpg"
            alt="Civic secretariat"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#2B1F17]/95 via-[#3D312A]/85 to-[#2B1F17]/75"
          />

          <div className="relative z-10 flex items-center gap-3">
            <CityPinLogo className="w-10 h-10 shrink-0 border border-[#D8CCB9]/30 rounded-[12px]" />
            <span className="text-xl font-bold tracking-tight text-[#FAF6F0]">FixMyCity</span>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="space-y-2.5">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#FAF6F0] text-[#3D312A]">
                Citizen &amp; Admin Access
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug text-[#FAF6F0]">
                Civic Participation Made Simple &amp; Accountable
              </h2>
              <p className="text-xs sm:text-sm text-[#E9DFD1] leading-relaxed">
                Sign in to submit complaints, monitor field repair status, claim rewards, or manage central redressal dispatch.
              </p>
            </div>
            <div className="hidden sm:flex items-center justify-center shrink-0 bg-[#FAF6F0] rounded-[16px] p-1.5 border border-[#D8CCB9]">
              <Mascot mood="wave" className="w-16 h-16" />
            </div>
          </div>

          <div className="relative z-10 text-xs text-[#E9DFD1] flex items-center gap-2 pt-4 border-t border-[#D8CCB9]/25">
            <ShieldCheck className="w-4 h-4 text-[#D8CCB9] shrink-0" aria-hidden="true" />
            <span>Protected with encrypted JWT authentication</span>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] shadow-sm p-6 sm:p-8 flex items-center">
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
                className="w-full min-h-[44px] rounded-full bg-[#3D312A] hover:bg-[#4A3F35] text-[#FAF6F0] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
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

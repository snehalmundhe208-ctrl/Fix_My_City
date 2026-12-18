import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, KeyRound, ArrowLeft, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/common/PageHeader';

export const ForgotPasswordPage = () => {
  const { requestPasswordReset, resetPasswordWithOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Email, 2: OTP + New Password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setError(null);

    try {
      await requestPasswordReset(email.trim());
      setStep(2);
    } catch (err) {
      setError(err.message || 'Unable to request password reset. Please check your email.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await resetPasswordWithOtp(email.trim(), otp.trim(), newPassword);
      setSuccessMsg('Your password has been successfully reset! Redirecting to login...');
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP. Please verify the code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Reset Account Password"
        subtitle="Verify your registered email address with a one-time code to set a new password"
        breadcrumb={[{ label: 'Sign In', to: '/login' }, { label: 'Reset Password' }]}
      />
      <div className="flex items-center justify-center py-4">
      <div className="max-w-md w-full portal-card p-6 sm:p-8 space-y-5">
        
        {/* Header Icon */}
        <div className="text-center">
          <div className="w-12 h-12 rounded-portal bg-navy-50 text-navy-800 flex items-center justify-center mx-auto mb-3 border border-navy-200">
            <KeyRound className="w-6 h-6 text-navy-800" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-navy-800">
            {step === 1 ? 'Reset Password' : 'Verify & Set New Password'}
          </h2>
          <p className="text-xs sm:text-sm text-portal-textMuted mt-1">
            {step === 1
              ? 'Enter your registered email address to receive a 6-digit verification code.'
              : `Enter the 6-digit code sent to ${email} and choose your new password.`}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-status-breachedBg border border-status-breachedBorder/60 rounded-portal text-xs text-status-breachedText flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 bg-status-resolvedBg border border-status-resolvedBorder/60 rounded-portal text-xs text-status-resolvedText flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {step === 2 && (
          <div className="p-3 bg-status-progressBg border border-status-progressBorder/60 rounded-portal text-xs text-status-progressText">
            Check your email inbox for the 6-digit verification code. Single-use only, valid for 3 minutes.
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Registered Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. amit.sharma@example.com"
                  className="w-full text-sm pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full py-2.5 rounded-xl text-sm font-bold bg-navy-800 hover:bg-navy-900 text-white disabled:opacity-50 transition-all shadow-xs"
            >
              {loading ? 'Sending Code...' : 'Send Verification OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full text-center text-lg tracking-widest font-mono py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                required
              />
              <p className="text-[11px] text-gray-400 mt-1">Code expires in 3 minutes.</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full text-sm pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full text-sm pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !otp.trim() || !newPassword}
              className="w-full py-2.5 rounded-xl text-sm font-bold bg-navy-800 hover:bg-navy-900 text-white disabled:opacity-50 transition-all shadow-xs"
            >
              {loading ? 'Resetting Password...' : 'Reset & Save Password'}
            </button>
          </form>
        )}

        <div className="text-center pt-2 border-t border-gray-100">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:text-navy-950"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>

      </div>
      </div>
    </div>
  );
};

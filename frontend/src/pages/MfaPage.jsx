import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, ArrowLeft, RefreshCw, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/common/PageHeader';

export const MfaPage = () => {
  const navigate = useNavigate();
  const { pendingMfaUser, verifyMfaOtp, resendMfaOtp } = useAuth();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timeLeft, setTimeLeft] = useState(180); // 3-minute statutory expiry
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft]);

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const digits = pasted.split('');
    const nextOtp = ['', '', '', '', '', ''];
    digits.forEach((d, idx) => {
      nextOtp[idx] = d;
    });
    setOtp(nextOtp);
    const focusIdx = Math.min(digits.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    if (!pendingMfaUser?.email) {
      setError('No active login session found. Please sign in again.');
      return;
    }
    setResending(true);
    setError('');
    setInfoMessage('');
    try {
      await resendMfaOtp();
      setOtp(['', '', '', '', '', '']);
      setTimeLeft(180);
      setInfoMessage('A fresh 6-digit verification code has been sent to your email.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message || 'Unable to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) {
      setError('Please enter all 6 digits of the verification code sent to your email.');
      return;
    }

    if (timeLeft <= 0) {
      setError('Verification code has expired (3 minutes limit). Please request a new code.');
      return;
    }

    setSubmitting(true);
    setError('');
    setInfoMessage('');
    const result = await verifyMfaOtp(code);
    setSubmitting(false);

    if (result.success) {
      const searchParams = new URLSearchParams(window.location.search);
      const redirect = searchParams.get('redirect');
      if (redirect && result.destination !== '/admin') {
        navigate(redirect);
      } else {
        navigate(result.destination);
      }
    } else {
      setError(result.message || 'Verification failed');
    }
  };

  const maskedEmail = pendingMfaUser?.email
    ? pendingMfaUser.email.replace(/(.{2})(.*)(?=@)/, (_, a, b) => a + '*'.repeat(Math.max(1, b.length)))
    : null;

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Two-Step OTP Verification"
        subtitle="Confirm your identity using the 6-digit code delivered to your email"
        breadcrumb={[{ label: 'Sign In', to: '/login' }, { label: 'Verify OTP' }]}
      />
      <div className="flex items-center justify-center py-4">
      <div className="w-full max-w-md portal-card p-6 sm:p-8 text-center">
        {/* Shield + Lock Icon */}
        <div className="relative mx-auto w-14 h-14 rounded-portal bg-navy-800 text-white flex items-center justify-center mb-4">
          <ShieldCheck className="w-8 h-8 text-portal-saffron" aria-hidden="true" />
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-portal-saffron text-navy-950 flex items-center justify-center border border-navy-800">
            <Lock className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
          </div>
        </div>

        <h2 className="text-xl font-bold text-navy-800">Verify it's you</h2>
        {maskedEmail ? (
          <p className="text-xs sm:text-sm text-portal-textMuted mt-1.5 leading-relaxed">
            We have sent a 6-digit one-time code via email to <br />
            <strong className="text-portal-text font-semibold">{maskedEmail}</strong>
          </p>
        ) : (
          <p className="text-xs sm:text-sm text-status-breachedText mt-2 leading-relaxed">
            No pending sign-in session found. Please return to login first.
          </p>
        )}

        {infoMessage && (
          <div className="mt-4 p-2.5 rounded-portal bg-status-resolvedBg text-status-resolvedText text-xs font-medium border border-status-resolvedBorder/60 flex items-center justify-center gap-1.5">
            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{infoMessage}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-2.5 rounded-portal bg-status-breachedBg text-status-breachedText text-xs font-medium border border-status-breachedBorder/60">
            {error}
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-6 space-y-5">
          {/* 6-digit OTP boxes */}
          <div className="flex items-center justify-center gap-2" onPaste={handlePaste}>
            {otp.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => (inputRefs.current[idx] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                aria-label={`OTP digit ${idx + 1}`}
                className="w-11 h-12 sm:w-12 sm:h-13 text-center text-xl font-bold text-navy-800 bg-portal-bg border border-portal-borderStrong rounded-input focus:bg-white focus:outline-none focus:border-navy-800 focus:ring-2 focus:ring-navy-800/20"
              />
            ))}
          </div>

          {/* Countdown timer */}
          <div className="text-xs text-portal-textMuted flex items-center justify-center gap-1.5">
            <span>Code expires in</span>
            <span className="font-bold text-status-pendingText bg-status-pendingBg px-2 py-0.5 rounded-[2px] border border-status-pendingBorder/60 font-mono">
              {formatTimer(timeLeft)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || !pendingMfaUser}
            className="btn-primary w-full min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? 'Verifying...' : 'Confirm & Proceed'}</span>
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-portal-border flex flex-col gap-2 text-xs">
          <div className="text-portal-textMuted">
            <span>Didn't get the code? </span>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || !pendingMfaUser}
              className="font-bold text-navy-800 hover:underline inline-flex items-center gap-1 ml-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{resending ? 'Sending...' : 'Resend'}</span>
            </button>
          </div>

          <Link
            to="/login"
            className="text-portal-textMuted hover:text-navy-800 font-medium inline-flex items-center justify-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
            <span>Back to Login</span>
          </Link>
        </div>
      </div>
      </div>
    </div>
  );
};

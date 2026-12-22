import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, User, Phone, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Mascot } from '../components/common/Mascot';
import { PageHeader } from '../components/common/PageHeader';
import { CityPinLogo } from '../components/common/CityPinLogo';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { registerCitizen } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nameClean = name.trim();
    const emailClean = email.trim().toLowerCase();
    const phoneClean = phone.replace(/[\s\-]+/g, '').trim();

    if (!nameClean || !emailClean || !phoneClean || !password) {
      setError('Incomplete details. Please fill in Full Name, Email, 10-digit Phone Number, and Password.');
      return;
    }
    if (nameClean.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (emailClean.includes('..') || !EMAIL_REGEX.test(emailClean) || !emailClean.endsWith('@gmail.com')) {
      setError('Incorrect mail ID. Only @gmail.com email addresses are allowed for registration.');
      return;
    }
    if (!/^\d{10}$/.test(phoneClean)) {
      setError('Phone number invalid. Please enter a valid 10-digit phone number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await registerCitizen({ name: nameClean, email: emailClean, phone: phoneClean, password });
      navigate('/mfa');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Create Citizen Account"
        subtitle="Register to submit civic grievances, track SLA timelines, and earn municipal rewards"
        breadcrumb={[{ label: 'Register' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Warm Espresso / Secretariat Info Panel */}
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
                Citizen Registration
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug text-[#FAF6F0]">
                Become an Active Citizen Guardian in Your Ward
              </h2>
              <p className="text-xs sm:text-sm text-[#E9DFD1] leading-relaxed">
                Report civic bottlenecks, earn verified community points, and receive statutory delay compensation when deadlines are breached.
              </p>
            </div>
            <div className="hidden sm:flex items-center justify-center shrink-0 bg-[#FAF6F0] rounded-[16px] p-1.5 border border-[#D8CCB9]">
              <Mascot mood="wave" className="w-16 h-16" />
            </div>
          </div>

          <div className="relative z-10 text-xs text-[#E9DFD1] flex items-center gap-2 pt-4 border-t border-[#D8CCB9]/25">
            <ShieldCheck className="w-4 h-4 text-[#D8CCB9] shrink-0" aria-hidden="true" />
            <span>Citizen role verification via email OTP</span>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] shadow-sm p-6 sm:p-8">
          <div className="max-w-md mx-auto">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-navy-800">Citizen Registration Form</h2>
              <p className="text-xs text-portal-textMuted mt-1">
                Fill in your contact details and municipal ward below
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-status-breachedBg border border-status-breachedBorder/60 rounded-portal text-xs text-status-breachedText flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="portal-label">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Amit Sharma"
                    className="portal-input pl-10 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="portal-label">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="email"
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
                <label className="portal-label">Phone Number (10 digits)</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9822012345"
                    className="portal-input pl-10 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="portal-label">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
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
                <span>{loading ? 'Registering...' : 'Create Citizen Account'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <p className="text-center text-xs text-portal-textMuted mt-5 pt-4 border-t border-portal-border">
              Already have an account?{' '}
              <Link to="/login" className="font-bold text-navy-800 underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

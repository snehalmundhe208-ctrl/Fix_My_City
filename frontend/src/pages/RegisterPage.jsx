import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, User, Phone, MapPin, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Mascot } from '../components/common/Mascot';
import { PageHeader } from '../components/common/PageHeader';
import { CityPinLogo } from '../components/common/CityPinLogo';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { registerCitizen } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [ward, setWard] = useState('Ward 12');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('Please fill in all required fields.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      await registerCitizen({ name, email, phone, password, ward });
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
        {/* Left Flat Navy Info Panel */}
        <div className="lg:col-span-5 bg-navy-800 text-white rounded-card border border-navy-900 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-3">
            <CityPinLogo className="w-10 h-10 shrink-0 border border-navy-600 rounded-portal" />
            <span className="text-xl font-bold tracking-tight">FixMyCity</span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded-[2px] text-xs font-bold bg-portal-saffron text-navy-950">
                Citizen Registration
              </span>
              <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                Become an Active Citizen Guardian in Your Ward
              </h2>
              <p className="text-xs sm:text-sm text-gray-200 leading-relaxed">
                Report civic bottlenecks, earn verified community points, and receive statutory delay compensation when deadlines are breached.
              </p>
            </div>
            <div className="hidden sm:flex items-center justify-center shrink-0 bg-white rounded-card p-1.5 border border-navy-600">
              <Mascot mood="wave" className="w-16 h-16" />
            </div>
          </div>

          <div className="text-xs text-gray-200 flex items-center gap-2 pt-4 border-t border-navy-700">
            <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Citizen role verification via email OTP</span>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 portal-card p-6 sm:p-8">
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

            <form onSubmit={handleSubmit} className="space-y-4">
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
                <label className="portal-label">Phone Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98220 12345"
                    className="portal-input pl-10 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="portal-label">Residential Ward</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <select
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    className="portal-select pl-10 text-sm"
                  >
                    {Array.from({ length: 14 }, (_, i) => `Ward ${i + 1}`).map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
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
                className="btn-primary w-full min-h-[44px]"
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

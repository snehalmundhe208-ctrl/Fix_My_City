import React, { useState } from 'react';
import {
  User, Phone, MapPin, Mail, Lock, ShieldCheck,
  CheckCircle, AlertCircle, Save, KeyRound, Award
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCivic } from '../context/CivicContext';
import { PageHeader } from '../components/common/PageHeader';

export const ProfileSettingsPage = () => {
  const { currentUser, updateUserProfile, changeUserPassword } = useAuth();
  const { rewardPoints, portalContent } = useCivic();
  const orgWards = Array.from(
    new Set([
      ...(portalContent?.orgSettings?.wards || []),
      ...(currentUser?.ward ? [currentUser.ward] : []),
    ])
  );

  // Profile Form State
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [ward, setWard] = useState(currentUser?.ward || '');
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(Boolean(currentUser?.leaderboardOptIn));
  const [leaderboardNickname, setLeaderboardNickname] = useState(currentUser?.leaderboardNickname || '');

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [profileError, setProfileError] = useState(null);

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(null);
  const [pwError, setPwError] = useState(null);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(null);
    setProfileError(null);

    try {
      await updateUserProfile({ name, phone, ward, leaderboardOptIn, leaderboardNickname });
      setProfileSuccess('Profile details updated successfully!');
      setTimeout(() => setProfileSuccess(null), 4000);
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile details.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwSaving(true);
    setPwSuccess(null);
    setPwError(null);

    try {
      await changeUserPassword(currentPassword, newPassword);
      setPwSuccess('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPwSuccess(null), 4000);
    } catch (err) {
      setPwError(err.message || 'Incorrect current password or server error.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Security Settings"
        subtitle="Manage your citizen contact information, residential ward, and account password"
        breadcrumb={[{ label: 'Citizen Dashboard', to: '/dashboard' }, { label: 'Profile & Settings' }]}
      />
      
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-xl shadow-xs">
            {currentUser?.initials || 'U'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                {currentUser?.name || ''}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified {currentUser?.role || 'Citizen'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              {currentUser?.email} • {currentUser?.ward || ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" />
            <span>{rewardPoints} Civic Reward Points</span>
          </div>
        </div>
      </div>

      {/* Two-Column Forms: Profile Info & Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Card 1: Profile Information */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6 sm:p-7 space-y-6">
          <div className="pb-4 border-b border-gray-100 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Personal Information</h2>
              <p className="text-xs text-gray-500">Update your contact information and municipal ward</p>
            </div>
          </div>

          {profileSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="portal-label">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="portal-label">
                Email Address (Registered)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="email"
                  value={currentUser?.email || ''}
                  disabled
                  className="portal-input pl-10 text-sm bg-portal-surfaceMuted text-portal-textMuted cursor-not-allowed"
                />
              </div>
              <p className="portal-helper">Email is locked to your citizen verification credentials.</p>
            </div>

            <div>
              <label className="portal-label">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="portal-label">
                Residential Ward
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                {orgWards.length > 0 ? (
                  <select
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    className="portal-select pl-10 text-sm"
                  >
                    <option value="">Select {portalContent?.orgSettings?.areaLabel || 'Ward'}</option>
                    {orgWards.map(w => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    placeholder={`Enter ${portalContent?.orgSettings?.areaLabel || 'Ward'}`}
                    className="portal-input pl-10 text-sm"
                  />
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-portal-border space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <label htmlFor="leaderboardOptIn" className="portal-label mb-0.5 cursor-pointer">
                    Show me on Public Recognition Leaderboard
                  </label>
                  <p className="portal-helper">
                    Default is off. Only your public nickname, ward, level, and civic recognition points are shown — never your real name or email.
                  </p>
                </div>
                <input
                  id="leaderboardOptIn"
                  type="checkbox"
                  checked={leaderboardOptIn}
                  onChange={(e) => setLeaderboardOptIn(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-portal-border text-navy-900 focus:ring-navy-900 cursor-pointer"
                />
              </div>

              {leaderboardOptIn && (
                <div>
                  <label htmlFor="leaderboardNickname" className="portal-label">
                    Public Leaderboard Nickname
                  </label>
                  <input
                    id="leaderboardNickname"
                    type="text"
                    value={leaderboardNickname}
                    onChange={(e) => setLeaderboardNickname(e.target.value)}
                    placeholder="e.g. CivicWatcher_W12"
                    maxLength={40}
                    className="portal-input text-sm"
                  />
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={profileSaving}
                className="btn-primary min-h-[44px]"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{profileSaving ? 'Saving...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Card 2: Security & Change Password */}
        <div className="portal-card p-6 space-y-5">
          <div className="pb-4 border-b border-portal-border flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center font-bold">
              <KeyRound className="w-5 h-5 text-portal-saffron" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-800">Security &amp; Password</h2>
              <p className="text-xs text-portal-textMuted">Update your password to keep your account secure</p>
            </div>
          </div>

          {pwSuccess && (
            <div className="p-3 bg-status-resolvedBg border border-status-resolvedBorder/60 rounded-portal text-xs text-status-resolvedText flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{pwSuccess}</span>
            </div>
          )}

          {pwError && (
            <div className="p-3 bg-status-breachedBg border border-status-breachedBorder/60 rounded-portal text-xs text-status-breachedText flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{pwError}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="portal-label">
                Current Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="portal-label">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="portal-label">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-portal-textMuted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="portal-input pl-10 text-sm"
                  required
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={pwSaving || !currentPassword || !newPassword}
                className="btn-primary min-h-[44px]"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{pwSaving ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
};

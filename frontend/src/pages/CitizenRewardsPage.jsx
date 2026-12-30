import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Download,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trophy,
  Users,
  FileCheck2,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { emitToast } from '../context/ToastContext';
import { Mascot } from '../components/common/Mascot';

function AnimatedCounter({ value = 0, duration = 700 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    if (target <= 0) {
      setDisplay(0);
      return;
    }
    let start = null;
    let rafId = null;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      setDisplay(Math.round(target * progress));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration]);

  return <span>{display.toLocaleString()}</span>;
}

const LEVEL_STYLES = {
  Bronze: {
    pill: 'bg-amber-100 text-amber-900 border-amber-300',
    bar: 'bg-amber-600',
  },
  Silver: {
    pill: 'bg-slate-100 text-slate-800 border-slate-300',
    bar: 'bg-slate-600',
  },
  Gold: {
    pill: 'bg-yellow-100 text-yellow-900 border-yellow-400',
    bar: 'bg-yellow-600',
  },
};

export const CitizenRewardsPage = () => {
  const { rewardsSummary, refreshRewards } = useCivic();
  const { currentUser, updateUserProfile } = useAuth();

  const [summary, setSummary] = useState(rewardsSummary);
  const [loading, setLoading] = useState(!rewardsSummary);
  const [error, setError] = useState(null);

  const [leaderboard, setLeaderboard] = useState([]);
  const [lbWard, setLbWard] = useState('');
  const [lbLoading, setLbLoading] = useState(false);

  const [equippingId, setEquippingId] = useState(null);
  const [downloadingCert, setDownloadingCert] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await refreshRewards();
      if (data) setSummary(data);
    } catch (e) {
      setError(e.message || 'Unable to load civic recognition details.');
    } finally {
      setLoading(false);
    }
  }, [refreshRewards]);

  const loadLeaderboard = useCallback(async (wardFilter = '') => {
    setLbLoading(true);
    try {
      const qs = wardFilter ? `?ward=${encodeURIComponent(wardFilter)}` : '';
      const res = await apiClient.get(`/public/leaderboard${qs}`);
      setLeaderboard(Array.isArray(res?.entries) ? res.entries : []);
    } catch {
      setLeaderboard([]);
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadLeaderboard(lbWard);
  }, [lbWard, loadLeaderboard]);

  const handleEquipCosmetic = async (cosmeticId) => {
    setEquippingId(cosmeticId);
    try {
      const res = await apiClient.post(`/rewards/cosmetics/${cosmeticId}/equip`, {});
      emitToast({ type: 'success', message: 'Cosmetic updated on your profile!' });
      await loadAll();
      if (res?.activeCosmeticId !== undefined && currentUser) {
        // Refresh local profile state if needed
        updateUserProfile && await apiClient.get('/auth/me').catch(() => null);
      }
    } catch (e) {
      emitToast({ type: 'error', message: e.message || 'Could not equip cosmetic.' });
    } finally {
      setEquippingId(null);
    }
  };

  const handleDownloadCertificate = async () => {
    setDownloadingCert(true);
    try {
      const token = localStorage.getItem('fixmycity_token');
      const baseUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
      const resp = await fetch(`${baseUrl}/rewards/certificate`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to download certificate.');
      }
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `FixMyCity_Civic_Certificate.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      emitToast({ type: 'success', message: 'Civic Contributor Certificate downloaded.' });
    } catch (e) {
      emitToast({ type: 'error', message: e.message || 'Certificate download failed.' });
    } finally {
      setDownloadingCert(false);
    }
  };

  const balance = summary?.balance ?? 0;
  const level = summary?.level || 'Bronze';
  const nextLevel = summary?.nextLevel;
  const nextLevelMin = summary?.nextLevelMinPoints;
  const progressPercent = summary?.progressPercent ?? 0;
  const streak = summary?.streak ?? 0;
  const impact = summary?.impact || { totalReports: 0, resolvedCount: 0, upvotesReceived: 0 };
  const badges = Array.isArray(summary?.badges) ? summary.badges : [];
  const cosmetics = Array.isArray(summary?.cosmetics) ? summary.cosmetics : [];
  const ledger = Array.isArray(summary?.ledger) ? summary.ledger : [];
  const levelStyle = LEVEL_STYLES[level] || LEVEL_STYLES.Bronze;

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Page Title Bar */}
      <div className="portal-card p-5 border-l-4 border-l-portal-saffron">
        <nav className="flex items-center gap-1.5 text-xs text-portal-textMuted mb-2" aria-label="Breadcrumb">
          <Link to="/dashboard" className="hover:text-navy-900 font-medium">Citizen Portal</Link>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-navy-900 font-semibold">Civic Recognition &amp; Badges</span>
        </nav>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Civic Recognition &amp; Impact</h1>
            <p className="text-sm text-portal-textMuted mt-1">
              Non-monetary recognition for verified civic reporting, community support, and issue resolution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="btn-secondary min-h-[40px] text-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCertificate}
              disabled={downloadingCert}
              className="btn-primary min-h-[40px] text-sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloadingCert ? 'Generating PDF...' : 'Download Certificate'}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="portal-card p-4 border-red-300 bg-red-50 text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Top Overview Row: Level Progress + Streak + Impact Numbers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Level & Progress Card */}
        <div className="lg:col-span-7 portal-card p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-portal-surfaceMuted border border-portal-border flex items-center justify-center shrink-0">
                <Mascot mood="happy" className="w-12 h-12" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded border ${levelStyle.pill}`}>
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    {level} Contributor
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded border border-orange-200 bg-orange-50 text-orange-800">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    {streak} {streak === 1 ? 'Day' : 'Days'} Streak
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-navy-900">
                    <AnimatedCounter value={balance} />
                  </span>
                  <span className="text-sm font-medium text-portal-textMuted">Recognition Points</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-xs font-semibold text-navy-900 mb-1.5">
              <span>Level Progress ({level})</span>
              <span>
                {nextLevel
                  ? `${balance} / ${nextLevelMin} pts to ${nextLevel}`
                  : 'Highest Recognition Tier Reached'}
              </span>
            </div>
            <div className="w-full h-3 bg-portal-surfaceMuted rounded-full overflow-hidden border border-portal-border">
              <div
                className={`h-full transition-all duration-500 ${levelStyle.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
              />
            </div>
            <p className="text-xs text-portal-textMuted mt-2">
              Points recognize civic participation only — they carry no cash value and never alter complaint SLA or escalation priority.
            </p>
          </div>
        </div>

        {/* Impact Numbers (Count-up) */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
          <div className="portal-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy-900/10 text-navy-900 flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-portal-textMuted">Verified Reports</p>
                <p className="text-xl font-bold text-navy-900">
                  <AnimatedCounter value={impact.totalReports} />
                </p>
              </div>
            </div>
          </div>

          <div className="portal-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-portal-textMuted">Issues Resolved</p>
                <p className="text-xl font-bold text-navy-900">
                  <AnimatedCounter value={impact.resolvedCount} />
                </p>
              </div>
            </div>
          </div>

          <div className="portal-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                <ThumbsUp className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-portal-textMuted">Community Upvotes</p>
                <p className="text-xl font-bold text-navy-900">
                  <AnimatedCounter value={impact.upvotesReceived} />
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="portal-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-portal-saffron" aria-hidden="true" />
              Civic Badges
            </h2>
            <p className="text-xs text-portal-textMuted mt-0.5">
              Automatically unlocked as your reports are verified and resolved.
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded bg-portal-surfaceMuted border border-portal-border text-navy-900">
            {badges.filter((b) => b.earned).length} / {badges.length} Earned
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-lg border p-4 transition-colors ${
                badge.earned
                  ? 'bg-emerald-50/60 border-emerald-300'
                  : 'bg-portal-surfaceMuted/60 border-portal-border opacity-75'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    badge.earned ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {badge.earned ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    badge.earned ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {badge.earned ? 'Earned' : 'Locked'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-navy-900">{badge.title}</h3>
              <p className="text-xs text-portal-textMuted mt-1 leading-relaxed">{badge.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Cosmetics & Opt-in Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Mascot Accessories & Profile Frames */}
        <div className="lg:col-span-6 portal-card p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-portal-saffron" aria-hidden="true" />
              Mascot &amp; Profile Cosmetics
            </h2>
            <p className="text-xs text-portal-textMuted mt-0.5">
              Unlock purely visual profile frames and Chintu accessories as your points grow. No real-world value.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cosmetics.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg border p-4 flex flex-col justify-between ${
                  item.equipped
                    ? 'border-navy-900 bg-navy-900/5'
                    : 'border-portal-border bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-portal-textMuted">
                      {item.kind === 'mascot_accessory' ? 'Mascot Accessory' : 'Profile Frame'}
                    </span>
                    <span className="text-xs font-bold text-navy-900">{item.minPoints} pts</span>
                  </div>
                  <h3 className="text-sm font-bold text-navy-900">{item.title}</h3>
                  <p className="text-xs text-portal-textMuted mt-1">{item.description}</p>
                </div>

                <div className="mt-3 pt-3 border-t border-portal-border flex items-center justify-between">
                  {item.equipped ? (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Equipped
                    </span>
                  ) : item.unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleEquipCosmetic(item.id)}
                      disabled={equippingId === item.id}
                      className="btn-secondary py-1.5 px-3 text-xs min-h-[34px]"
                    >
                      {equippingId === item.id ? 'Equipping...' : 'Equip'}
                    </button>
                  ) : (
                    <span className="text-xs text-portal-textMuted flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Unlocks at {item.minPoints} pts
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Public Opt-in Leaderboard */}
        <div className="lg:col-span-6 portal-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-portal-saffron" aria-hidden="true" />
                Ward Recognition Leaderboard
              </h2>
              <p className="text-xs text-portal-textMuted mt-0.5">
                Opt-in citizens only (nicknames). Enable in{' '}
                <Link to="/profile" className="text-navy-900 font-semibold underline">
                  Profile &amp; Settings
                </Link>.
              </p>
            </div>
            <select
              aria-label="Filter leaderboard by ward"
              value={lbWard}
              onChange={(e) => setLbWard(e.target.value)}
              className="portal-select text-xs py-1.5 px-2.5 w-full sm:w-36"
            >
              <option value="">All Wards</option>
              {Array.from({ length: 14 }, (_, i) => `Ward ${i + 1}`).map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          {lbLoading ? (
            <div className="py-8 text-center text-sm text-portal-textMuted">Loading leaderboard...</div>
          ) : leaderboard.length === 0 ? (
            <div className="py-6 text-center bg-portal-surfaceMuted/60 rounded-lg border border-portal-border p-4">
              <Mascot mood="confused" className="w-12 h-12 mx-auto mb-2" />
              <p className="text-sm font-semibold text-navy-900">No opted-in contributors in this ward yet</p>
              <p className="text-xs text-portal-textMuted mt-1">
                Opt in from Profile &amp; Settings to appear with your chosen nickname.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-portal-border text-xs uppercase text-portal-textMuted">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Nickname</th>
                    <th className="py-2 pr-3">Ward</th>
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => (
                    <tr key={`${entry.nickname}-${idx}`} className="border-b border-portal-border/60 last:border-b-0">
                      <td className="py-2.5 pr-2 font-bold text-navy-900">{idx + 1}</td>
                      <td className="py-2.5 pr-3 font-semibold text-navy-900">{entry.nickname}</td>
                      <td className="py-2.5 pr-3 text-portal-textMuted text-xs">{entry.ward || '—'}</td>
                      <td className="py-2.5 pr-3">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-portal-surfaceMuted border border-portal-border">
                          {entry.level}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-bold text-navy-900">{entry.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Points Ledger History */}
      <div className="portal-card p-6">
        <h2 className="text-lg font-bold text-navy-900 mb-3">Recent Recognition Points Ledger</h2>
        {ledger.length === 0 ? (
          <p className="text-sm text-portal-textMuted">
            No points recorded yet. Submit a verified civic issue to start earning recognition points.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-portal-border text-xs uppercase text-portal-textMuted">
                  <th className="py-2 pr-3">Activity</th>
                  <th className="py-2 pr-3">Complaint</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row) => (
                  <tr key={row.id} className="border-b border-portal-border/60 last:border-b-0">
                    <td className="py-2.5 pr-3 font-medium text-navy-900">{row.reason}</td>
                    <td className="py-2.5 pr-3 text-xs text-portal-textMuted">{row.complaintId || '—'}</td>
                    <td className="py-2.5 pr-3 text-xs text-portal-textMuted">
                      {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td
                      className={`py-2.5 text-right font-bold ${
                        row.points >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.points >= 0 ? `+${row.points}` : row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default CitizenRewardsPage;

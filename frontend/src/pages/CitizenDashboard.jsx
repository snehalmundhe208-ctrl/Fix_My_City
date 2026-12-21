import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Droplets,
  FileText,
  Gift,
  Lightbulb,
  RefreshCw,
  Trash2,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { CompensationOffersCard } from '../components/citizen/CompensationOffersCard';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

const getCategoryFallbackImage = (category = '') => {
  const lower = category.toLowerCase();
  if (lower.includes('road') || lower.includes('pothole')) return '/images/sample-pothole.jpg';
  if (lower.includes('garbage') || lower.includes('sanitation') || lower.includes('waste')) return '/images/sample-sanitation.jpg';
  if (lower.includes('drain')) return '/images/drainage.svg';
  if (lower.includes('water')) return '/images/sample-water.jpg';
  if (lower.includes('light')) return '/images/sample-streetlight.jpg';
  return '/images/sample-pothole.jpg';
};

const getStatusBadgeClasses = (status = '') => {
  const s = status.toLowerCase();
  if (s === 'resolved' || s === 'closed') return 'bg-[#DCFCE7] text-[#14532D]';
  if (s === 'in progress') return 'bg-[#FEF3C7] text-[#78350F]';
  return 'bg-[#FFEDE7] text-[#7F2B00]';
};

export const CitizenDashboard = () => {
  const navigate = useNavigate();
  const { complaints, rewardPoints, refreshComplaints, loading, error } = useCivic();
  const { currentUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [statusTab, setStatusTab] = useState('All');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshComplaints();
    } finally {
      setRefreshing(false);
    }
  };

  const citizenComplaints = useMemo(
    () =>
      complaints.filter((c) =>
        Boolean(
          c.citizenEmail &&
            currentUser?.email &&
            c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase()
        )
      ),
    [complaints, currentUser]
  );

  const activeCount = citizenComplaints.filter(
    (c) => c.status !== 'Resolved' && c.status !== 'Closed'
  ).length;
  const resolvedCount = citizenComplaints.filter(
    (c) => c.status === 'Resolved' || c.status === 'Closed'
  ).length;

  const filteredRows = useMemo(() => {
    if (statusTab === 'All') return citizenComplaints;
    if (statusTab === 'Pending') {
      return citizenComplaints.filter(
        (c) => c.status !== 'In Progress' && c.status !== 'Resolved' && c.status !== 'Closed'
      );
    }
    return citizenComplaints.filter(
      (c) => (c.status || '').toLowerCase() === statusTab.toLowerCase()
    );
  }, [citizenComplaints, statusTab]);

  const championTarget = 500;
  const championPct = Math.min(100, Math.round((rewardPoints / championTarget) * 100));
  const pointsRemaining = Math.max(0, championTarget - rewardPoints);

  return (
    <div className="flex flex-col gap-8">
      {/* Government Citizen Hero Banner with Secretariat Backdrop */}
      <section
        aria-label="Civic Portal Banner"
        className="relative overflow-hidden rounded-[24px] bg-[#001428] text-white shadow-md border border-[#D8CCB9]"
      >
        <img
          src="/images/hero-building.jpg"
          alt="Municipal Secretariat Building"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#001428]/95 via-[#001428]/85 to-[#290800]/75"
        />

        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-xl">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#FAF6F0] text-[#001428] px-3.5 py-1">
              <span className="w-2 h-2 rounded-full bg-[#EA580C]" />
              <span className="text-[12px] font-semibold">E-Governance Civic Desk · Active</span>
            </div>
            <h2 className="text-[24px] md:text-[28px] font-semibold leading-[34px] text-white">
              Direct Citizen Grievance &amp; Ward Impact
            </h2>
            <p className="text-[14px] md:text-[15px] leading-[22px] text-[#F3ECE2]">
              Every complaint is geo-tagged, assigned to a field officer, and tracked under the Municipal Citizen Charter SLA.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4">
            <div className="rounded-[16px] bg-[#001428]/85 border border-[#D8CCB9]/30 px-5 py-3 flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-[#E9DFD1]">
                {currentUser?.ward || 'Your Ward'} SLA
              </span>
              <span className="text-[20px] font-bold text-white tabular-nums">
                {activeCount} Active
              </span>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="rounded-[16px] bg-[#001428]/85 hover:bg-[#0F2942] border border-[#D8CCB9]/30 px-5 py-3 flex flex-col items-start gap-0.5 transition-colors"
            >
              <span className="text-[11px] font-semibold text-[#E9DFD1] flex items-center gap-1">
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Live Sync</span>
              </span>
              <span className="text-[16px] font-bold text-white">
                {refreshing ? 'Refreshing...' : 'Refresh Status'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-[16px] border border-red-300 bg-red-50 p-4 flex items-center justify-between gap-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>Failed to load complaints: {error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3.5 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Refined Nude-Tone Citizen KPI Cards */}
      <section aria-label="Your civic summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {citizenComplaints.length}
            </span>
            <span className="text-[13px] text-[#4A3F35]">My Total Reports</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {resolvedCount}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Issues Resolved</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {activeCount}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Active Tracking</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {rewardPoints}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Reward Points</span>
          </div>
        </article>
      </section>

      {/* Compensation Offers Card (SLA Delay Offers) */}
      <CompensationOffersCard onOfferUpdated={refreshComplaints} />

      {/* Main 12-Col Content Split: My Complaints + Rewards & Quick Civic Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* My Reported Complaints (8 cols) */}
        <section className="lg:col-span-8 rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-[18px] font-bold text-[#001428]">My Reported Complaints</h2>
            <div
              role="tablist"
              aria-label="Filter my complaints"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#F3ECE2] border border-[#D8CCB9]"
            >
              {['All', 'Pending', 'In Progress', 'Resolved'].map((tab) => {
                const isActive = statusTab === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setStatusTab(tab)}
                    className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                      isActive ? 'bg-[#001428] text-white' : 'text-[#4A3F35] hover:text-[#001428]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col divide-y divide-[#D8CCB9]/70">
            {filteredRows.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-3">
                <p className="text-[14px] text-[#4A3F35]">
                  {citizenComplaints.length === 0
                    ? "You haven't reported any civic complaints yet."
                    : `No complaints under "${statusTab}".`}
                </p>
                <Link
                  to="/report"
                  className="inline-flex items-center gap-2 rounded-full bg-[#001428] text-white px-5 py-2 text-[13px] font-semibold"
                >
                  Report an Issue
                </Link>
              </div>
            ) : (
              filteredRows.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <img
                      src={c.imageUrl || getCategoryFallbackImage(c.category)}
                      alt={c.title}
                      onError={(e) => {
                        e.currentTarget.src = getCategoryFallbackImage(c.category);
                      }}
                      className="w-16 h-16 rounded-[14px] object-cover shrink-0 border border-[#D8CCB9]"
                    />
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[12px] font-semibold text-[#001428]">
                          #{c.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                        <span className="rounded-full bg-[#F3ECE2] text-[#4A3F35] px-2.5 py-0.5 text-[11px] font-semibold">
                          {c.reportedAt}
                        </span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#001428] truncate">
                        {c.title}
                      </h3>
                      <p className="text-[13px] text-[#4A3F35] truncate">
                        {c.category} · {c.location || c.ward}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/track?id=${encodeURIComponent(c.id)}`)}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-full bg-[#E9DFD1] text-[#001428] px-4 py-1.5 border border-[#D8CCB9] hover:bg-[#001428] hover:text-white transition-colors shrink-0 text-[12px] font-semibold"
                  >
                    <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{c.status === 'Resolved' ? 'Receipt' : 'Track'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Right Column: Ward Champion + Quick Department Report (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="rounded-[24px] bg-[#E9DFD1] text-[#001428] p-6 shadow-sm flex flex-col gap-5 border border-[#D8CCB9]">
            <div className="flex items-center gap-3.5">
              <img
                src="/images/ward-badge.jpg"
                alt="Ward Champion badge"
                className="w-16 h-16 rounded-[14px] object-cover shrink-0 border border-[#D8CCB9]"
              />
              <div className="flex flex-col">
                <span className="text-[12px] font-semibold text-[#4A3F35]">Civic Recognition</span>
                <h2 className="text-[18px] font-bold text-[#001428]">Ward Champion</h2>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px] font-semibold">
                <span className="text-[#001428]">{rewardPoints} / {championTarget} pts</span>
                <span className="text-[#4A3F35]">{championPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#F3ECE2] overflow-hidden border border-[#D8CCB9]">
                <div
                  className="h-full rounded-full bg-[#001428] transition-all"
                  style={{ width: `${championPct}%` }}
                />
              </div>
              <p className="text-[13px] text-[#4A3F35] pt-1">
                {pointsRemaining > 0
                  ? `${pointsRemaining} more points to unlock Ward Champion perks & vouchers.`
                  : 'Ward Champion milestone unlocked! Redeem your perks now.'}
              </p>
            </div>

            <Link
              to="/rewards"
              className="w-full rounded-full bg-[#FAF6F0] text-[#001428] border border-[#D8CCB9] py-2.5 px-4 hover:bg-[#001428] hover:text-white transition-colors flex items-center justify-center gap-2 text-[14px] font-semibold"
            >
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>Redeem Civic Perks</span>
            </Link>
          </div>

          <div className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-4">
            <h3 className="text-[16px] font-bold text-[#001428]">Quick Department Report</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Roads', cat: 'Roads', icon: Wrench },
                { label: 'Water', cat: 'Water Supply', icon: Droplets },
                { label: 'Lights', cat: 'Streetlights', icon: Lightbulb },
                { label: 'Sanitation', cat: 'Garbage', icon: Trash2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => navigate(`/report?category=${encodeURIComponent(item.cat)}`)}
                    className="rounded-[14px] bg-[#F3ECE2] border border-[#D8CCB9] text-[#001428] p-4 flex flex-col items-start gap-1.5 hover:bg-[#E9DFD1] transition-colors"
                  >
                    <Icon className="w-5 h-5 text-[#4A3F35]" aria-hidden="true" />
                    <span className="text-[13px] font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

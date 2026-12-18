import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar, PlusCircle, AlertCircle, CheckCircle2, Award,
  Clock, ArrowUpRight, ChevronRight, Activity, Filter, RefreshCw
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { ComplaintRow } from '../components/common/ComplaintRow';
import { Mascot } from '../components/common/Mascot';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

export const CitizenDashboard = () => {
  const navigate = useNavigate();
  const { complaints, rewardPoints, recentActivities, refreshComplaints, loading, error } = useCivic();
  const { currentUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshComplaints();
    } finally {
      setRefreshing(false);
    }
  };

  // Filter complaints belonging strictly to the authenticated citizen (citizenEmail is returned by API only to owner/admin)
  const citizenComplaints = complaints.filter(
    c => Boolean(c.citizenEmail && currentUser?.email && c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase())
  );

  const activeCount = citizenComplaints.filter(c => c.status !== 'Resolved').length;
  const resolvedCount = citizenComplaints.filter(c => c.status === 'Resolved').length;

  return (
    <div className="space-y-7 animate-in fade-in duration-200">
      
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Citizen Dashboard
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor your reported civic issues, neighborhood redressal updates, and civic rewards
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-xs transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Report an Issue</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>Failed to load complaints: {error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3 Stat Cards: Active Complaints, Resolved, Reward Points */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatCard
          icon={Clock}
          label="Active Complaints"
          value={activeCount.toString()}
          subtext="Under active field investigation"
          iconBg="bg-amber-50 text-amber-600"
          valueColor="text-amber-600"
        />
        <StatCard
          icon={CheckCircle2}
          label="Resolved on Time"
          value={resolvedCount.toString()}
          subtext="Verified by citizen sign-off"
          iconBg="bg-emerald-50 text-emerald-700"
          valueColor="text-emerald-700"
        />
        <StatCard
          icon={Award}
          label="Reward Points"
          value={rewardPoints.toString()}
          subtext="Redeemable for transit passes"
          iconBg="bg-amber-50 text-amber-500"
          valueColor="text-amber-500"
        />
      </div>

      {/* Recent Activity Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-navy-800 text-white flex items-center justify-center">
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <h2 className="text-base font-bold text-gray-900">Recent Redressal Activity</h2>
          </div>
          <span className="text-xs text-gray-500">Auto-updated</span>
        </div>

        <div className="divide-y divide-gray-100">
          {recentActivities.slice(0, 4).map((act) => (
            <div key={act.id} className="py-3 flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-500 mt-2 shrink-0"></div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">{act.text}</p>
                <p className="text-xs text-gray-500 mt-0.5">{act.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* My Reported Issues */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">My Reported Issues</h2>
            <p className="text-xs text-gray-500">Direct tracking for complaints submitted by your account</p>
          </div>
          <Link
            to="/my-complaints"
            className="text-xs font-bold text-navy-800 hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="divide-y divide-gray-100">
          {citizenComplaints.length === 0 ? (
            <div className="p-12 text-center text-gray-500 text-sm flex flex-col items-center gap-3">
              <Mascot mood="confused" className="w-20 h-20" />
              <p>You haven't reported any civic complaints yet.</p>
            </div>
          ) : (
            citizenComplaints.map((c) => (
              <ComplaintRow key={c.id} complaint={c} />
            ))
          )}
        </div>
      </div>

    </div>
  );
};

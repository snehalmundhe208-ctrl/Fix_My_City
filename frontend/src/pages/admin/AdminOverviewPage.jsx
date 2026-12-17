import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers, CheckCircle2, Clock, AlertTriangle, Users,
  ArrowRight, UserCheck, Award, CheckSquare, BarChart3,
  Phone, ShieldAlert, Sparkles
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusPill } from '../../components/common/StatusPill';
import { AssignOfficerModal } from '../../components/admin/AssignOfficerModal';
import { UpdateStatusModal } from '../../components/admin/UpdateStatusModal';
import { CompensationModal } from '../../components/admin/CompensationModal';
import { useCivic } from '../../context/CivicContext';

export const AdminOverviewPage = () => {
  const { complaints, officers, stats, statsLoading, statsError, refreshComplaints } = useCivic();

  // Modals state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isCompensationOpen, setIsCompensationOpen] = useState(false);

  // Breached or high-risk complaints
  const breachedTickets = complaints.filter(c => c.isBreached || (c.status !== 'Resolved' && c.urgency === 'Critical'));

  // Category counts directly from /api/stats
  const categoryCounts = stats?.byCategory || {};

  const totalCatSum = Object.values(categoryCounts).reduce((a, b) => a + b, 0) || 1;

  const handleOpenAssign = (c) => {
    setSelectedComplaint(c);
    setIsAssignOpen(true);
  };

  const handleOpenStatus = (c) => {
    setSelectedComplaint(c);
    setIsStatusOpen(true);
  };

  const handleOpenCompensation = (c) => {
    setSelectedComplaint(c);
    setIsCompensationOpen(true);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* 1. Header Banner & Quick Action */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-navy-100 text-navy-800">
              MUNICIPAL OVERVIEW
            </span>
            <span className="text-xs text-gray-400">• Real-time DB Synced</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            City Redressal Operations Command
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Live triage desk for municipal grievances, SLA monitoring, and statutory compensation audits.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/queue"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-sm font-bold shadow-xs transition-all"
          >
            <span>Open Triage Queue</span>
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </Link>
        </div>
      </div>

      {/* 2. Dynamic 4 Stat Cards */}
      {statsError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-red-800">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <span>Failed to load live dashboard metrics: {statsError}</span>
          </div>
          <button
            type="button"
            onClick={refreshComplaints}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      ) : statsLoading && !stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-gray-200 p-6 animate-pulse space-y-3">
              <div className="h-4 w-24 bg-gray-200 rounded" />
              <div className="h-8 w-16 bg-gray-200 rounded" />
              <div className="h-3 w-32 bg-gray-100 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard
            icon={Layers}
            label="Total Grievances"
            value={(stats?.total ?? 0).toLocaleString()}
            subtext="Central citywide registry"
            iconBg="bg-blue-50 text-navy-800"
          />
          <StatCard
            icon={CheckCircle2}
            label="Resolved on Time"
            value={(stats?.resolved ?? 0).toLocaleString()}
            subtext="Verified with audit photo"
            iconBg="bg-emerald-50 text-emerald-700"
            valueColor="text-emerald-700"
          />
          <StatCard
            icon={Clock}
            label="Active / In Progress"
            value={(stats?.inProgress ?? 0).toLocaleString()}
            subtext="Field teams deployed"
            iconBg="bg-amber-50 text-amber-700"
            valueColor="text-amber-600"
          />
          <StatCard
            icon={AlertTriangle}
            label="SLA Breached"
            value={(stats?.slaBreached ?? 0).toLocaleString()}
            subtext="Eligible for statutory compensation"
            iconBg="bg-red-50 text-red-700"
            valueColor="text-red-600"
          />
        </div>
      )}

      {/* 3. Middle Grid: Category Breakdown Chart + SLA Breached Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Complaints by Category Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-xs p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-navy-50 text-navy-800 flex items-center justify-center font-bold">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-gray-900">
                Complaints by Category
              </h3>
            </div>
            <span className="text-xs text-gray-500 font-medium">
              {stats?.total ?? 0} Total
            </span>
          </div>

          <div className="space-y-4 pt-1">
            {Object.keys(categoryCounts).length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">
                {statsLoading ? 'Loading category breakdown...' : 'No category statistics available.'}
              </p>
            ) : Object.entries(categoryCounts).map(([cat, count]) => {
              const pct = Math.round((count / totalCatSum) * 100);
              const colorClass =
                cat === 'Garbage' ? 'bg-emerald-500' :
                cat === 'Roads' ? 'bg-amber-500' :
                cat === 'Drainage' ? 'bg-blue-600' :
                cat === 'Streetlights' ? 'bg-purple-500' : 'bg-cyan-500';

              return (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-gray-700">{cat}</span>
                    <span className="font-bold text-gray-900">
                      {count} <span className="text-gray-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-2.5 rounded-full transition-all duration-500 ${colorClass}`}
                      style={{ width: `${Math.max(pct, count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>SLA Guarantee: 12h to 48h</span>
            <span className="text-emerald-700 font-medium font-mono">100% Redressal Mandate</span>
          </div>
        </div>

        {/* Right: SLA-Breached & Escalated List (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-xs p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  SLA Breached & High Urgency Tickets
                </h3>
                <p className="text-xs text-gray-500">Tickets requiring statutory compensation or instant officer dispatch</p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-700">
              {breachedTickets.length} Priority
            </span>
          </div>

          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1 divide-y divide-gray-100">
            {breachedTickets.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                No tickets currently breached. All SLA deadlines are healthy.
              </div>
            ) : (
              breachedTickets.map((c) => (
                <div key={c.id} className="pt-3 first:pt-0 pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2 py-0.5 rounded">
                        #{c.id}
                      </span>
                      <span className="text-xs font-semibold text-gray-600">{c.category}</span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs font-medium text-gray-600">{c.ward}</span>
                      <span className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                        {c.isBreached ? 'SLA Breached' : 'High Urgency'}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-gray-900 mt-1 line-clamp-1">
                      {c.title}
                    </h4>

                    <p className="text-xs text-gray-500 mt-0.5">
                      Target: <strong className="text-red-700">{c.slaDeadline || '24h statutory'}</strong> • Officer: {c.assignedOfficer ? c.assignedOfficer.name : 'Unassigned'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenAssign(c)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-navy-50 text-navy-900 hover:bg-navy-100 border border-navy-200 transition-colors"
                    >
                      Assign
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenCompensation(c)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        c.compensationCredited
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                      }`}
                    >
                      {c.compensationCredited ? 'Compensated' : 'Compensate'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* 4. Officer Workload Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-navy-50 text-navy-800 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Ward Field Engineers Workload & Capacity
              </h3>
              <p className="text-xs text-gray-500">Live operational dispatch and assigned active caseloads</p>
            </div>
          </div>
          <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full font-bold">
            {(stats.officerWorkload || officers).length} Assigned Engineers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-gray-50 text-xs text-gray-700 uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-4 rounded-l-lg">Engineer Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Jurisdiction Ward</th>
                <th className="py-3 px-4">Contact Phone</th>
                <th className="py-3 px-4">Active Cases</th>
                <th className="py-3 px-4 rounded-r-lg text-right">Workload Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {(stats.officerWorkload || officers).map((off) => {
                const cases = off.activeCases || 0;
                const statusBadge =
                  cases >= 4
                    ? { text: 'High Workload', bg: 'bg-amber-50 text-amber-800 border-amber-200' }
                    : cases > 0
                    ? { text: 'Active Dispatch', bg: 'bg-blue-50 text-blue-800 border-blue-200' }
                    : { text: 'Available', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' };

                return (
                  <tr key={off.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-gray-900 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-navy-800 text-white flex items-center justify-center text-xs font-bold">
                        {off.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </div>
                      <span>{off.name}</span>
                    </td>
                    <td className="py-3.5 px-4">{off.department}</td>
                    <td className="py-3.5 px-4">{off.ward}</td>
                    <td className="py-3.5 px-4 text-xs font-mono">{off.phone}</td>
                    <td className="py-3.5 px-4 font-bold text-navy-900">{cases} Tickets</td>
                    <td className="py-3.5 px-4 text-right">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border ${statusBadge.bg}`}>
                        {statusBadge.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Modals */}
      <AssignOfficerModal
        isOpen={isAssignOpen}
        onClose={() => setIsAssignOpen(false)}
        complaint={selectedComplaint}
      />
      <UpdateStatusModal
        isOpen={isStatusOpen}
        onClose={() => setIsStatusOpen(false)}
        complaint={selectedComplaint}
      />
      <CompensationModal
        isOpen={isCompensationOpen}
        onClose={() => setIsCompensationOpen(false)}
        complaint={selectedComplaint}
      />

    </div>
  );
};

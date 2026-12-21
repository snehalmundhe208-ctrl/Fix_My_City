import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Layers, CheckCircle2, Clock, AlertTriangle, Users,
  ArrowRight, UserCheck, Award, CheckSquare, BarChart3,
  Phone, ShieldAlert, Sparkles, MessageSquare
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusPill } from '../../components/common/StatusPill';
import { AssignOfficerModal } from '../../components/admin/AssignOfficerModal';
import { UpdateStatusModal } from '../../components/admin/UpdateStatusModal';
import { CompensationModal } from '../../components/admin/CompensationModal';
import { CivicIssueMap } from '../../components/admin/CivicIssueMap';
import { PageHeader } from '../../components/common/PageHeader';
import { useCivic } from '../../context/CivicContext';
import { formatUtcToKolkata } from '../../utils/dateTime';

export const AdminOverviewPage = () => {
  const { complaints, officers, adminFeedbacks, stats, statsLoading, statsError, refreshComplaints } = useCivic();

  const feedbackRows = adminFeedbacks && adminFeedbacks.length > 0
    ? adminFeedbacks
    : complaints
        .filter((c) => c.feedback)
        .map((c) => ({
          ...c.feedback,
          complaintTitle: c.title,
          category: c.category,
          ward: c.ward,
        }));

  // Modals state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isCompensationOpen, setIsCompensationOpen] = useState(false);

  // Breached or high-risk complaints
  const breachedTickets = complaints.filter(c => c.isBreached || (c.status !== 'Resolved' && c.status !== 'Closed' && c.urgency === 'Critical'));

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
    <div className="space-y-6">
      <PageHeader
        title="City Redressal Operations Command"
        subtitle="Live triage desk for municipal grievances, SLA monitoring, and statutory compensation audits"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Overview' }]}
        rightContent={
          <Link
            to="/admin/queue"
            className="btn-primary min-h-[44px]"
          >
            <span>Open Triage Queue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        }
      />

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
            iconBg="bg-navy-50 text-navy-800 border border-navy-200"
            valueColor="text-navy-800"
          />
          <StatCard
            icon={CheckCircle2}
            label="Resolved on Time"
            value={(stats?.resolved ?? 0).toLocaleString()}
            subtext="Verified resolution"
            iconBg="bg-status-resolvedBg text-status-resolvedText border border-status-resolvedBorder/60"
            valueColor="text-status-resolvedText"
          />
          <StatCard
            icon={Clock}
            label="Active / In Progress"
            value={(stats?.inProgress ?? 0).toLocaleString()}
            subtext="Field teams deployed"
            iconBg="bg-status-progressBg text-status-progressText border border-status-progressBorder/60"
            valueColor="text-status-progressText"
          />
          <StatCard
            icon={AlertTriangle}
            label="SLA Breached"
            value={(stats?.slaBreached ?? 0).toLocaleString()}
            subtext="Eligible for statutory compensation"
            iconBg="bg-status-breachedBg text-status-breachedText border border-status-breachedBorder/60"
            valueColor="text-status-breachedText"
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
              const colorClass = 'bg-navy-800';

              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-portal-textSecondary">{cat}</span>
                    <span className="font-bold text-portal-text">
                      {count} <span className="text-portal-textMuted font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-portal-surfaceMuted h-2 rounded-[2px] overflow-hidden border border-portal-border">
                    <div
                      className={`h-2 ${colorClass}`}
                      style={{ width: `${Math.max(pct, count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-portal-border flex items-center justify-between text-xs text-portal-textMuted">
            <span>SLA Guarantee: 12h to 48h</span>
            <span className="text-navy-800 font-semibold font-mono">100% Redressal Mandate</span>
          </div>
        </div>

        {/* Right: SLA-Breached & Escalated List (7 cols) */}
        <div className="lg:col-span-7 portal-card p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-portal-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-portal bg-status-breachedBg border border-status-breachedBorder/50 text-status-breachedText flex items-center justify-center font-bold">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy-800">
                  SLA Breached &amp; High Urgency Tickets
                </h3>
                <p className="text-xs text-portal-textMuted">Tickets requiring statutory compensation or instant officer dispatch</p>
              </div>
            </div>
            <span className="status-breached">
              {breachedTickets.length} Priority
            </span>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 divide-y divide-portal-border">
            {breachedTickets.length === 0 ? (
              <div className="text-center py-8 text-portal-textMuted text-sm">
                No tickets currently breached. All SLA deadlines are healthy.
              </div>
            ) : (
              breachedTickets.map((c) => (
                <div key={c.id} className="pt-3 first:pt-0 pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                        #{c.id}
                      </span>
                      <span className="text-xs font-semibold text-portal-textSecondary">{c.category}</span>
                      <span className="text-xs text-portal-textMuted">•</span>
                      <span className="text-xs font-medium text-portal-textMuted">{c.ward}</span>
                      <span className="status-breached">
                        {c.isBreached ? 'Breached' : 'High Urgency'}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-portal-text mt-1 line-clamp-1">
                      {c.title}
                    </h4>

                    <p className="text-xs text-portal-textMuted mt-0.5">
                      Target: <strong className="text-status-breachedText">{c.slaDeadline ? formatUtcToKolkata(c.slaDeadline) : '24h statutory'}</strong> • Officer: {c.assignedOfficer ? c.assignedOfficer.name : 'Unassigned'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenAssign(c)}
                      className="px-2.5 py-1.5 rounded-[2px] text-xs font-bold bg-navy-50 text-navy-800 hover:bg-navy-100 border border-navy-200 transition-colors"
                    >
                      Assign
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(c.compensationCredited && !['Expired', 'Failed'].includes(c.compensationCredited.status))}
                      onClick={() => handleOpenCompensation(c)}
                      className={`px-2.5 py-1.5 rounded-[2px] text-xs font-bold border transition-colors ${
                        c.compensationCredited && !['Expired', 'Failed'].includes(c.compensationCredited.status)
                          ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder/50 opacity-80 cursor-not-allowed'
                          : 'bg-status-pendingBg text-status-pendingText hover:opacity-90 border-status-pendingBorder/60'
                      }`}
                    >
                      {c.compensationCredited ? c.compensationCredited.status || 'Offered' : 'Compensate'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* 4. Live Civic Issue Map */}
      <CivicIssueMap />

      {/* 5. Officer Workload Table */}
      <div className="portal-card p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-portal-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-800">
                Ward Field Engineers Workload &amp; Capacity
              </h3>
              <p className="text-xs text-portal-textMuted">Live operational dispatch and assigned active caseloads</p>
            </div>
          </div>
          <span className="text-xs bg-navy-50 text-navy-800 border border-navy-200 px-2.5 py-1 rounded-[2px] font-bold">
            {(stats.officerWorkload || officers).length} Assigned Engineers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-portal-textSecondary border-collapse">
            <thead className="bg-portal-surfaceMuted text-xs text-navy-800 uppercase tracking-wider font-bold border-b border-portal-border">
              <tr>
                <th className="py-2.5 px-3.5">Engineer Name</th>
                <th className="py-2.5 px-3.5">Department</th>
                <th className="py-2.5 px-3.5">Jurisdiction Ward</th>
                <th className="py-2.5 px-3.5">Contact Phone</th>
                <th className="py-2.5 px-3.5">Active Cases</th>
                <th className="py-2.5 px-3.5 text-right">Workload Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-portal-border font-medium">
              {(stats.officerWorkload || officers).map((off) => {
                const cases = off.activeCases || 0;
                const statusBadge =
                  cases >= 4
                    ? { text: 'High Workload', cls: 'status-pending' }
                    : cases > 0
                    ? { text: 'Active Dispatch', cls: 'status-in-progress' }
                    : { text: 'Available', cls: 'status-resolved' };

                return (
                  <tr key={off.id} className="hover:bg-portal-surfaceMuted/40 transition-colors">
                    <td className="py-3 px-3.5 font-bold text-portal-text flex items-center gap-2">
                      <div className="w-7 h-7 rounded-[2px] bg-navy-800 text-white flex items-center justify-center text-xs font-bold shrink-0">
                        {off.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </div>
                      <span>{off.name}</span>
                    </td>
                    <td className="py-3 px-3.5">{off.department}</td>
                    <td className="py-3 px-3.5">{off.ward}</td>
                    <td className="py-3 px-3.5 text-xs font-mono">{off.phone}</td>
                    <td className="py-3 px-3.5 font-bold text-navy-800">{cases} Tickets</td>
                    <td className="py-3 px-3.5 text-right">
                      <span className={statusBadge.cls}>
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

      {/* 5. Submitted Citizen Feedback */}
      <div className="portal-card p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-portal-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-portal bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-navy-800">
                Citizen Resolution Feedback
              </h3>
              <p className="text-xs text-portal-textMuted">Post-resolution satisfaction ratings and citizen comments</p>
            </div>
          </div>
          <span className="text-xs bg-navy-50 text-navy-800 border border-navy-200 px-2.5 py-1 rounded-[2px] font-bold">
            {feedbackRows.length} Submitted
          </span>
        </div>

        {feedbackRows.length === 0 ? (
          <div className="text-center py-6 text-portal-textMuted text-sm">
            No citizen feedback submitted yet. Feedback becomes available once complaints are resolved.
          </div>
        ) : (
          <div className="divide-y divide-portal-border">
            {feedbackRows.map((fb) => (
              <div key={fb.id || fb.complaintId} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                      #{fb.complaintId}
                    </span>
                    <span className="text-xs font-semibold text-portal-textSecondary">{fb.citizenName}</span>
                    {fb.category && <span className="text-xs text-portal-textMuted">• {fb.category}</span>}
                    {fb.ward && <span className="text-xs text-portal-textMuted">• {fb.ward}</span>}
                  </div>
                  {fb.complaintTitle && (
                    <p className="text-xs font-bold text-portal-text line-clamp-1">{fb.complaintTitle}</p>
                  )}
                  {fb.comment && (
                    <p className="text-xs text-portal-textSecondary italic">“{fb.comment}”</p>
                  )}
                </div>

                <div className="flex flex-col sm:items-end gap-1 shrink-0">
                  <span className={`px-2 py-0.5 rounded-[2px] text-xs font-bold border ${
                    fb.rating >= 4
                      ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder/60'
                      : 'bg-status-pendingBg text-status-pendingText border-status-pendingBorder/60'
                  }`}>
                    {fb.rating >= 4 ? '👍 Satisfied' : '👎 Needs Attention'} ({fb.rating}/5)
                  </span>
                  {fb.createdAt && (
                    <span className="text-[11px] text-portal-textMuted">
                      {formatUtcToKolkata(fb.createdAt)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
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

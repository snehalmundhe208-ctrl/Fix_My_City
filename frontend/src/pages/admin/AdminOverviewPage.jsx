import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  MessageSquare,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import { AssignOfficerModal } from '../../components/admin/AssignOfficerModal';
import { UpdateStatusModal } from '../../components/admin/UpdateStatusModal';
import { CompensationModal } from '../../components/admin/CompensationModal';
import { CivicIssueMap } from '../../components/admin/CivicIssueMap';
import { useCivic } from '../../context/CivicContext';
import { formatUtcToKolkata } from '../../utils/dateTime';

const getStatusBadgeClasses = (status = '') => {
  const s = status.toLowerCase();
  if (s === 'resolved' || s === 'closed') return 'bg-[#DCFCE7] text-[#14532D]';
  if (s === 'in progress') return 'bg-[#FEF3C7] text-[#78350F]';
  return 'bg-[#FFEDE7] text-[#7F2B00]';
};

export const AdminOverviewPage = () => {
  const { complaints, officers, adminFeedbacks, stats, statsLoading, statsError, refreshComplaints } = useCivic();

  const [statusTab, setStatusTab] = useState('All');
  const [wardFilter, setWardFilter] = useState('All');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isCompensationOpen, setIsCompensationOpen] = useState(false);

  const feedbackRows =
    adminFeedbacks && adminFeedbacks.length > 0
      ? adminFeedbacks
      : complaints
          .filter((c) => c.feedback)
          .map((c) => ({
            ...c.feedback,
            complaintTitle: c.title,
            category: c.category,
            ward: c.ward,
          }));

  const categoryCounts = stats?.byCategory || {};
  const totalCatSum = Object.values(categoryCounts).reduce((a, b) => a + b, 0) || 1;

  const availableWards = useMemo(() => {
    const wards = new Set(complaints.map((c) => c.ward).filter(Boolean));
    return ['All', ...Array.from(wards).sort()];
  }, [complaints]);

  const filteredQueue = useMemo(() => {
    let list = complaints;
    if (wardFilter !== 'All') {
      list = list.filter((c) => c.ward === wardFilter);
    }
    if (statusTab === 'Pending') {
      return list
        .filter((c) => c.status !== 'In Progress' && c.status !== 'Resolved' && c.status !== 'Closed')
        .slice(0, 8);
    }
    if (statusTab !== 'All') {
      return list
        .filter((c) => (c.status || '').toLowerCase() === statusTab.toLowerCase())
        .slice(0, 8);
    }
    return list.slice(0, 8);
  }, [complaints, statusTab, wardFilter]);

  const slaCompliance = useMemo(() => {
    const total = stats?.total ?? 0;
    const breached = stats?.slaBreached ?? 0;
    if (!total) return '100%';
    return `${Math.max(0, (((total - breached) / total) * 100)).toFixed(1)}%`;
  }, [stats]);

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
    <div className="flex flex-col gap-8">
      {/* Municipal Command Banner with Secretariat Backdrop */}
      <section
        aria-label="Municipal Command Banner"
        className="relative overflow-hidden rounded-[24px] bg-[#001428] text-white shadow-md border border-[#D8CCB9]"
      >
        <img
          src="/images/hero-building.jpg"
          alt="Municipal Secretariat Headquarters"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#001428]/95 via-[#001428]/85 to-[#290800]/75"
        />

        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-xl">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#FAF6F0] text-[#001428] px-3.5 py-1">
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="text-[12px] font-semibold">Municipal Commissionerate · Live Triage</span>
            </div>
            <h2 className="text-[24px] md:text-[28px] font-semibold leading-[34px] text-white">
              Smart-City Civic Operations Center
            </h2>
            <p className="text-[14px] md:text-[15px] leading-[22px] text-[#F3ECE2]">
              Dispatch field teams directly, verify SLA compliance across departments, and resolve citizen grievances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/admin/queue"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAF6F0] text-[#001428] px-5 py-2.5 text-[14px] font-semibold shadow-sm hover:bg-[#E9DFD1] transition-colors"
            >
              <span>Open Full Queue</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {statsError && (
        <div className="rounded-[16px] border border-red-300 bg-red-50 p-4 flex items-center justify-between gap-4 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>Failed to load live dashboard metrics: {statsError}</span>
          </div>
          <button
            type="button"
            onClick={refreshComplaints}
            className="px-4 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Refined Nude-Tone Municipal KPI Cards */}
      <section aria-label="Municipal KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <Inbox className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {statsLoading && !stats ? '—' : (stats?.total ?? 0).toLocaleString()}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Total Grievances</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {statsLoading && !stats ? '—' : (stats?.inProgress ?? 0).toLocaleString()}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Active / In Progress</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {statsLoading && !stats ? '—' : (stats?.resolved ?? 0).toLocaleString()}
            </span>
            <span className="text-[13px] text-[#4A3F35]">Resolved Grievances</span>
          </div>
        </article>

        <article className="h-full rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <span className="text-[26px] font-bold text-[#001428] tabular-nums leading-tight">
              {slaCompliance}
            </span>
            <span className="text-[13px] text-[#4A3F35]">SLA Compliance</span>
          </div>
        </article>
      </section>

      {/* Incoming Citizen Complaints Table */}
      <section className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-[18px] font-bold text-[#001428]">Incoming Citizen Complaints</h2>
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by Ward"
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              className="rounded-full border border-[#D8CCB9] bg-[#F3ECE2] px-3.5 py-1.5 text-[12px] font-semibold text-[#001428] focus:outline-none focus:ring-2 focus:ring-[#001428]"
            >
              {availableWards.map((w) => (
                <option key={w} value={w}>
                  {w === 'All' ? 'All Municipal Wards' : w}
                </option>
              ))}
            </select>
            <div
              role="tablist"
              aria-label="Filter admin queue"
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D8CCB9] bg-[#F3ECE2] text-[#4A3F35]">
                <th className="py-2.5 px-4 text-[12px] font-semibold whitespace-nowrap w-[105px]">ID</th>
                <th className="py-2.5 px-4 text-[12px] font-semibold">Issue &amp; Location</th>
                <th className="py-2.5 px-4 text-[12px] font-semibold whitespace-nowrap w-[140px]">Department</th>
                <th className="py-2.5 px-4 text-[12px] font-semibold whitespace-nowrap w-[125px]">Status</th>
                <th className="py-2.5 px-4 text-[12px] font-semibold text-right whitespace-nowrap w-[290px]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8CCB9]/70">
              {filteredQueue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[13px] text-[#4A3F35]">
                    No complaints found for "{statusTab}".
                  </td>
                </tr>
              ) : (
                filteredQueue.map((c) => {
                  const hasOffer = Boolean(
                    c.compensationCredited &&
                      !['Expired', 'Failed'].includes(c.compensationCredited.status)
                  );
                  return (
                    <tr key={c.id} className="hover:bg-[#F3ECE2]/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-[12px] font-semibold text-[#001428] whitespace-nowrap">
                        #{c.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="text-[14px] font-semibold text-[#001428] line-clamp-1">
                            {c.title}
                          </span>
                          <span className="text-[12px] text-[#4A3F35]">
                            {c.location || c.ward}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[13px] text-[#4A3F35] whitespace-nowrap">
                        {c.category}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenAssign(c)}
                            className="w-[82px] inline-flex items-center justify-center rounded-full bg-[#3D312A] text-[#FAF6F0] py-1 text-[12px] font-semibold hover:bg-[#4A3F35] transition-colors whitespace-nowrap"
                          >
                            {c.assignedOfficer ? 'Reassign' : 'Assign'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenStatus(c)}
                            className="w-[70px] inline-flex items-center justify-center rounded-full bg-[#E9DFD1] text-[#3D312A] border border-[#D8CCB9] py-1 text-[12px] font-semibold hover:bg-[#3D312A] hover:text-[#FAF6F0] transition-colors whitespace-nowrap"
                          >
                            Status
                          </button>
                          <button
                            type="button"
                            disabled={hasOffer}
                            onClick={() => handleOpenCompensation(c)}
                            className={`w-[96px] inline-flex items-center justify-center rounded-full py-1 text-[12px] font-semibold border transition-colors whitespace-nowrap ${
                              hasOffer
                                ? 'bg-[#E6ECE4] text-[#3A543E] border-[#9BB29E] cursor-not-allowed'
                                : 'bg-[#F2E7D5] text-[#6E5233] border-[#CBB28C] hover:bg-[#E5D5BC]'
                            }`}
                          >
                            {c.compensationCredited ? c.compensationCredited.status || 'Offered' : 'Compensate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Department SLA Performance Grid */}
      <section aria-label="Department SLA performance" className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-[18px] font-bold text-[#001428]">Complaints by Department &amp; SLA</h2>
          <span className="text-[12px] font-semibold text-[#4A3F35]">
            {stats?.total ?? 0} Total Registered
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(categoryCounts).length === 0 ? (
            <p className="col-span-full text-center py-6 text-[13px] text-[#4A3F35]">
              {statsLoading ? 'Loading category breakdown...' : 'No category statistics available.'}
            </p>
          ) : (
            Object.entries(categoryCounts).map(([cat, count]) => {
              const pct = Math.round((count / totalCatSum) * 100);
              return (
                <div
                  key={cat}
                  className="rounded-[14px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-[#001428]">{cat}</span>
                    <span className="text-[12px] font-semibold text-[#4A3F35] tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#E9DFD1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#001428]"
                      style={{ width: `${Math.max(pct, count > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Live Civic Issue Map */}
      <CivicIssueMap />

      {/* Officer Workload Table */}
      <section className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB9]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#001428]">
                Ward Field Engineers Workload &amp; Capacity
              </h3>
              <p className="text-[12px] text-[#4A3F35]">Live operational dispatch and assigned active caseloads</p>
            </div>
          </div>
          <span className="rounded-full bg-[#E9DFD1] text-[#001428] border border-[#D8CCB9] px-3 py-1 text-[12px] font-semibold">
            {(stats?.officerWorkload || officers).length} Engineers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F3ECE2] text-[#4A3F35] border-b border-[#D8CCB9]">
                <th className="py-2.5 px-3.5 font-semibold">Engineer Name</th>
                <th className="py-2.5 px-3.5 font-semibold">Department</th>
                <th className="py-2.5 px-3.5 font-semibold">Jurisdiction Ward</th>
                <th className="py-2.5 px-3.5 font-semibold">Active Cases</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8CCB9]/70">
              {(stats?.officerWorkload || officers).map((off) => {
                const cases = off.activeCases || 0;
                const badge =
                  cases >= 4
                    ? { text: 'High Workload', cls: 'bg-[#FFEDE7] text-[#7F2B00]' }
                    : cases > 0
                      ? { text: 'Active Dispatch', cls: 'bg-[#FEF3C7] text-[#78350F]' }
                      : { text: 'Available', cls: 'bg-[#DCFCE7] text-[#14532D]' };
                return (
                  <tr key={off.id} className="hover:bg-[#F3ECE2]/50">
                    <td className="py-3 px-3.5 font-semibold text-[#001428]">{off.name}</td>
                    <td className="py-3 px-3.5 text-[#4A3F35]">{off.department}</td>
                    <td className="py-3 px-3.5 text-[#4A3F35]">{off.ward}</td>
                    <td className="py-3 px-3.5 font-bold text-[#001428] tabular-nums">{cases}</td>
                    <td className="py-3 px-3.5 text-right">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Citizen Resolution Feedback */}
      <section className="rounded-[24px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB9]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#001428]">Citizen Resolution Feedback</h3>
              <p className="text-[12px] text-[#4A3F35]">Post-resolution satisfaction ratings and citizen comments</p>
            </div>
          </div>
          <span className="rounded-full bg-[#E9DFD1] text-[#001428] border border-[#D8CCB9] px-3 py-1 text-[12px] font-semibold">
            {feedbackRows.length} Submitted
          </span>
        </div>

        {feedbackRows.length === 0 ? (
          <p className="text-center py-6 text-[13px] text-[#4A3F35]">
            No citizen feedback submitted yet. Feedback becomes available once complaints are resolved.
          </p>
        ) : (
          <div className="divide-y divide-[#D8CCB9]/70">
            {feedbackRows.map((fb) => (
              <div
                key={fb.id || fb.complaintId}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[12px] font-semibold text-[#001428]">
                      #{fb.complaintId}
                    </span>
                    <span className="text-[12px] font-semibold text-[#4A3F35]">{fb.citizenName}</span>
                    {fb.ward && <span className="text-[12px] text-[#4A3F35]">• {fb.ward}</span>}
                  </div>
                  {fb.complaintTitle && (
                    <p className="text-[13px] font-semibold text-[#001428] line-clamp-1">{fb.complaintTitle}</p>
                  )}
                  {fb.comment && <p className="text-[12px] text-[#4A3F35] italic">“{fb.comment}”</p>}
                </div>

                <div className="flex flex-col sm:items-end gap-1 shrink-0">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      fb.rating >= 4 ? 'bg-[#DCFCE7] text-[#14532D]' : 'bg-[#FEF3C7] text-[#78350F]'
                    }`}
                  >
                    {fb.rating >= 4 ? 'Satisfied' : 'Needs Attention'} ({fb.rating}/5)
                  </span>
                  {fb.createdAt && (
                    <span className="text-[11px] text-[#4A3F35]">
                      {formatUtcToKolkata(fb.createdAt)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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

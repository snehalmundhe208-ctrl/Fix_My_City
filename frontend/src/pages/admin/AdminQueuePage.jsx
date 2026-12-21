import React, { useState } from 'react';
import {
  Search, Filter, UserCheck, CheckSquare, Award,
  MessageSquare, AlertTriangle, AlertCircle, RefreshCw
} from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { AssignOfficerModal } from '../../components/admin/AssignOfficerModal';
import { UpdateStatusModal } from '../../components/admin/UpdateStatusModal';
import { CompensationModal } from '../../components/admin/CompensationModal';
import { AdminReplyModal } from '../../components/admin/AdminReplyModal';
import { PageHeader } from '../../components/common/PageHeader';
import { useCivic } from '../../context/CivicContext';
import { formatUtcToKolkata } from '../../utils/dateTime';

export const AdminQueuePage = () => {
  const { complaints, officers, refreshComplaints, loading, error } = useCivic();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshComplaints();
    } finally {
      setRefreshing(false);
    }
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'Submitted' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed' | 'breached'
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Modals state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isCompensationOpen, setIsCompensationOpen] = useState(false);
  const [isReplyOpen, setIsReplyOpen] = useState(false);

  // Filter complaints
  const filteredQueue = complaints.filter((c) => {
    const matchesSearch =
      !searchTerm.trim() ||
      c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.ward.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.citizenName.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (categoryFilter !== 'all' && c.category.toLowerCase() !== categoryFilter.toLowerCase()) {
      return false;
    }

    if (statusFilter === 'breached') return c.isBreached || !c.assignedOfficer;
    if (statusFilter !== 'all') return c.status.toLowerCase() === statusFilter.toLowerCase();

    return true;
  });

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

  const handleOpenReply = (c) => {
    setSelectedComplaint(c);
    setIsReplyOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaint Redressal Queue"
        subtitle="Filter grievances, assign ward officers, update resolution stages, and process SLA compensation"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Complaint Queue' }]}
      />
      
      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ticket ID, citizen name, ward, or keyword..."
              className="w-full text-sm pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs font-semibold px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-navy-800"
            >
              <option value="all">All Categories</option>
              <option value="Garbage">Garbage</option>
              <option value="Roads">Roads & Potholes</option>
              <option value="Drainage">Drainage</option>
              <option value="Streetlights">Streetlights</option>
              <option value="Water Supply">Water Supply</option>
            </select>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="p-2.5 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-600 transition-colors disabled:opacity-50"
              title="Refresh Queue"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>Failed to refresh complaint queue: {error}</span>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Quick Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold pt-2 border-t border-portal-border">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-navy-800 text-white border-navy-800 font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            All Tickets ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Submitted')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'Submitted'
                ? 'bg-status-pendingBg text-status-pendingText border-status-pendingBorder font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            Submitted ({complaints.filter(c => c.status === 'Submitted').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Assigned')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'Assigned'
                ? 'bg-status-progressBg text-status-progressText border-status-progressBorder font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            Assigned ({complaints.filter(c => c.status === 'Assigned').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('In Progress')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'In Progress'
                ? 'bg-status-progressBg text-status-progressText border-status-progressBorder font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            In Progress ({complaints.filter(c => c.status === 'In Progress').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('breached')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              statusFilter === 'breached'
                ? 'bg-status-breachedBg text-status-breachedText border-status-breachedBorder font-bold'
                : 'bg-white text-status-breachedText border-portal-border hover:border-status-breachedBorder'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>SLA At Risk ({complaints.filter(c => c.isBreached).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Resolved')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'Resolved'
                ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            Resolved ({complaints.filter(c => c.status === 'Resolved').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Closed')}
            className={`px-3 py-1.5 rounded-[2px] border transition-colors whitespace-nowrap ${
              statusFilter === 'Closed'
                ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder font-bold'
                : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
            }`}
          >
            Closed ({complaints.filter(c => c.status === 'Closed').length})
          </button>
        </div>
      </div>

      {/* Complaints Table Card */}
      <div className="portal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-portal-border bg-portal-surfaceMuted flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-navy-800 uppercase tracking-wider">
            Showing {filteredQueue.length} tickets matching filters
          </span>
          <span className="text-xs text-portal-textMuted hidden sm:inline">
            Administrative Redressal Queue
          </span>
        </div>

        {filteredQueue.length === 0 ? (
          <div className="text-center py-10 text-portal-textMuted text-sm">
            No complaint tickets match your search or filter parameters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-portal-surfaceMuted/70 text-xs font-bold text-navy-800 uppercase tracking-wider border-b border-portal-border">
                <tr>
                  <th className="py-2.5 px-3.5">Ticket &amp; Issue</th>
                  <th className="py-2.5 px-3.5">Ward &amp; Officer</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-portal-border">
                {filteredQueue.map((c) => (
                  <tr key={c.id} className="hover:bg-portal-surfaceMuted/40 transition-colors">
                    <td className="py-3 px-3.5 align-top">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                          #{c.id}
                        </span>
                        <span className="text-xs font-semibold text-portal-textMuted">{c.category}</span>
                        {c.isBreached && (
                          <span className="status-breached">Breached</span>
                        )}
                        {c.childrenCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-[2px]">
                            Linked: {c.childrenCount}
                          </span>
                        )}
                        {c.masterId && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-gray-50 text-gray-600 border border-gray-200 rounded-[2px]">
                            Child of {c.masterId}
                          </span>
                        )}
                        {c.compensationCredited && (
                          <span className="status-resolved">
                            Compensated {c.compensationCredited.amount}
                          </span>
                        )}
                        {c.feedback && (
                          <span className={`px-1.5 py-0.5 rounded-[2px] text-[11px] font-bold border ${
                            c.feedback.rating >= 4
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {c.feedback.rating >= 4 ? '👍' : '👎'} {c.feedback.rating}/5
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-portal-text leading-snug">{c.title}</p>
                      <p className="text-xs text-portal-textMuted mt-0.5">
                        Citizen: <strong className="text-portal-textSecondary">{c.citizenName}</strong> • {c.reportedAt}
                      </p>
                      {c.feedback?.comment && (
                        <p className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-100 rounded px-2 py-1 mt-1">
                          Feedback: “{c.feedback.comment}”
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap">
                      <p className="font-semibold text-portal-text text-xs">{c.ward}</p>
                      <p className="text-xs text-portal-textMuted mt-0.5">
                        {c.assignedOfficer ? c.assignedOfficer.name : 'Unassigned'}
                      </p>
                      <p className="text-[11px] text-status-pendingText font-mono mt-0.5">
                        SLA: {c.slaDeadline ? formatUtcToKolkata(c.slaDeadline) : '48h'}
                      </p>
                    </td>

                    <td className="py-3 px-3.5 align-top whitespace-nowrap">
                      <StatusPill status={c.status} />
                    </td>

                    <td className="py-3 px-3.5 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleOpenAssign(c)}
                          className="px-2.5 py-1.5 bg-navy-50 hover:bg-navy-100 text-navy-800 border border-navy-200 rounded-[2px] text-xs font-bold transition-colors inline-flex items-center gap-1"
                          title="Assign or reassign field officer"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Assign</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenStatus(c)}
                          className="px-2.5 py-1.5 bg-white hover:bg-portal-surfaceMuted text-portal-textSecondary border border-portal-borderStrong rounded-[2px] text-xs font-bold transition-colors inline-flex items-center gap-1"
                          title="Update milestone status"
                        >
                          <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Status</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenReply(c)}
                          className="px-2.5 py-1.5 bg-status-progressBg hover:opacity-90 text-status-progressText border border-status-progressBorder/50 rounded-[2px] text-xs font-bold transition-colors inline-flex items-center gap-1"
                          title="Send official administrative update"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reply</span>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(c.compensationCredited && !['Expired', 'Failed'].includes(c.compensationCredited.status))}
                          onClick={() => handleOpenCompensation(c)}
                          className={`px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-colors inline-flex items-center gap-1 border ${
                            c.compensationCredited && !['Expired', 'Failed'].includes(c.compensationCredited.status)
                              ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder/50 opacity-80 cursor-not-allowed'
                              : 'bg-status-pendingBg hover:opacity-90 text-status-pendingText border-status-pendingBorder/60'
                          }`}
                          title="Award statutory delay compensation"
                        >
                          <Award className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{c.compensationCredited ? c.compensationCredited.status || 'Offered' : 'Compensate'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

      <AdminReplyModal
        isOpen={isReplyOpen}
        onClose={() => setIsReplyOpen(false)}
        complaint={selectedComplaint}
      />

    </div>
  );
};

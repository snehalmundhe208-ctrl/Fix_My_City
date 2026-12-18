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
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'Pending' | 'In Progress' | 'Resolved' | 'breached'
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
        <div className="flex items-center gap-2 overflow-x-auto text-xs font-semibold pt-1 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${
              statusFilter === 'all'
                ? 'bg-navy-800 text-white shadow-2xs font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            All Tickets ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Pending')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${
              statusFilter === 'Pending'
                ? 'bg-amber-500 text-white shadow-2xs font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Pending ({complaints.filter(c => c.status === 'Pending').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('In Progress')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${
              statusFilter === 'In Progress'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            In Progress ({complaints.filter(c => c.status === 'In Progress').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('breached')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
              statusFilter === 'breached'
                ? 'bg-red-700 text-white shadow-2xs font-bold'
                : 'text-red-700 hover:bg-red-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>SLA At Risk ({complaints.filter(c => c.isBreached).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Resolved')}
            className={`px-3.5 py-1.5 rounded-lg transition-colors ${
              statusFilter === 'Resolved'
                ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Resolved ({complaints.filter(c => c.status === 'Resolved').length})
          </button>
        </div>
      </div>

      {/* Complaints Table Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <span className="text-sm font-bold text-gray-900">
            Showing {filteredQueue.length} tickets matching filters
          </span>
          <span className="text-xs text-gray-500">
            Real-time Administrative Redressal Actions
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {filteredQueue.length === 0 ? (
            <div className="text-center py-12 text-gray-500 text-sm">
              No complaint tickets match your search or filter parameters.
            </div>
          ) : (
            filteredQueue.map((c) => (
              <div
                key={c.id}
                className="p-5 hover:bg-gray-50/60 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
              >
                {/* Left Complaint Summary */}
                <div className="min-w-0 max-w-2xl">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2 py-0.5 rounded">
                      #{c.id}
                    </span>
                    <span className="text-xs font-semibold text-gray-600">{c.category}</span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs font-medium text-gray-600">{c.ward}</span>
                    {c.isBreached && (
                      <span className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                        SLA Breached
                      </span>
                    )}
                    {c.compensationCredited && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Compensated {c.compensationCredited.amount}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-gray-900 leading-snug">
                    {c.title}
                  </h3>

                  <div className="flex items-center gap-3 text-xs text-gray-500 mt-1 flex-wrap">
                    <span>Citizen: <strong className="text-gray-700">{c.citizenName}</strong></span>
                    <span>•</span>
                    <span>Reported {c.reportedAt}</span>
                    <span>•</span>
                    <span>
                      Officer: <strong className="text-navy-900">{c.assignedOfficer ? c.assignedOfficer.name : "Unassigned"}</strong>
                    </span>
                    <span>•</span>
                    <span className="text-amber-700 font-medium font-mono">Target: {c.slaDeadline || "48h"}</span>
                  </div>
                </div>

                {/* Right Action Buttons */}
                <div className="flex items-center gap-2 shrink-0 flex-wrap pt-3 xl:pt-0 border-t xl:border-t-0 border-gray-100">
                  <StatusPill status={c.status} />

                  {/* Assign Officer button */}
                  <button
                    type="button"
                    onClick={() => handleOpenAssign(c)}
                    className="px-3 py-1.5 bg-navy-50 hover:bg-navy-100 text-navy-900 border border-navy-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                    title="Assign or reassign field officer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-navy-800" />
                    <span>Assign</span>
                  </button>

                  {/* Update Status button */}
                  <button
                    type="button"
                    onClick={() => handleOpenStatus(c)}
                    className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                    title="Update milestone status"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-gray-500" />
                    <span>Status</span>
                  </button>

                  {/* Official Reply button */}
                  <button
                    type="button"
                    onClick={() => handleOpenReply(c)}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5"
                    title="Send official administrative update"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Reply</span>
                  </button>

                  {/* Trigger Compensation button */}
                  <button
                    type="button"
                    onClick={() => handleOpenCompensation(c)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 border ${
                      c.compensationCredited
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                    title="Award statutory delay compensation"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{c.compensationCredited ? 'Compensated' : 'Compensate'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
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

      <AdminReplyModal
        isOpen={isReplyOpen}
        onClose={() => setIsReplyOpen(false)}
        complaint={selectedComplaint}
      />

    </div>
  );
};

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Filter } from 'lucide-react';
import { ComplaintRow } from '../components/common/ComplaintRow';
import { Mascot } from '../components/common/Mascot';
import { PageHeader } from '../components/common/PageHeader';
import { ListSkeleton } from '../components/common/SkeletonLoader';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

export const MyComplaintsPage = () => {
  const { complaints, loading } = useCivic();
  const { currentUser } = useAuth();
  const [statusFilter, setStatusFilter] = useState('all');

  const citizenComplaints = complaints.filter(
    c => Boolean(c.citizenEmail && currentUser?.email && c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase())
  );

  const filtered = citizenComplaints.filter(c => {
    if (statusFilter === 'active') return c.status !== 'Resolved' && c.status !== 'Closed';
    if (statusFilter === 'resolved') return c.status === 'Resolved' || c.status === 'Closed';
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Reported Complaints"
        subtitle="Track resolution milestones, officer assignments, and statutory SLA timelines"
        breadcrumb={[{ label: 'Citizen Dashboard', to: '/dashboard' }, { label: 'My Complaints' }]}
        rightContent={
          <Link
            to="/report"
            className="btn-saffron min-h-[44px]"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Report New Issue</span>
          </Link>
        }
      />

      {/* Filter Tabs */}
      <div className="portal-card p-2.5 flex items-center gap-2 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-3.5 py-2 rounded-[2px] border transition-colors whitespace-nowrap ${
            statusFilter === 'all'
              ? 'bg-navy-800 text-white border-navy-800 font-bold'
              : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
          }`}
        >
          All Tickets ({citizenComplaints.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`px-3.5 py-2 rounded-[2px] border transition-colors whitespace-nowrap ${
            statusFilter === 'active'
              ? 'bg-status-progressBg text-status-progressText border-status-progressBorder font-bold'
              : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
          }`}
        >
          Active / In Progress ({citizenComplaints.filter(c => c.status !== 'Resolved' && c.status !== 'Closed').length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('resolved')}
          className={`px-3.5 py-2 rounded-[2px] border transition-colors whitespace-nowrap ${
            statusFilter === 'resolved'
              ? 'bg-status-resolvedBg text-status-resolvedText border-status-resolvedBorder font-bold'
              : 'bg-white text-portal-textSecondary border-portal-border hover:border-navy-800'
          }`}
        >
          Resolved ({citizenComplaints.filter(c => c.status === 'Resolved' || c.status === 'Closed').length})
        </button>
      </div>

      {/* List */}
      <div className="portal-card overflow-hidden">
        {loading && citizenComplaints.length === 0 ? (
          <ListSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <div className="p-16 text-center text-gray-500 text-sm flex flex-col items-center gap-3">
            <Mascot mood="confused" className="w-24 h-24" />
            <p>No complaints found under this filter.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filtered.map(c => (
              <ComplaintRow key={c.id} complaint={c} />
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

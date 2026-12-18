import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Filter } from 'lucide-react';
import { ComplaintRow } from '../components/common/ComplaintRow';
import { Mascot } from '../components/common/Mascot';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

export const MyComplaintsPage = () => {
  const { complaints } = useCivic();
  const { currentUser } = useAuth();
  const [statusFilter, setStatusFilter] = useState('all');

  const citizenComplaints = complaints.filter(
    c => Boolean(c.citizenEmail && currentUser?.email && c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase())
  );

  const filtered = citizenComplaints.filter(c => {
    if (statusFilter === 'active') return c.status !== 'Resolved';
    if (statusFilter === 'resolved') return c.status === 'Resolved';
    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Reported Complaints</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Track resolution milestones, officer assignments, and statutory SLA timelines
          </p>
        </div>

        <Link
          to="/report"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-xs transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>+ Report New Issue</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3 shadow-xs flex items-center gap-2 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            statusFilter === 'all'
              ? 'bg-navy-800 text-white font-bold shadow-2xs'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          All Tickets ({citizenComplaints.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            statusFilter === 'active'
              ? 'bg-amber-500 text-white font-bold shadow-2xs'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          Active / In Progress ({citizenComplaints.filter(c => c.status !== 'Resolved').length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('resolved')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            statusFilter === 'resolved'
              ? 'bg-emerald-600 text-white font-bold shadow-2xs'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          Resolved ({citizenComplaints.filter(c => c.status === 'Resolved').length})
        </button>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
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

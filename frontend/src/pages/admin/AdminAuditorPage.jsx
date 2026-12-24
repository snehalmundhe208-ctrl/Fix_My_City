import React, { useEffect, useState } from 'react';
import { Eye, AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import { escalationApi } from '../../api/escalation';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusPill } from '../../components/common/StatusPill';

export const AdminAuditorPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await escalationApi.getAuditorOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load auditor overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const summary = data?.summary || {};
  const breached = data?.breachedComplaints || [];
  const oldestPending = data?.oldestPendingComplaints || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditor Read-Only Oversight"
        subtitle="System-wide compliance view: breached grievances, oldest pending tickets, and escalation audit trails"
        breadcrumb={[{ label: 'Admin', to: '/admin/auditor' }, { label: 'Auditor View' }]}
        rightContent={
          <button type="button" onClick={load} disabled={loading} className="btn-secondary text-xs min-h-[40px]">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div className="p-4 rounded-[12px] bg-[#F3E2DF] border border-[#C79B95] text-xs text-[#7D342C]">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="portal-card p-5">
          <p className="text-xs font-semibold text-[#6B5D52]">Total Complaints</p>
          <p className="text-2xl font-bold text-[#2B211B] mt-1">{summary.total ?? 0}</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-semibold text-[#6B5D52]">Active Pending</p>
          <p className="text-2xl font-bold text-[#2B211B] mt-1">{summary.active ?? 0}</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-semibold text-[#7D342C]">SLA Breached</p>
          <p className="text-2xl font-bold text-[#9E473D] mt-1">{summary.breached ?? 0}</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-semibold text-[#7D342C]">Escalated Outside</p>
          <p className="text-2xl font-bold text-[#9E473D] mt-1">{summary.escalatedOutside ?? 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Breached List */}
        <div className="portal-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
            <h2 className="text-base font-bold text-[#2B211B] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#9E473D]" />
              <span>SLA Breached &amp; Overdue</span>
            </h2>
            <span className="text-xs font-semibold text-[#7D342C]">{breached.length} Tickets</span>
          </div>
          <div className="divide-y divide-[#D8CCB9]/70 max-h-96 overflow-y-auto">
            {breached.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B5D52]">No breached complaints.</p>
            ) : (
              breached.map((c) => (
                <div key={c.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#2B211B]">#{c.id} • L{c.currentLevel}</span>
                    <span className="text-[11px] font-semibold text-[#7D342C]">{c.escalationStatus}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#2B211B]">{c.title}</p>
                  <p className="text-xs text-[#6B5D52]">{c.category} • {c.ward} • History events: {c.history?.length || 0}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Oldest Pending List */}
        <div className="portal-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
            <h2 className="text-base font-bold text-[#2B211B] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#3D312A]" />
              <span>Oldest Pending Complaints</span>
            </h2>
            <span className="text-xs font-semibold text-[#6B5D52]">Sorted Oldest First</span>
          </div>
          <div className="divide-y divide-[#D8CCB9]/70 max-h-96 overflow-y-auto">
            {oldestPending.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B5D52]">No pending complaints.</p>
            ) : (
              oldestPending.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2B211B]">#{c.id}</span>
                      <span className="text-xs font-semibold text-[#6B5D52]">Age: {c.ageHours}h</span>
                      <span className="text-xs font-semibold text-[#4A3F35]">• L{c.currentLevel}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#2B211B] truncate">{c.title}</p>
                    <p className="text-xs text-[#6B5D52]">{c.ward}</p>
                  </div>
                  <StatusPill status={c.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Read-only notice */}
      <div className="p-3.5 rounded-[12px] bg-[#E9DFD1] border border-[#D8CCB9] text-xs text-[#4A3F35] flex items-center gap-2">
        <Eye className="w-4 h-4 shrink-0" />
        <span>Auditor access is strictly read-only. Escalation config and ticket mutations are disabled for Auditor accounts.</span>
      </div>
    </div>
  );
};

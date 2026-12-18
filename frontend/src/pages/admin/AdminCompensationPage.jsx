import React from 'react';
import { Award, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminCompensationPage = () => {
  const { complaints } = useCivic();

  const compensatedComplaints = complaints.filter(c => c.compensationCredited);
  const eligibleBreachedComplaints = complaints.filter(c => c.isBreached && !c.compensationCredited);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statutory SLA Delay Redressal & Compensation"
        subtitle="Citizen compensation under the Municipal Right to Service Guarantee"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Compensation' }]}
        rightContent={
          <span className="status-resolved">
            {compensatedComplaints.length} Compensations Disbursed
          </span>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Disbursed Amount</p>
          <p className="text-2xl font-bold text-navy-800 mt-1">₹{compensatedComplaints.length * 200}</p>
          <p className="text-xs text-status-resolvedText font-medium mt-1">Direct DBT / Civic Credit</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Eligible Breached</p>
          <p className="text-2xl font-bold text-status-pendingText mt-1">{eligibleBreachedComplaints.length}</p>
          <p className="text-xs text-portal-textMuted mt-1">Awaiting disbursement review</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Statutory SLA Rate</p>
          <p className="text-2xl font-bold text-navy-800 mt-1">₹200 / breach</p>
          <p className="text-xs text-portal-textMuted mt-1">Fixed municipal citizen entitlement</p>
        </div>
      </div>

      {/* Disbursed Table */}
      <div className="portal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-portal-border bg-portal-surfaceMuted flex items-center justify-between">
          <h3 className="text-xs font-bold text-navy-800 uppercase tracking-wider">Disbursed Compensation Records</h3>
          <span className="text-xs text-portal-textMuted">Audited by Municipal Finance Desk</span>
        </div>

        <div className="divide-y divide-portal-border">
          {compensatedComplaints.length === 0 ? (
            <div className="text-center py-10 text-portal-textMuted text-sm">
              No compensations disbursed yet.
            </div>
          ) : (
            compensatedComplaints.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                      #{c.id}
                    </span>
                    <span className="text-xs font-semibold text-portal-textSecondary">{c.category}</span>
                    <span className="text-xs text-portal-textMuted">•</span>
                    <span className="text-xs text-portal-textMuted">{c.ward}</span>
                  </div>
                  <h4 className="text-sm font-bold text-portal-text">{c.title}</h4>
                  <p className="text-xs text-portal-textMuted mt-0.5">
                    Beneficiary: <strong className="text-portal-textSecondary">{c.citizenName}</strong> ({c.citizenEmail})
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-base font-bold text-status-resolvedText block">
                    {c.compensationCredited?.amount || "₹200"}
                  </span>
                  <span className="text-xs text-portal-textMuted">
                    {c.compensationCredited?.type || "Cash DBT"} • Credited
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

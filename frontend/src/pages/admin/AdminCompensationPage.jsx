import React from 'react';
import { Award, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

export const AdminCompensationPage = () => {
  const { complaints } = useCivic();

  const compensatedComplaints = complaints.filter(c => c.compensationCredited);
  const eligibleBreachedComplaints = complaints.filter(c => c.isBreached && !c.compensationCredited);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Statutory SLA Delay Redressal & Compensation</h2>
          <p className="text-xs text-gray-500 mt-0.5">Automated citizen compensation under the Municipal Right to Service Guarantee</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full">
            {compensatedComplaints.length} Compensations Disbursed
          </span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Disbursed Amount</p>
          <p className="text-2xl font-bold text-navy-900 mt-1">₹{compensatedComplaints.length * 200}</p>
          <p className="text-xs text-emerald-600 font-medium mt-1">Direct DBT / Civic Credit</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Eligible Breached</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{eligibleBreachedComplaints.length}</p>
          <p className="text-xs text-gray-500 mt-1">Awaiting disbursement review</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Statutory SLA Rate</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">₹200 / breach</p>
          <p className="text-xs text-gray-500 mt-1">Fixed municipal citizen entitlement</p>
        </div>
      </div>

      {/* Disbursed Table */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">Disbursed Compensation Records</h3>
          <span className="text-xs text-gray-500">Audited by Municipal Finance Desk</span>
        </div>

        <div className="divide-y divide-gray-100">
          {compensatedComplaints.length === 0 ? (
            <div className="text-center py-12 text-gray-400 text-sm">
              No compensations disbursed yet.
            </div>
          ) : (
            compensatedComplaints.map((c) => (
              <div key={c.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2 py-0.5 rounded">
                      #{c.id}
                    </span>
                    <span className="text-xs font-semibold text-gray-600">{c.category}</span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-500">{c.ward}</span>
                  </div>
                  <h4 className="text-sm font-bold text-gray-900">{c.title}</h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Beneficiary: <strong className="text-gray-800">{c.citizenName}</strong> ({c.citizenEmail})
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-base font-bold text-emerald-700 block">
                    {c.compensationCredited?.amount || "₹200"}
                  </span>
                  <span className="text-xs text-gray-400">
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

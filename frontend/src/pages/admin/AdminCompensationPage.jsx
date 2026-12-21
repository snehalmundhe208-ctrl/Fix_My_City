import React, { useState, useEffect, useCallback } from 'react';
import { Award, AlertTriangle, CheckCircle2, RefreshCw, AlertCircle, HeartHandshake } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { PageHeader } from '../../components/common/PageHeader';
import { compensationApi } from '../../api/compensation';
import { formatUtcToKolkata } from '../../utils/dateTime';

const STATUS_BADGE = {
  Offered: 'bg-amber-50 text-amber-800 border-amber-200',
  Chosen: 'bg-blue-50 text-blue-800 border-blue-200',
  Processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',
  Expired: 'bg-gray-100 text-gray-600 border-gray-300',
};

export const AdminCompensationPage = () => {
  const { complaints, refreshComplaints } = useCivic();
  const [adminData, setAdminData] = useState({ offers: [], wardFunds: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadAdminCompensations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await compensationApi.getAdminCompensations();
      setAdminData({
        offers: Array.isArray(data?.offers) ? data.offers : [],
        wardFunds: Array.isArray(data?.wardFunds) ? data.wardFunds : [],
        summary: data?.summary || {},
      });
    } catch (err) {
      setError(err.message || 'Failed to load compensation offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminCompensations();
  }, [loadAdminCompensations]);

  const handleOffer = async (complaintId) => {
    setBusyId(complaintId);
    setActionError('');
    try {
      await compensationApi.offerCompensation(complaintId);
      await loadAdminCompensations();
      await refreshComplaints();
    } catch (err) {
      setActionError(err.message || 'Failed to approve compensation offer.');
    } finally {
      setBusyId(null);
    }
  };

  const eligibleBreachedComplaints = complaints.filter(
    (c) => c.isBreached && (!c.compensationCredited || ['Expired', 'Failed'].includes(c.compensationCredited.status))
  );

  const { offers, wardFunds, summary } = adminData;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statutory SLA Delay Redressal & Compensation"
        subtitle="Approve SLA breach compensation offers and track citizen payout selections"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Compensation' }]}
        rightContent={
          <button
            type="button"
            onClick={loadAdminCompensations}
            disabled={loading}
            className="btn-secondary min-h-[40px] text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Offers</span>
          </button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadAdminCompensations}
            className="px-3 py-1 rounded bg-red-600 text-white font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Summary Cards — Disbursed Amount & Offer Record */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Total Disbursed (Paid)</p>
          <p className="text-2xl font-bold text-status-resolvedText mt-1">₹{(summary.totalPaidInr ?? 0).toLocaleString()}</p>
          <p className="text-xs text-portal-textMuted mt-1">{summary.paidCount ?? 0} settled across all modes</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Cash / UPI Payouts</p>
          <p className="text-2xl font-bold text-[#2B211B] mt-1">₹{(summary.totalDisbursedCashInr ?? 0).toLocaleString()}</p>
          <p className="text-xs text-portal-textMuted mt-1">Ward Fund Donated: ₹{(summary.totalDonatedInr ?? 0).toLocaleString()}</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Pending Offered</p>
          <p className="text-2xl font-bold text-status-pendingText mt-1">₹{(summary.totalOfferedInr ?? 0).toLocaleString()}</p>
          <p className="text-xs text-portal-textMuted mt-1">{summary.offeredCount ?? 0} awaiting citizen choice</p>
        </div>
        <div className="portal-card p-5">
          <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">Points / Expired / Failed</p>
          <p className="text-2xl font-bold text-[#2B211B] mt-1">₹{(summary.totalPointsValueInr ?? 0).toLocaleString()}</p>
          <p className="text-xs text-portal-textMuted mt-1">
            {(summary.expiredCount ?? 0) + (summary.failedCount ?? 0)} expired/failed
          </p>
        </div>
      </div>

      {/* Eligible Breached Complaints Queue */}
      {eligibleBreachedComplaints.length > 0 && (
        <div className="portal-card overflow-hidden">
          <div className="px-4 py-3 border-b border-portal-border bg-amber-50/70 flex items-center justify-between">
            <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              SLA Breached Complaints Eligible for Offer
            </h3>
            <span className="text-xs text-amber-800 font-semibold">{eligibleBreachedComplaints.length} Pending Action</span>
          </div>
          <div className="divide-y divide-portal-border">
            {eligibleBreachedComplaints.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                      #{c.id}
                    </span>
                    <span className="text-xs font-semibold text-portal-textSecondary">{c.category}</span>
                    <span className="text-xs text-portal-textMuted">• {c.ward} • Urgency: {c.urgency}</span>
                  </div>
                  <p className="text-sm font-bold text-portal-text">{c.title}</p>
                  <p className="text-xs text-portal-textMuted">Citizen: {c.citizenName}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => handleOffer(c.id)}
                  className="px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold disabled:opacity-50 shrink-0"
                >
                  {busyId === c.id
                    ? 'Sending Offer...'
                    : c.compensationCredited
                    ? 'Re-offer Compensation'
                    : 'Approve & Offer'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Compensation Offers & Statuses */}
      <div className="portal-card overflow-hidden">
        <div className="px-4 py-3 border-b border-portal-border bg-portal-surfaceMuted flex items-center justify-between">
          <h3 className="text-xs font-bold text-navy-800 uppercase tracking-wider">Compensation Offers &amp; Payout Status</h3>
          <span className="text-xs text-portal-textMuted">{offers.length} Records</span>
        </div>

        <div className="divide-y divide-portal-border">
          {loading && offers.length === 0 ? (
            <div className="text-center py-8 text-portal-textMuted text-sm">Loading compensation offers...</div>
          ) : offers.length === 0 ? (
            <div className="text-center py-10 text-portal-textMuted text-sm">
              No compensation offers issued yet.
            </div>
          ) : (
            offers.map((offer) => (
              <div key={offer.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                      #{offer.complaintId}
                    </span>
                    <span className={`px-2 py-0.5 rounded-[2px] text-xs font-bold border ${STATUS_BADGE[offer.status] || STATUS_BADGE.Offered}`}>
                      {offer.status}
                    </span>
                    <span className="text-xs font-semibold text-portal-textSecondary">{offer.category}</span>
                    {offer.ward && <span className="text-xs text-portal-textMuted">• {offer.ward}</span>}
                  </div>
                  <h4 className="text-sm font-bold text-portal-text">{offer.complaintTitle || offer.reason}</h4>
                  <p className="text-xs text-portal-textMuted">
                    Beneficiary: <strong className="text-portal-textSecondary">{offer.citizenName}</strong> ({offer.citizenEmail})
                    {offer.chosenOption && ` • Option: ${offer.chosenOption}`}
                    {offer.maskedUpiId && ` • UPI: ${offer.maskedUpiId}`}
                  </p>
                  {offer.payoutId && (
                    <p className="text-xs font-mono text-emerald-700">Gateway Ref: {offer.payoutId}</p>
                  )}
                  {offer.expiresAt && offer.status === 'Offered' && (
                    <p className="text-xs text-amber-700">Deadline: {formatUtcToKolkata(offer.expiresAt)}</p>
                  )}
                  {offer.failureReason && (
                    <p className="text-xs text-red-600">Error: {offer.failureReason}</p>
                  )}
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <div className="sm:text-right">
                    <span className="text-base font-bold text-status-resolvedText block">{offer.amount}</span>
                    <span className="text-xs text-portal-textMuted">{offer.type}</span>
                  </div>
                  {(offer.status === 'Expired' || offer.status === 'Failed') && (
                    <button
                      type="button"
                      disabled={busyId === offer.complaintId}
                      onClick={() => handleOffer(offer.complaintId)}
                      className="px-3 py-1.5 rounded bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {busyId === offer.complaintId ? 'Re-offering...' : 'Re-offer (7 Days)'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Ward Civic Fund Donations */}
      {wardFunds.length > 0 && (
        <div className="portal-card overflow-hidden">
          <div className="px-4 py-3 border-b border-portal-border bg-emerald-50/60 flex items-center justify-between">
            <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 text-emerald-700" />
              Ward Civic Fund Contributions
            </h3>
            <span className="text-xs text-emerald-800 font-semibold">{wardFunds.length} Wards</span>
          </div>
          <div className="divide-y divide-portal-border">
            {wardFunds.map((wf) => (
              <div key={wf.ward} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <p className="font-bold text-portal-text">{wf.ward}</p>
                  <p className="text-xs text-portal-textMuted">{wf.donationsCount} citizen donation(s)</p>
                </div>
                <span className="font-bold text-emerald-700">₹{wf.totalDonatedInr}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

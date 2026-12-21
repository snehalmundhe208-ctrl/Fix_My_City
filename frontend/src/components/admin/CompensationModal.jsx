import React, { useState, useEffect } from 'react';
import { X, Award, AlertCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

const SERVER_STATUTORY_DEFAULT = {
  Critical: 500,
  High: 300,
  Medium: 200,
  Low: 200,
};

export const CompensationModal = ({ isOpen, onClose, complaint }) => {
  const { triggerCompensation } = useCivic();
  const [reason, setReason] = useState('Statutory SLA turnaround time exceeded for civic issue.');
  const [amountInr, setAmountInr] = useState(200);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (complaint) {
      setAmountInr(SERVER_STATUTORY_DEFAULT[complaint.urgency] || 200);
      setError('');
    }
  }, [complaint]);

  if (!isOpen || !complaint) return null;

  const existingStatus = complaint.compensationCredited?.status;
  const canReoffer = existingStatus === 'Expired' || existingStatus === 'Failed';
  const alreadyOfferedOrPaid = Boolean(complaint.compensationCredited) && !canReoffer;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amountInr);
    if (!Number.isFinite(numericAmount) || numericAmount < 50 || numericAmount > 50000) {
      setError('Please enter a compensation amount between ₹50 and ₹50,000.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await triggerCompensation(complaint.id, {
        reason,
        amount_inr: Math.round(numericAmount),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to approve compensation offer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAF6F0] rounded-[20px] max-w-md w-full p-6 shadow-2xl border border-[#D8CCB9]">
        <div className="flex items-center justify-between pb-4 border-b border-[#D8CCB9]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#3D312A] text-[#FAF6F0] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#2B211B]">Approve Compensation Offer</h3>
              <p className="text-xs text-[#6B5D52]">Citizen Guarantee Protection • #{complaint.id}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#6B5D52] hover:text-[#2B211B] hover:bg-[#E9DFD1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="bg-[#E9DFD1] border border-[#D8CCB9] rounded-[12px] p-3 text-xs text-[#4A3F35] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#3D312A] shrink-0 mt-0.5" />
            <p>
              Approving creates a 7-day <strong>₹{amountInr || 0}</strong> compensation offer ({complaint.urgency || 'Medium'} urgency). The citizen chooses between Reward Points, Bank/UPI Payout, or Ward Civic Fund Donation.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A3F35] uppercase tracking-wider mb-1.5">
              Compensation Amount (₹)
            </label>
            <input
              type="number"
              min={50}
              max={50000}
              step={10}
              value={amountInr}
              onChange={(e) => setAmountInr(e.target.value)}
              className="portal-input text-sm font-semibold"
              required
            />
            <p className="text-[11px] text-[#6B5D52] mt-1">
              Recommended for {complaint.urgency || 'Medium'} tier: ₹{SERVER_STATUTORY_DEFAULT[complaint.urgency] || 200} (customizable ₹50 – ₹50,000)
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A3F35] uppercase tracking-wider mb-1.5">
              Official Justification / Audit Reason
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="portal-input text-xs"
              required
            />
          </div>

          {alreadyOfferedOrPaid && (
            <div className="p-3 bg-[#E6ECE4] border border-[#9BB29E] rounded-[12px] text-xs text-[#3A543E]">
              Compensation offer already exists ({existingStatus}: {complaint.compensationCredited.amount}). Duplicate offers are blocked.
            </div>
          )}

          {error && (
            <div className="p-3 bg-[#F3E2DF] border border-[#C79B95] rounded-[12px] text-xs text-[#7D342C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-3 border-t border-[#D8CCB9] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-[#D8CCB9] bg-[#FAF6F0] text-xs font-semibold text-[#3D312A] hover:bg-[#E9DFD1]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || alreadyOfferedOrPaid}
              className="px-5 py-2 rounded-full bg-[#3D312A] hover:bg-[#4A3F35] text-xs font-semibold text-[#FAF6F0] shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Sending Offer...' : canReoffer ? 'Re-offer Compensation' : `Approve ₹${amountInr || 0} Offer`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { X, Award, AlertCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';

const SERVER_STATUTORY_PREVIEW = {
  Critical: '₹500',
  High: '₹300',
  Medium: '₹200',
  Low: '₹200',
};

export const CompensationModal = ({ isOpen, onClose, complaint }) => {
  const { triggerCompensation } = useCivic();
  const [reason, setReason] = useState("Statutory SLA turnaround time exceeded for civic issue.");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !complaint) return null;

  const existingStatus = complaint.compensationCredited?.status;
  const canReoffer = existingStatus === 'Expired' || existingStatus === 'Failed';
  const alreadyOfferedOrPaid = Boolean(complaint.compensationCredited) && !canReoffer;
  const isSlaEligible = Boolean(complaint.isBreached);
  const statutoryPreview = SERVER_STATUTORY_PREVIEW[complaint.urgency] || '₹200';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await triggerCompensation(complaint.id, {
        reason
      });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to approve compensation offer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-card max-w-md w-full p-6 shadow-2xl border border-gray-200">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Approve SLA Compensation Offer</h3>
              <p className="text-xs text-gray-500">Citizen Guarantee Protection • #{complaint.id}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              Approving creates a 7-day <strong>{statutoryPreview}</strong> compensation offer ({complaint.urgency || 'Medium'} urgency tier). The citizen chooses between Reward Points, Bank/UPI Payout, or Ward Civic Fund Donation.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Official Justification / Audit Reason
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-navy-800 focus:border-transparent"
              required
            />
          </div>

          {alreadyOfferedOrPaid && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              Compensation offer already exists ({existingStatus}: {complaint.compensationCredited.amount}). Duplicate offers are blocked.
            </div>
          )}

          {!alreadyOfferedOrPaid && !isSlaEligible && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>This complaint has not breached its SLA deadline and is not eligible for compensation.</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || alreadyOfferedOrPaid || !isSlaEligible}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? "Sending Offer..." : canReoffer ? "Re-offer Compensation" : "Approve & Send Offer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { X, Award, Coins, Landmark, HeartHandshake, AlertCircle, Clock } from 'lucide-react';
import { compensationApi } from '../../api/compensation';
import { formatUtcToKolkata } from '../../utils/dateTime';

export const CompensationChoiceModal = ({ isOpen, onClose, offer, onSuccess, onRefresh }) => {
  const [selectedOption, setSelectedOption] = useState('points');
  const [upiId, setUpiId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedOption('points');
      setUpiId('');
      setError('');
    }
  }, [isOpen, offer?.id]);

  if (!isOpen || !offer) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (selectedOption === 'payout' && !upiId.trim()) {
      setError('Please enter your UPI ID (e.g., name@okicici) for Bank/UPI payout.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = { option: selectedOption };
      if (selectedOption === 'payout') {
        payload.upi_id = upiId.trim();
      }
      const res = await compensationApi.chooseOption(offer.id, payload);
      if (onSuccess) await onSuccess(res);
      onClose();

      if (selectedOption === 'payout') {
        if (typeof window !== 'undefined' && window.Razorpay && res?.razorpayKeyId && res?.payoutId?.startsWith('order_')) {
          const rzp = new window.Razorpay({
            key: res.razorpayKeyId,
            amount: res.amountPaise || (offer.amountInr || 200) * 100,
            currency: 'INR',
            name: 'FixMyCity Civic Portal',
            description: `SLA Compensation Payout #${offer.complaintId}`,
            order_id: res.payoutId,
            prefill: {
              vpa: upiId.trim(),
            },
            theme: {
              color: '#0F1F3D',
            },
          });
          rzp.open();
        } else if (res?.paymentUrl) {
          window.open(res.paymentUrl, '_blank', 'noopener,noreferrer');
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to submit compensation choice.');
      if (onRefresh) {
        onRefresh().catch(() => {});
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-card max-w-lg w-full p-6 shadow-2xl border border-gray-200">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-navy-800 text-white flex items-center justify-center">
              <Award className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Choose Compensation Payout</h3>
              <p className="text-xs text-gray-500">Ticket #{offer.complaintId} • Statutory Entitlement: {offer.amount}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start justify-between gap-2">
            <div>
              <p className="font-bold">Fixed Statutory Amount: {offer.amount}</p>
              <p className="text-amber-800 mt-0.5">Select one option below. This choice is final and cannot be changed.</p>
            </div>
            {offer.expiresAt && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white px-2 py-1 rounded border border-amber-200 shrink-0">
                <Clock className="w-3 h-3" />
                Expires {formatUtcToKolkata(offer.expiresAt)}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                selectedOption === 'points'
                  ? 'border-navy-800 bg-navy-50/70 ring-1 ring-navy-800'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="compOption"
                value="points"
                checked={selectedOption === 'points'}
                onChange={() => setSelectedOption('points')}
                className="mt-1 h-4 w-4 text-navy-800"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-amber-500" />
                    Civic Reward Points
                  </span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                    +{offer.pointsEquivalent} pts (Instant)
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Immediately add +{offer.pointsEquivalent} redeemable points to your FixMyCity rewards wallet.
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                selectedOption === 'payout'
                  ? 'border-navy-800 bg-navy-50/70 ring-1 ring-navy-800'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="compOption"
                value="payout"
                checked={selectedOption === 'payout'}
                onChange={() => setSelectedOption('payout')}
                className="mt-1 h-4 w-4 text-navy-800"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-navy-700" />
                    Direct Bank / UPI Payout
                  </span>
                  <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-2 py-0.5 rounded">
                    {offer.amount} via Razorpay
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Disburse {offer.amount} directly to your UPI ID via the payment gateway. Full UPI ID is masked for privacy.
                </p>

                {selectedOption === 'payout' && (
                  <div className="mt-2.5">
                    <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                      Your UPI ID
                    </label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. amit.sharma@okicici"
                      disabled={submitting}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-navy-800"
                    />
                  </div>
                )}
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                selectedOption === 'donate'
                  ? 'border-navy-800 bg-navy-50/70 ring-1 ring-navy-800'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <input
                type="radio"
                name="compOption"
                value="donate"
                checked={selectedOption === 'donate'}
                onChange={() => setSelectedOption('donate')}
                className="mt-1 h-4 w-4 text-navy-800"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4 text-emerald-600" />
                    Donate to Ward Civic Fund
                  </span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                    {offer.ward || 'Ward Fund'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Contribute {offer.amount} directly to local neighborhood improvement works in {offer.ward || 'your ward'}.
                </p>
              </div>
            </label>
          </div>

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
              disabled={submitting}
              className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-semibold text-white shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Processing Choice...' : 'Confirm Selection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

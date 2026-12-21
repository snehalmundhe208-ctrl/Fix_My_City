import React, { useState, useEffect, useCallback } from 'react';
import { Award, Clock, CheckCircle2, AlertCircle, RefreshCw, ArrowRight } from 'lucide-react';
import { compensationApi } from '../../api/compensation';
import { CompensationChoiceModal } from './CompensationChoiceModal';
import { formatUtcToKolkata } from '../../utils/dateTime';

const STATUS_BADGE = {
  Offered: 'bg-amber-50 text-amber-800 border-amber-200',
  Chosen: 'bg-blue-50 text-blue-800 border-blue-200',
  Processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',
  Expired: 'bg-gray-100 text-gray-600 border-gray-300',
};

const TIMELINE_STEPS = ['Offered', 'Chosen', 'Processing', 'Paid'];

const OfferTimeline = ({ status }) => {
  if (status === 'Expired' || status === 'Failed') {
    return (
      <div className="flex items-center gap-2 text-[11px] font-semibold mt-2">
        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Offered</span>
        <span className="text-gray-400">→</span>
        <span className={`px-2 py-0.5 rounded border ${STATUS_BADGE[status]}`}>{status}</span>
      </div>
    );
  }

  const currentIdx = Math.max(0, TIMELINE_STEPS.indexOf(status));
  return (
    <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-semibold mt-2">
      {TIMELINE_STEPS.map((step, idx) => {
        const done = idx <= currentIdx;
        return (
          <React.Fragment key={step}>
            <span
              className={`px-2 py-0.5 rounded border ${
                done
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-gray-50 text-gray-400 border-gray-200'
              }`}
            >
              {step}
            </span>
            {idx < TIMELINE_STEPS.length - 1 && <span className="text-gray-400">→</span>}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const CompensationOffersCard = ({ onOfferUpdated }) => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOffer, setSelectedOffer] = useState(null);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await compensationApi.getMyOffers();
      setOffers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load compensation offers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const handleSuccess = async () => {
    await loadOffers();
    if (onOfferUpdated) {
      await onOfferUpdated();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
      <div className="p-6 border-b border-gray-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Compensation Offers</h2>
            <p className="text-xs text-gray-500">
              Statutory SLA delay compensation offers awaiting your selection or payout receipt
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadOffers}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="m-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadOffers}
            className="px-2.5 py-1 rounded bg-red-600 text-white font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {loading && offers.length === 0 ? (
        <div className="p-6 text-xs text-gray-500">Loading compensation offers...</div>
      ) : offers.length === 0 ? (
        <div className="p-6 text-xs text-gray-500">
          No statutory SLA compensation offers issued for your complaints yet.
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {offers.map((offer) => (
            <div key={offer.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                    #{offer.complaintId}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-xs font-bold border ${STATUS_BADGE[offer.status] || STATUS_BADGE.Offered}`}>
                    {offer.status}
                  </span>
                  <span className="text-xs font-bold text-emerald-700">{offer.amount}</span>
                  {offer.status === 'Offered' && offer.expiresAt && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                      <Clock className="w-3 h-3" />
                      Choose by {formatUtcToKolkata(offer.expiresAt)}
                    </span>
                  )}
                </div>

                <p className="text-sm font-bold text-gray-900 truncate">{offer.complaintTitle || offer.reason}</p>
                <p className="text-xs text-gray-500">{offer.type}</p>

                {offer.payoutId && (
                  <p className="text-xs text-emerald-700 font-mono">
                    Gateway Ref: {offer.payoutId} {offer.maskedUpiId ? `(${offer.maskedUpiId})` : ''}
                  </p>
                )}
                {offer.failureReason && (
                  <p className="text-xs text-red-600 font-medium">Gateway Error: {offer.failureReason}</p>
                )}

                <OfferTimeline status={offer.status} />
              </div>

              <div className="shrink-0">
                {offer.status === 'Offered' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedOffer(offer)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold transition-colors"
                  >
                    <span>Choose Payout Option</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : offer.status === 'Paid' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    Settled ({offer.chosenOption || 'completed'})
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <CompensationChoiceModal
        isOpen={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        offer={selectedOffer}
        onSuccess={handleSuccess}
        onRefresh={loadOffers}
      />
    </div>
  );
};

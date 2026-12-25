import React, { useEffect, useState } from 'react';
import { Share2, X, Copy, Check, MessageCircle, ExternalLink } from 'lucide-react';
import { escalationApi } from '../../api/escalation';

export const ShareCardModal = ({ isOpen, onClose, complaint }) => {
  const [escalationInfo, setEscalationInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !complaint?.id) return;
    let cancelled = false;
    setLoading(true);
    escalationApi
      .getComplaintEscalation(complaint.id)
      .then((res) => {
        if (!cancelled) setEscalationInfo(res);
      })
      .catch(() => {
        if (!cancelled) setEscalationInfo(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, complaint?.id]);

  if (!isOpen || !complaint) return null;

  const createdRaw = complaint.reportedDate || complaint.createdAt;
  const createdMs = createdRaw ? new Date(createdRaw).getTime() : NaN;
  const daysPending = Number.isFinite(createdMs)
    ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000))
    : 0;

  const levelNo = escalationInfo?.currentLevel || 1;
  const designation = escalationInfo?.designation || `Level ${levelNo}`;
  const levelLabel = `L${levelNo} — ${designation}`;
  const officialHandle = escalationInfo?.cityOfficialHandle || '';
  const trackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/track?id=${encodeURIComponent(complaint.id)}`
      : `/track?id=${encodeURIComponent(complaint.id)}`;

  const handleTag = officialHandle ? ` ${officialHandle}` : '';
  const shareText = `Civic Grievance #${complaint.id} (${complaint.category}, ${complaint.ward}) has been pending for ${daysPending} day${daysPending === 1 ? '' : 's'} at ${levelLabel}.${handleTag} Track status: ${trackUrl}`;

  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleWebShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `FixMyCity Ticket #${complaint.id}`,
        text: shareText,
        url: trackUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-title"
    >
      <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl max-w-md w-full p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#3D312A]" />
            <h2 id="share-card-title" className="text-base font-extrabold text-[#3D312A]">
              Share Grievance Status
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B5D52] hover:bg-[#E9DFD1] hover:text-[#3D312A]"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Public Share Card (strictly no citizen PII or photo) */}
        <div className="bg-[#F3ECE2] border border-[#D8CCB9] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#6B5D52]">
              Civic Accountability Card
            </span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-[#3D312A] text-[#FAF6F0]">
              #{complaint.id}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-lg p-2.5">
              <span className="text-[11px] font-semibold text-[#6B5D52] block">Category</span>
              <span className="font-bold text-[#3D312A]">{complaint.category}</span>
            </div>
            <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-lg p-2.5">
              <span className="text-[11px] font-semibold text-[#6B5D52] block">Ward</span>
              <span className="font-bold text-[#3D312A]">{complaint.ward}</span>
            </div>
            <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-lg p-2.5">
              <span className="text-[11px] font-semibold text-[#6B5D52] block">Pending Duration</span>
              <span className="font-bold text-[#B45309]">
                {daysPending} {daysPending === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-lg p-2.5">
              <span className="text-[11px] font-semibold text-[#6B5D52] block">Current Level</span>
              <span className="font-bold text-[#3D312A]">
                {loading ? 'Loading...' : levelLabel}
              </span>
            </div>
          </div>

          {officialHandle && (
            <p className="text-[11px] font-semibold text-[#4A3F35]">
              Official Civic Handle: <span className="font-bold text-[#3D312A]">{officialHandle}</span>
            </p>
          )}
        </div>

        <p className="text-[11px] text-[#6B5D52]">
          Privacy protected: citizen name, phone number, email, and uploaded photos are never included in shared cards.
        </p>

        {/* Share Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canWebShare && (
            <button
              type="button"
              onClick={handleWebShare}
              className="flex-1 min-w-[120px] px-3 py-2.5 rounded-lg bg-[#3D312A] text-[#FAF6F0] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#2B221D]"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Now
            </button>
          )}

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[110px] px-3 py-2.5 rounded-lg bg-[#046A38] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>

          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[90px] px-3 py-2.5 rounded-lg bg-[#1F2937] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Post on X
          </a>

          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-2.5 rounded-lg border border-[#D8CCB9] bg-[#F3ECE2] text-[#3D312A] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E9DFD1]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#046A38]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { MessageSquare, X, Send, AlertCircle, ShieldCheck } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { apiClient } from '../../api/client';

export const AdminReplyModal = ({ isOpen, onClose, complaint }) => {
  const { addComment } = useCivic();
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !complaint) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      // Call backend admin reply endpoint
      await apiClient.post(`/admin/complaints/${complaint.id}/reply`, {
        text: replyText.trim()
      });
      // Also update local civic state
      addComment(complaint.id, replyText.trim(), true);
      setReplyText('');
      onClose();
    } catch (err) {
      console.warn('Admin reply error, falling back to local state:', err);
      addComment(complaint.id, replyText.trim(), true);
      setReplyText('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-5 bg-navy-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy-700 flex items-center justify-center text-emerald-400 border border-navy-600">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Official Administrative Reply</h3>
              <p className="text-xs text-gray-300">Ticket #{complaint.id} • {complaint.category}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-navy-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-600">
            <p className="font-bold text-gray-900 mb-1">{complaint.title}</p>
            <p>Citizen: <strong>{complaint.citizenName}</strong> • {complaint.ward}</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
              Official Statement / Directive
            </label>
            <textarea
              rows={4}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="e.g. Executive Engineer has dispatched repair crew #4 with bitumen hot-mix. Work expected to complete by 8:00 PM."
              className="w-full text-sm p-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
              required
            />
            <p className="text-[11px] text-gray-400 mt-1.5 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              This response will appear with a verified Official Department badge on the citizen timeline.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Footer actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !replyText.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold bg-navy-800 hover:bg-navy-900 text-white disabled:opacity-50 transition-all shadow-xs"
            >
              <Send className="w-4 h-4 text-emerald-400" />
              <span>{submitting ? 'Dispatching...' : 'Dispatch Reply'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

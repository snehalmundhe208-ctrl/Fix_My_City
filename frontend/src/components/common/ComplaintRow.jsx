import React from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusPill } from './StatusPill';
import { Trash2, Truck, Waves, Lightbulb, Droplets, AlertCircle, ThumbsUp, MessageSquare, ChevronRight, MapPin } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { useAuth } from '../../context/AuthContext';

export const getCategoryIcon = (category) => {
  const cat = (category || "").toLowerCase();
  if (cat.includes('garbage')) return Trash2;
  if (cat.includes('road')) return Truck;
  if (cat.includes('drain')) return Waves;
  if (cat.includes('light')) return Lightbulb;
  if (cat.includes('water')) return Droplets;
  return AlertCircle;
};

export const getCategoryColor = (category) => {
  const cat = (category || "").toLowerCase();
  if (cat.includes('garbage')) return 'bg-status-pendingBg text-status-pendingText border-status-pendingBorder/50';
  if (cat.includes('road')) return 'bg-navy-50 text-navy-800 border-navy-200';
  if (cat.includes('drain')) return 'bg-status-progressBg text-status-progressText border-status-progressBorder/50';
  if (cat.includes('light')) return 'bg-status-pendingBg text-status-pendingText border-status-pendingBorder/50';
  if (cat.includes('water')) return 'bg-status-progressBg text-status-progressText border-status-progressBorder/50';
  return 'bg-portal-surfaceMuted text-portal-textSecondary border-portal-border';
};

export const ComplaintRow = ({ complaint, showActions = true, onSelect }) => {
  const navigate = useNavigate();
  const { toggleUpvote } = useCivic();
  const { isAuthenticated, isCitizen } = useAuth();
  const Icon = getCategoryIcon(complaint.category);
  const colorClass = getCategoryColor(complaint.category);

  const handleClick = () => {
    if (onSelect) {
      onSelect(complaint);
    } else {
      navigate(`/track?id=${complaint.id}`);
    }
  };

  const handleUpvote = async (e) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate('/login?redirect=/community');
      return;
    }
    if (!isCitizen) {
      alert('Only verified citizens can upvote community issues.');
      return;
    }
    try {
      await toggleUpvote(complaint.id);
    } catch (err) {
      alert(err.message || 'Unable to update upvote.');
    }
  };

  return (
    <div
      onClick={handleClick}
      className="group p-4 sm:p-5 hover:bg-portal-surfaceMuted/60 transition-colors border-b border-portal-border last:border-b-0 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div className={`w-10 h-10 rounded-portal flex items-center justify-center shrink-0 border ${colorClass}`}>
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-navy-800 bg-navy-50 border border-navy-200 px-2 py-0.5 rounded-[2px]">
              #{complaint.id}
            </span>
            <span className="text-xs font-semibold text-portal-textMuted">
              {complaint.category}
            </span>
            {complaint.isBreached && (
              <span className="status-breached">
                SLA Breached
              </span>
            )}
            {complaint.compensationCredited && (
              <span className="status-resolved">
                Compensated {complaint.compensationCredited.amount}
              </span>
            )}
          </div>
          <h4 className="text-sm sm:text-base font-semibold text-portal-text group-hover:text-navy-800 transition-colors mt-1 line-clamp-1">
            {complaint.title}
          </h4>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-portal-textMuted mt-1">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-navy-800 shrink-0" aria-hidden="true" />
              {complaint.ward}
            </span>
            <span aria-hidden="true">•</span>
            <span>{complaint.reportedAt || "Recently"}</span>
            {complaint.assignedOfficer && (
              <>
                <span className="hidden sm:inline" aria-hidden="true">•</span>
                <span className="hidden sm:inline text-portal-textSecondary">Officer: {complaint.assignedOfficer.name}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-portal-border">
        <StatusPill status={complaint.status} />

        {showActions && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUpvote}
              className={`flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-portal text-xs font-semibold border transition-colors ${
                complaint.hasUpvoted
                  ? 'bg-navy-800 text-white border-navy-800'
                  : 'bg-white text-portal-textSecondary border-portal-borderStrong hover:bg-portal-surfaceMuted'
              }`}
              title="Upvote this complaint"
            >
              <ThumbsUp className={`w-3.5 h-3.5 ${complaint.hasUpvoted ? 'text-white fill-white' : ''}`} aria-hidden="true" />
              <span>{complaint.upvotes || 0}</span>
            </button>

            <span className="flex items-center gap-1 text-xs text-portal-textMuted px-2 py-1">
              <MessageSquare className="w-3.5 h-3.5 text-portal-textMuted" aria-hidden="true" />
              <span>{complaint.commentsCount || (complaint.comments ? complaint.comments.length : 0)}</span>
            </span>

            <ChevronRight className="w-4 h-4 text-portal-textMuted group-hover:text-navy-800 transition-colors" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search, RefreshCw, UserCheck, Phone, MapPin, Calendar,
  ShieldCheck, AlertTriangle, Award, CheckCircle2, FileText,
  Clock, Truck, ChevronRight, Share2, Download
} from 'lucide-react';
import { Timeline } from '../components/common/Timeline';
import { StatusPill } from '../components/common/StatusPill';
import { Mascot } from '../components/common/Mascot';
import { PageHeader } from '../components/common/PageHeader';
import { ShareCardModal } from '../components/common/ShareCardModal';
import { getCategoryIcon } from '../components/common/ComplaintRow';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { escalationApi } from '../api/escalation';
import { formatUtcToKolkata } from '../utils/dateTime';

export const ComplaintTrackingPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { complaints, refreshComplaints, submitComplaintFeedback } = useCivic();
  const { currentUser, isAuthenticated } = useAuth();

  const queryId = searchParams.get('id') || (complaints[0]?.id || '');
  const isNew = searchParams.get('new') === 'true';

  const [inputTicketId, setInputTicketId] = useState(queryId);
  const [fetchedComplaint, setFetchedComplaint] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [escalationData, setEscalationData] = useState(null);
  const [appealDownloading, setAppealDownloading] = useState(false);
  const [appealError, setAppealError] = useState('');
  const [feedbackData, setFeedbackData] = useState(null);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  const listMatch = queryId
    ? complaints.find(c => c.id.toLowerCase() === queryId.toLowerCase())
    : complaints[0];
  const activeComplaint = fetchedComplaint && (!queryId || fetchedComplaint.id.toLowerCase() === queryId.toLowerCase())
    ? fetchedComplaint
    : listMatch;
  const CategoryIcon = getCategoryIcon(activeComplaint?.category);

  const isComplaintOwner = Boolean(
    isAuthenticated &&
    currentUser?.role === 'Citizen' &&
    activeComplaint?.citizenEmail &&
    currentUser?.email &&
    activeComplaint.citizenEmail.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
  );
  const canViewFeedback = Boolean(
    isAuthenticated && (currentUser?.role === 'Admin' || isComplaintOwner)
  );

  useEffect(() => {
    if (queryId) {
      setInputTicketId(queryId);
      apiClient.get(`/complaints/${encodeURIComponent(queryId)}`)
        .then((res) => setFetchedComplaint(res))
        .catch(() => setFetchedComplaint(null));
    }
  }, [queryId]);

  useEffect(() => {
    setAppealError('');
    if (!activeComplaint?.id) {
      setEscalationData(null);
      return;
    }
    let cancelled = false;
    escalationApi
      .getComplaintEscalation(activeComplaint.id)
      .then((res) => {
        if (!cancelled) setEscalationData(res || null);
      })
      .catch(() => {
        if (!cancelled) setEscalationData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeComplaint?.id]);

  const canDownloadAppealPack = Boolean(
    isAuthenticated &&
    (isComplaintOwner ||
      currentUser?.role === 'Admin' ||
      currentUser?.role === 'SuperAdmin' ||
      currentUser?.role === 'Auditor')
  );

  const handleDownloadAppealPack = async () => {
    if (!activeComplaint?.id || appealDownloading) return;
    setAppealDownloading(true);
    setAppealError('');
    try {
      await escalationApi.downloadAppealPack(activeComplaint.id);
    } catch (err) {
      setAppealError(err.message || 'Failed to download appeal pack.');
    } finally {
      setAppealDownloading(false);
    }
  };

  useEffect(() => {
    setFeedbackError(null);
    setFeedbackSuccess('');
    setFeedbackComment('');

    if (!activeComplaint?.id) {
      setFeedbackData(null);
      return;
    }

    if (activeComplaint.feedback) {
      setFeedbackData(activeComplaint.feedback);
      return;
    }

    if (!canViewFeedback) {
      setFeedbackData(null);
      return;
    }

    let cancelled = false;
    setFeedbackLoading(true);
    apiClient.get(`/complaints/${encodeURIComponent(activeComplaint.id)}/feedback`)
      .then((res) => {
        if (!cancelled) {
          setFeedbackData(res || null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedbackData(activeComplaint.feedback || null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFeedbackLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeComplaint?.id, activeComplaint?.feedback, canViewFeedback]);

  const handleSubmitFeedback = async (ratingValue) => {
    if (!activeComplaint?.id || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    setFeedbackError(null);
    setFeedbackSuccess('');
    try {
      const saved = await submitComplaintFeedback(activeComplaint.id, {
        rating: ratingValue,
        comment: feedbackComment
      });
      setFeedbackData(saved);
      setFeedbackComment('');
      setFeedbackSuccess('Thank you! Your feedback has been recorded.');
      setFetchedComplaint((prev) => (prev && prev.id === activeComplaint.id ? { ...prev, feedback: saved } : prev));
    } catch (err) {
      setFeedbackError(err.message || 'Failed to submit feedback.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleSearchTicket = (e) => {
    e.preventDefault();
    if (!inputTicketId.trim()) return;
    setSearchParams({ id: inputTicketId.trim().toUpperCase() });
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshComplaints();
      if (queryId) {
        const res = await apiClient.get(`/complaints/${encodeURIComponent(queryId)}`);
        setFetchedComplaint(res);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!activeComplaint) {
    return (
      <div className="portal-container py-6 space-y-6">
        <PageHeader
          title="Track Civic Grievance"
          subtitle="Enter a complaint ticket ID to inspect live stage-by-stage municipal resolution progress"
          breadcrumb={[{ label: 'Track Complaint' }]}
        />
        <div className="portal-card p-8 max-w-xl mx-auto text-center space-y-4">
          <p className="text-sm text-portal-textMuted">Enter a complaint ticket ID (e.g., CM-0001) to view status.</p>
          <form onSubmit={handleSearchTicket} className="flex flex-col sm:flex-row items-center gap-2 justify-center">
            <input
              type="text"
              value={inputTicketId}
              onChange={(e) => setInputTicketId(e.target.value)}
              placeholder="Enter ticket ID (e.g. CM-0001)"
              className="portal-input sm:w-64 text-sm"
            />
            <button
              type="submit"
              className="btn-primary min-h-[44px] w-full sm:w-auto"
            >
              Track
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Track Civic Grievance"
        subtitle="Enter ticket ID to inspect stage-by-stage municipal action and audit updates"
        breadcrumb={[{ label: 'Track Complaint' }]}
        rightContent={
          <form onSubmit={handleSearchTicket} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-portal-textMuted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={inputTicketId}
                onChange={(e) => setInputTicketId(e.target.value)}
                placeholder="e.g. CM-0001"
                className="w-full min-h-[40px] text-xs font-semibold pl-9 pr-3 py-2 rounded-input border border-portal-borderStrong focus:outline-none focus:border-navy-800 focus:ring-2 focus:ring-navy-800/20"
              />
            </div>
            <button
              type="submit"
              className="btn-primary min-h-[40px] text-xs shrink-0"
            >
              Track
            </button>
          </form>
        }
      />

      {isNew && (
        <div className="p-4 bg-status-resolvedBg border border-status-resolvedBorder rounded-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-status-resolvedText shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-status-resolvedText">Complaint #{activeComplaint.id} registered successfully!</p>
              <p className="text-xs text-status-resolvedText">You earned +15 civic reward points. A tracking confirmation has been recorded.</p>
            </div>
          </div>
          <Link to="/rewards" className="text-xs font-bold text-status-resolvedText underline shrink-0">
            View Rewards
          </Link>
        </div>
      )}

      {/* Main Grid: Left Card COMPLAINT DETAILS (~4 cols), Right TIMELINE (~8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Card: COMPLAINT DETAILS */}
        <div className="lg:col-span-4 portal-card p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-portal-textMuted uppercase tracking-wider">
                COMPLAINT DETAILS
              </span>
              <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2 py-0.5 rounded-[2px] border border-navy-200">
                #{activeComplaint.id}
              </span>
            </div>

            <div className="flex items-start gap-3 mt-2">
              <div className="w-10 h-10 rounded-portal bg-navy-50 text-navy-800 flex items-center justify-center shrink-0 border border-navy-200">
                <CategoryIcon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-bold text-portal-text text-sm sm:text-base leading-snug">
                  {activeComplaint.title}
                </h3>
                <span className="text-xs text-portal-textMuted font-medium">{activeComplaint.category}</span>
              </div>
            </div>
          </div>

          {/* Details Table Rows */}
          <div className="space-y-2.5 pt-3 border-t border-portal-border text-xs sm:text-sm">
            <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
              <span className="text-portal-textMuted font-medium">Status</span>
              <StatusPill status={activeComplaint.status} />
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
              <span className="text-portal-textMuted font-medium">Department</span>
              <span className="font-semibold text-portal-text text-right">{activeComplaint.department}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
              <span className="text-portal-textMuted font-medium">Reported On</span>
              <span className="font-semibold text-portal-text">
                {activeComplaint.reportedDate ? formatUtcToKolkata(activeComplaint.reportedDate) : activeComplaint.reportedAt}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
              <span className="text-portal-textMuted font-medium">Ward Jurisdiction</span>
              <span className="font-semibold text-portal-text">{activeComplaint.ward}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
              <span className="text-portal-textMuted font-medium">SLA Resolution Target</span>
              <span className="status-pending">
                {activeComplaint.slaDeadline ? formatUtcToKolkata(activeComplaint.slaDeadline) : "Within 48 Hours"}
              </span>
            </div>

            {activeComplaint.citizenEmail && (
              <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
                <span className="text-portal-textMuted font-medium">Registered Email</span>
                <span className="font-semibold text-portal-text">{activeComplaint.citizenEmail}</span>
              </div>
            )}

            {activeComplaint.contact && (
              <div className="flex items-center justify-between py-1.5 border-b border-portal-border">
                <span className="text-portal-textMuted font-medium">Contact Number</span>
                <span className="font-semibold text-portal-text">{activeComplaint.contact}</span>
              </div>
            )}
          </div>

          {/* Assigned Officer Tile */}
          <div className="p-3.5 bg-portal-surfaceMuted rounded-portal border border-portal-border space-y-2">
            <span className="text-xs font-bold text-portal-textMuted uppercase tracking-wider block">
              Assigned Field Officer
            </span>
            {activeComplaint.assignedOfficer ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-portal-text">{activeComplaint.assignedOfficer.name}</p>
                  <p className="text-xs text-portal-textMuted">{activeComplaint.assignedOfficer.designation}</p>
                </div>
                {activeComplaint.assignedOfficer.phone && (
                  <a
                    href={`tel:${activeComplaint.assignedOfficer.phone}`}
                    className="w-9 h-9 rounded-portal bg-navy-800 text-white flex items-center justify-center hover:bg-navy-700 transition-colors"
                    title="Call Officer"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-portal-textMuted italic">Officer assignment pending triage queue.</p>
            )}
          </div>

          {/* SLA Breach status */}
          {activeComplaint.isBreached && (
            <div className="p-3.5 bg-status-breachedBg rounded-portal border border-status-breachedBorder text-xs text-status-breachedText flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">Turnaround SLA Exceeded</p>
                <p className="text-xs">Flagged for priority administrative escalation under the municipal charter.</p>
              </div>
            </div>
          )}

          {/* Evidence photo if any */}
          {activeComplaint.imageUrl && (
            <div>
              <span className="text-xs font-bold text-portal-textMuted uppercase tracking-wider block mb-2">
                Attached Photo Proof
              </span>
              <div className="rounded-portal overflow-hidden border border-portal-border h-36 bg-portal-surfaceMuted">
                <img src={activeComplaint.imageUrl} alt="Proof" className="w-full h-full object-cover" />
              </div>
            </div>
          )}
        </div>

        {/* Right Main Panel: Title + Refresh Button + TIMELINE + Recent Updates */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-card border border-gray-200/90 shadow-card p-6 sm:p-8">
            <div className="flex items-center justify-between pb-6 border-b border-gray-100 mb-6 gap-3">
              <div className="flex items-center gap-3.5">
                {(activeComplaint.status === 'Resolved' || activeComplaint.status === 'Closed') && (
                  <div className="hidden sm:flex items-center justify-center w-14 h-14 rounded-xl bg-emerald-50 border border-emerald-200 shrink-0">
                    <Mascot mood="happy" className="w-12 h-12" />
                  </div>
                )}
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                    Complaint Tracking
                  </h1>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Live verification audit trail from registration to on-site clearance
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D8CCB9] bg-[#FAF6F0] hover:bg-[#E9DFD1] text-xs font-bold text-[#3D312A] shadow-sm transition-all"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>

                <button
                  type="button"
                  onClick={handleRefresh}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 shadow-sm transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-navy-800 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh Status</span>
                </button>
              </div>
            </div>

            {/* Escalated Outside Appeal Pack Banner */}
            {escalationData?.escalationStatus === 'Escalated Outside' && (
              <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-amber-950">
                        Escalated Outside Internal SLA Chain
                      </p>
                      <p className="text-xs text-amber-900 mt-0.5">
                        All internal escalation deadlines were exceeded. You can download a ready-to-submit PDF appeal pack with the full timeline, GPS location, and draft appeal letter.
                      </p>
                    </div>
                  </div>
                  {canDownloadAppealPack && (
                    <button
                      type="button"
                      disabled={appealDownloading}
                      onClick={handleDownloadAppealPack}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3D312A] text-[#FAF6F0] hover:bg-[#2B221D] text-xs font-bold shrink-0 disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      <span>{appealDownloading ? 'Generating PDF...' : 'Appeal pack download karein'}</span>
                    </button>
                  )}
                </div>
                {appealError && (
                  <p className="text-xs font-semibold text-red-700">{appealError}</p>
                )}
              </div>
            )}

            {/* Vertical Timeline with Green Check Circles */}
            <div className="py-2">
              <Timeline items={activeComplaint.timeline || []} />
            </div>

            {/* Satisfaction Rating / Citizen Sign-off */}
            <div className="mt-8 pt-6 border-t border-gray-100 bg-gray-50/70 p-4 rounded-xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-gray-900">Are you satisfied with this resolution?</p>
                  <p className="text-[11px] text-gray-500">Provide feedback to help rate the assigned ward team</p>
                </div>

                {feedbackLoading && (
                  <span className="text-xs text-gray-500 font-medium">Loading saved feedback...</span>
                )}
              </div>

              {feedbackError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {feedbackError}
                </div>
              )}

              {feedbackSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{feedbackSuccess}</span>
                </div>
              )}

              {!feedbackLoading && feedbackData ? (
                <div className="bg-white border border-emerald-200 rounded-lg p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className={`text-xs font-bold flex items-center gap-1.5 ${
                      feedbackData.rating >= 4 ? 'text-emerald-700' : 'text-amber-700'
                    }`}>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {feedbackData.rating >= 4 ? '👍 Satisfied' : '👎 Needs Attention'} ({feedbackData.rating}/5)
                      </span>
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Submitted {feedbackData.createdAt ? formatUtcToKolkata(feedbackData.createdAt) : ''}
                    </span>
                  </div>
                  {feedbackData.comment && (
                    <p className="text-xs text-gray-700 bg-gray-50 px-2.5 py-2 rounded border border-gray-100">
                      “{feedbackData.comment}”
                    </p>
                  )}
                </div>
              ) : !feedbackLoading && activeComplaint.status !== 'Resolved' && activeComplaint.status !== 'Closed' ? (
                <p className="text-xs text-gray-500 italic">
                  Feedback will be unlocked once this complaint is marked as Resolved.
                </p>
              ) : !feedbackLoading && !isAuthenticated ? (
                <p className="text-xs text-gray-600">
                  Please <Link to="/login" className="text-navy-800 font-bold underline">log in</Link> as the reporting citizen to submit feedback.
                </p>
              ) : !feedbackLoading && !isComplaintOwner ? (
                <p className="text-xs text-gray-500 italic">
                  Only the citizen who submitted this complaint can rate the resolution.
                </p>
              ) : !feedbackLoading ? (
                <div className="space-y-3">
                  <textarea
                    rows={2}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    disabled={feedbackSubmitting}
                    placeholder="Optional comment about the resolution quality..."
                    className="w-full text-xs p-2.5 rounded-lg border border-gray-300 bg-white focus:outline-none focus:border-navy-800 focus:ring-2 focus:ring-navy-800/20 disabled:opacity-60"
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      disabled={feedbackSubmitting}
                      onClick={() => handleSubmitFeedback(5)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100 transition-colors disabled:opacity-50"
                    >
                      {feedbackSubmitting ? 'Saving...' : '👍 Satisfied'}
                    </button>
                    <button
                      type="button"
                      disabled={feedbackSubmitting}
                      onClick={() => handleSubmitFeedback(1)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-bold hover:bg-red-100 transition-colors disabled:opacity-50"
                    >
                      {feedbackSubmitting ? 'Saving...' : '👎 Needs Attention'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Below: Recent Updates list */}
          <div className="bg-white rounded-card border border-gray-200/90 shadow-card p-6">
            <h3 className="text-base font-bold text-gray-900 pb-3 border-b border-gray-100 mb-4">
              Recent Updates & Field Logs
            </h3>

            <div className="space-y-3">
              {(activeComplaint.updates || []).map((up, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50/70 border border-gray-100">
                  <div className="w-7 h-7 rounded-full bg-navy-100 text-navy-800 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="text-xs sm:text-sm font-semibold text-gray-900">{up.title}</p>
                    <span className="text-xs text-gray-400 shrink-0">{up.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <ShareCardModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        complaint={activeComplaint}
      />
    </div>
  );
};

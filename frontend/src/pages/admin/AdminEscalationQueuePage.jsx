import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  History,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { useAuth } from '../../context/AuthContext';
import { escalationApi } from '../../api/escalation';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusPill } from '../../components/common/StatusPill';

const formatCountdown = (isoDeadline, status, escalationStatus) => {
  if (status === 'Resolved' || status === 'Closed') return 'Completed';
  if (escalationStatus === 'Paused') return 'Paused';
  if (escalationStatus === 'Escalated Outside') return 'Escalated Outside';
  if (!isoDeadline) return 'No deadline';
  const diffMs = new Date(isoDeadline).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return 'No deadline';
  if (diffMs <= 0) {
    const mins = Math.floor(Math.abs(diffMs) / 60000);
    if (mins < 60) return `Overdue by ${mins}m`;
    const hrs = Math.floor(mins / 60);
    return `Overdue by ${hrs}h ${mins % 60}m`;
  }
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m left`;
};

const isOverdueRow = (c) => {
  if (c.status === 'Resolved' || c.status === 'Closed') return false;
  if (c.escalationStatus === 'Escalated Outside') return true;
  if (c.escalationStatus === 'Paused' || !c.levelDeadline) return false;
  return new Date(c.levelDeadline).getTime() <= Date.now();
};

export const AdminEscalationQueuePage = () => {
  const { complaints, refreshComplaints } = useCivic();
  const { isSuperAdmin, isAuditor } = useAuth();

  const [levelTab, setLevelTab] = useState('All');
  const [sortByRisk, setSortByRisk] = useState(false);
  const [riskScores, setRiskScores] = useState({});
  const [riskModal, setRiskModal] = useState(null);
  const [levels, setLevels] = useState([]);
  const [historyModal, setHistoryModal] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [pauseTarget, setPauseTarget] = useState(null);
  const [pauseReason, setPauseReason] = useState('');
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolveNotes, setResolveNotes] = useState('');
  const [resolveFile, setResolveFile] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    escalationApi.getLevels().then(setLevels).catch(() => {});
    escalationApi
      .getRiskScores()
      .then((res) => setRiskScores(res?.scores || {}))
      .catch(() => setRiskScores({}));
    const timer = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const filteredComplaints = useMemo(() => {
    const base = (complaints || []).filter((c) => {
      if (levelTab === 'All') return true;
      if (levelTab === 'Outside') return c.escalationStatus === 'Escalated Outside';
      return Number(c.currentLevel || 1) === Number(levelTab) && c.escalationStatus !== 'Escalated Outside';
    });
    if (!sortByRisk) return base;
    return [...base].sort((a, b) => (riskScores[b.id]?.risk ?? -1) - (riskScores[a.id]?.risk ?? -1));
  }, [complaints, levelTab, sortByRisk, riskScores]);

  const openRiskDetail = async (c) => {
    try {
      const detail = await escalationApi.getComplaintRisk(c.id);
      setRiskModal({ complaint: c, detail });
    } catch (err) {
      setActionError(err.message || 'Risk model unavailable.');
    }
  };

  const openHistory = async (c) => {
    setHistoryLoading(true);
    setHistoryModal({ complaint: c, data: null });
    try {
      const data = await escalationApi.getComplaintEscalation(c.id);
      setHistoryModal({ complaint: c, data });
    } catch (err) {
      setActionError(err.message || 'Failed to load escalation history.');
      setHistoryModal(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleManualEscalate = async (c) => {
    setActionBusy(true);
    setActionError('');
    try {
      await escalationApi.manualEscalate(c.id, 'Manually escalated from Escalation Queue');
      await refreshComplaints();
    } catch (err) {
      setActionError(err.message || 'Escalation failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePauseSubmit = async (e) => {
    e.preventDefault();
    if (!pauseTarget || !pauseReason.trim()) return;
    setActionBusy(true);
    setActionError('');
    try {
      await escalationApi.needMoreInfo(pauseTarget.id, pauseReason.trim());
      setPauseTarget(null);
      setPauseReason('');
      await refreshComplaints();
    } catch (err) {
      setActionError(err.message || 'Failed to pause escalation clock.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!resolveTarget || !resolveNotes.trim() || !resolveFile) {
      setActionError('Both an "after" photo and officer resolution note are required.');
      return;
    }
    setActionBusy(true);
    setActionError('');
    try {
      const fd = new FormData();
      fd.append('notes', resolveNotes.trim());
      fd.append('after_photo', resolveFile);
      await escalationApi.resolveWithProof(resolveTarget.id, fd);
      setResolveTarget(null);
      setResolveNotes('');
      setResolveFile(null);
      await refreshComplaints();
    } catch (err) {
      setActionError(err.message || 'Failed to resolve complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Escalation Queue"
        subtitle="Level-wise grievance queue, live SLA deadline countdowns, and escalation history"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Escalation Queue' }]}
        rightContent={
          <button type="button" onClick={refreshComplaints} className="btn-secondary text-xs min-h-[40px]">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Queue</span>
          </button>
        }
      />

      {actionError && (
        <div className="p-3.5 rounded-[12px] bg-[#F3E2DF] border border-[#C79B95] text-xs text-[#7D342C] flex items-center justify-between">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="font-bold underline">Dismiss</button>
        </div>
      )}

      {/* Level-wise Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setLevelTab('All')}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
            levelTab === 'All' ? 'bg-[#3D312A] text-[#FAF6F0] border-[#3D312A]' : 'bg-[#FAF6F0] text-[#4A3F35] border-[#D8CCB9]'
          }`}
        >
          All Levels ({complaints.length})
        </button>
        {(levels.length > 0 ? levels : [{ levelNo: 1, designation: 'Ward Officer' }, { levelNo: 2, designation: 'Department Head' }, { levelNo: 3, designation: 'Assistant Commissioner' }, { levelNo: 4, designation: 'Commissioner' }]).map((lvl) => (
          <button
            key={lvl.levelNo}
            type="button"
            onClick={() => setLevelTab(String(lvl.levelNo))}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
              levelTab === String(lvl.levelNo)
                ? 'bg-[#3D312A] text-[#FAF6F0] border-[#3D312A]'
                : 'bg-[#FAF6F0] text-[#4A3F35] border-[#D8CCB9]'
            }`}
          >
            L{lvl.levelNo}: {lvl.designation}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setLevelTab('Outside')}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
            levelTab === 'Outside' ? 'bg-[#9E473D] text-[#FAF6F0] border-[#9E473D]' : 'bg-[#F3E2DF] text-[#7D342C] border-[#C79B95]'
          }`}
        >
          Escalated Outside
        </button>

        <button
          type="button"
          onClick={() => setSortByRisk((prev) => !prev)}
          className={`ml-auto px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
            sortByRisk
              ? 'bg-[#9E473D] text-[#FAF6F0] border-[#9E473D]'
              : 'bg-[#FAF6F0] text-[#3D312A] border-[#D8CCB9] hover:bg-[#E9DFD1]'
          }`}
        >
          {sortByRisk ? 'Sorted: Highest Risk First' : 'Sort by Breach Risk'}
        </button>
      </div>

      {/* Queue Table */}
      <div className="portal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#E9DFD1] text-[#4A3F35] border-b border-[#D8CCB9] text-xs font-semibold">
                <th className="py-3 px-4 whitespace-nowrap">Ticket</th>
                <th className="py-3 px-4">Issue &amp; Ward</th>
                <th className="py-3 px-4 whitespace-nowrap">Level</th>
                <th className="py-3 px-4 whitespace-nowrap">Breach Risk</th>
                <th className="py-3 px-4 whitespace-nowrap">Countdown</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8CCB9]/70">
              {filteredComplaints.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#6B5D52]">
                    No complaints in this escalation level.
                  </td>
                </tr>
              ) : (
                filteredComplaints.map((c) => {
                  const overdue = isOverdueRow(c);
                  const countdownText = formatCountdown(c.levelDeadline, c.status, c.escalationStatus);
                  const riskInfo = riskScores[c.id];
                  const riskBadgeClass =
                    riskInfo?.band === 'High'
                      ? 'bg-[#F3E2DF] text-[#7D342C] border-[#C79B95]'
                      : riskInfo?.band === 'Medium'
                        ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40'
                        : 'bg-[#E6ECE4] text-[#3A543E] border-[#9BB29E]';
                  return (
                    <tr key={c.id} className={overdue ? 'bg-[#F3E2DF]/45' : 'hover:bg-[#E9DFD1]/35'}>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#2B211B] whitespace-nowrap">
                        #{c.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#2B211B] line-clamp-1">{c.title}</p>
                        <p className="text-xs text-[#6B5D52]">{c.category} • {c.ward}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E9DFD1] text-[#3D312A] border border-[#D8CCB9]">
                          L{c.currentLevel || 1} ({c.escalationStatus || 'Active'})
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {riskInfo ? (
                          <button
                            type="button"
                            onClick={() => openRiskDetail(c)}
                            title="Click to inspect top risk factors"
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${riskBadgeClass}`}
                          >
                            <span>{riskInfo.band}</span>
                            <span className="tabular-nums">({Math.round(riskInfo.risk * 100)}%)</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#6B5D52]">&mdash;</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold ${overdue ? 'text-[#9E473D]' : 'text-[#4A3F35]'}`}>
                          {overdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          <span>{countdownText}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusPill status={c.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openHistory(c)}
                            className="px-3 py-1 rounded-full bg-[#FAF6F0] border border-[#D8CCB9] text-xs font-semibold text-[#3D312A] hover:bg-[#E9DFD1] inline-flex items-center gap-1"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>History</span>
                          </button>

                          {!isAuditor && c.status !== 'Resolved' && c.status !== 'Closed' && (
                            <>
                              <button
                                type="button"
                                disabled={actionBusy || c.escalationStatus === 'Paused'}
                                onClick={() => {
                                  setPauseTarget(c);
                                  setPauseReason('');
                                }}
                                className="px-3 py-1 rounded-full bg-[#F2E7D5] border border-[#CBB28C] text-xs font-semibold text-[#6E5233] hover:bg-[#E5D5BC] inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>Need Info</span>
                              </button>

                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() => {
                                  setResolveTarget(c);
                                  setResolveNotes('');
                                  setResolveFile(null);
                                }}
                                className="px-3 py-1 rounded-full bg-[#E6ECE4] border border-[#9BB29E] text-xs font-semibold text-[#3A543E] hover:bg-[#D7E3D4] inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Resolve</span>
                              </button>

                              {isSuperAdmin && c.escalationStatus !== 'Escalated Outside' && (
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => handleManualEscalate(c)}
                                  className="px-3 py-1 rounded-full bg-[#3D312A] text-[#FAF6F0] text-xs font-semibold hover:bg-[#4A3F35] inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                  <span>Escalate</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] rounded-[20px] max-w-lg w-full p-6 border border-[#D8CCB9] shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB9]">
              <div>
                <h3 className="text-base font-bold text-[#2B211B]">Escalation History • #{historyModal.complaint.id}</h3>
                <p className="text-xs text-[#6B5D52]">{historyModal.complaint.title}</p>
              </div>
              <button type="button" onClick={() => setHistoryModal(null)} className="p-1.5 rounded-full hover:bg-[#E9DFD1]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {historyLoading || !historyModal.data ? (
              <p className="text-xs text-[#6B5D52] py-6 text-center">Loading escalation history...</p>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                <div className="p-3 rounded-[12px] bg-[#E9DFD1] border border-[#D8CCB9] text-xs flex items-center justify-between">
                  <span>
                    Current: <strong>L{historyModal.data.currentLevel} ({historyModal.data.designation})</strong>
                  </span>
                  <span className="font-semibold">{historyModal.data.escalationStatus}</span>
                </div>
                {historyModal.data.externalAppealUrl && (
                  <div className="p-3 rounded-[12px] bg-[#F3E2DF] border border-[#C79B95] text-xs text-[#7D342C]">
                    Escalated Outside. External Appeal Portal:{' '}
                    <a href={historyModal.data.externalAppealUrl} target="_blank" rel="noreferrer" className="underline font-bold">
                      {historyModal.data.externalAppealUrl}
                    </a>
                  </div>
                )}
                {historyModal.data.history.length === 0 ? (
                  <p className="text-xs text-[#6B5D52] text-center py-4">No escalations triggered yet for this ticket.</p>
                ) : (
                  historyModal.data.history.map((h) => (
                    <div key={h.id} className="p-3 rounded-[12px] bg-[#F3ECE2] border border-[#D8CCB9] text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-[#2B211B]">
                        <span>L{h.fromLevel} → L{h.toLevel} ({h.triggeredBy})</span>
                        <span className="font-mono text-[11px] text-[#6B5D52]">{h.at}</span>
                      </div>
                      <p className="text-[#4A3F35]">{h.reason}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Need More Info (Pause) Modal */}
      {pauseTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] rounded-[20px] max-w-md w-full p-6 border border-[#D8CCB9] shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB9]">
              <h3 className="text-base font-bold text-[#2B211B]">Pause SLA — Need More Info</h3>
              <button type="button" onClick={() => setPauseTarget(null)} className="p-1.5 rounded-full hover:bg-[#E9DFD1]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePauseSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-[#4A3F35]">
                The SLA clock for <strong>#{pauseTarget.id}</strong> will pause until the citizen replies with details.
              </p>
              <textarea
                rows={3}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="Specify what additional information is needed..."
                className="portal-input text-xs"
                required
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPauseTarget(null)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={actionBusy} className="btn-primary text-xs">Pause Clock</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve with After Photo + Note Modal */}
      {resolveTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] rounded-[20px] max-w-md w-full p-6 border border-[#D8CCB9] shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#D8CCB9]">
              <h3 className="text-base font-bold text-[#2B211B]">Resolve with Proof • #{resolveTarget.id}</h3>
              <button type="button" onClick={() => setResolveTarget(null)} className="p-1.5 rounded-full hover:bg-[#E9DFD1]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResolveSubmit} className="mt-4 space-y-4">
              <div>
                <label className="portal-label">After Photo (Required)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setResolveFile(e.target.files?.[0] || null)}
                  className="portal-input text-xs py-2"
                  required
                />
              </div>
              <div>
                <label className="portal-label">Officer Resolution Note (Required)</label>
                <textarea
                  rows={3}
                  value={resolveNotes}
                  onChange={(e) => setResolveNotes(e.target.value)}
                  placeholder="Describe the repair/resolution completed..."
                  className="portal-input text-xs"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setResolveTarget(null)} className="btn-secondary text-xs">Cancel</button>
                <button type="submit" disabled={actionBusy} className="btn-primary text-xs">Mark Resolved</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Risk Explanation Modal */}
      {riskModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8CCB9] pb-3">
              <h3 className="text-sm font-extrabold text-[#2B211B]">
                Breach Risk Breakdown &mdash; #{riskModal.complaint.id}
              </h3>
              <button
                type="button"
                onClick={() => setRiskModal(null)}
                className="p-1 rounded hover:bg-[#E9DFD1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between bg-[#F3ECE2] border border-[#D8CCB9] rounded-lg p-3">
              <span className="text-xs font-bold text-[#4A3F35]">Predicted Breach Probability</span>
              <span className="text-base font-extrabold text-[#2B211B]">
                {riskModal.detail.band} ({Math.round(riskModal.detail.risk * 100)}%)
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#6B5D52] uppercase tracking-wider">Top 3 Contributing Factors</p>
              {(riskModal.detail.top_factors || []).map((f, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-[#F3ECE2] border border-[#D8CCB9] text-xs font-semibold text-[#2B211B]">
                  {i + 1}. {f.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

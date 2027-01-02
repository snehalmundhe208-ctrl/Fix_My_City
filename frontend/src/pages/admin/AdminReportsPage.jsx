import React, { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, CheckCircle, Clock, AlertTriangle, Sparkles } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { apiClient } from '../../api/client';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminReportsPage = () => {
  const { stats, complaints } = useCivic();
  const [aiAccuracy, setAiAccuracy] = useState(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiLoadError, setAiLoadError] = useState(false);

  useEffect(() => {
    let mounted = true;
    setAiLoading(true);
    setAiLoadError(false);
    apiClient.get('/admin/ai/accuracy', { timeoutMs: 10000 })
      .then((res) => {
        if (mounted) {
          setAiAccuracy(res || null);
          setAiLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setAiAccuracy(null);
          setAiLoadError(true);
          setAiLoading(false);
        }
      });
    return () => { mounted = false; };
  }, []);

  const total = stats.total || complaints.length;
  const resolved = stats.resolved || 0;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 100;

  const slaWindowHours = complaints
    .map((c) => {
      if (!c.reportedDate || !c.slaDeadline) return null;
      const diffHrs = (new Date(c.slaDeadline).getTime() - new Date(c.reportedDate).getTime()) / 3600000;
      return Number.isFinite(diffHrs) && diffHrs > 0 ? diffHrs : null;
    })
    .filter((v) => v !== null);
  const avgSlaTarget = slaWindowHours.length > 0
    ? `${(slaWindowHours.reduce((a, b) => a + b, 0) / slaWindowHours.length).toFixed(1)} hrs`
    : 'N/A';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Civic Redressal Analytics & SLA Reports"
        subtitle="Statutory compliance reports across all Municipal Wards"
        breadcrumb={[{ label: 'Admin', to: '/admin' }, { label: 'Reports' }]}
        rightContent={
          <span className="text-xs font-bold px-3 py-1.5 bg-navy-50 text-navy-800 border border-navy-200 rounded-[2px]">
            Monthly Redressal Audit
          </span>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase">Resolution Success Rate</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-600">{resolutionRate}%</p>
          <p className="text-xs text-gray-500 mt-1">Target benchmark: 85% statutory rate</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase">Avg SLA Window</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-3xl font-extrabold text-navy-900">{avgSlaTarget}</p>
          <p className="text-xs text-gray-500 mt-1">Calculated from live ticket SLA deadlines</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase">SLA Delay Rate</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-amber-600">{100 - resolutionRate}%</p>
          <p className="text-xs text-gray-500 mt-1">Eligible for statutory DBT credit</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-400 uppercase">AI Suggestion Accuracy</span>
            <Sparkles className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-3xl font-extrabold text-indigo-600">
            {aiLoading
              ? '...'
              : aiAccuracy
                ? (aiAccuracy.totalReviewed > 0 ? `${aiAccuracy.accuracyPercent}%` : '0%')
                : '—'}
          </p>
          {aiAccuracy ? (
            <div className="mt-2 space-y-1 text-xs text-gray-600">
              <p>
                Accepted: <span className="font-bold text-emerald-700">{aiAccuracy.acceptedCount}</span>{' '}
                • Rejected: <span className="font-bold text-rose-600">{aiAccuracy.rejectedCount}</span>
              </p>
              <p className="text-gray-500">
                Total suggestions: <span className="font-semibold text-gray-700">{aiAccuracy.totalSuggestions}</span>{' '}
                ({aiAccuracy.totalReviewed} reviewed)
              </p>
            </div>
          ) : (
            <p className="text-xs text-gray-500 mt-1">
              {aiLoading
                ? 'Loading AI acceptance telemetry...'
                : aiLoadError
                  ? 'Unable to load AI acceptance telemetry.'
                  : 'No AI decisions recorded yet.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

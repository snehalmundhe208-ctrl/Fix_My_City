import React from 'react';
import { BarChart3, TrendingUp, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { PageHeader } from '../../components/common/PageHeader';

export const AdminReportsPage = () => {
  const { stats, complaints } = useCivic();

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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
      </div>
    </div>
  );
};

import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Filter,
  Building2,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { escalationApi } from '../api/escalation';

export const TransparencyPage = () => {
  const [ward, setWard] = useState('All');
  const [department, setDepartment] = useState('All');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('ward');

  const fetchTransparency = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await escalationApi.getPublicTransparency({ ward, department });
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load public transparency metrics.');
    } finally {
      setLoading(false);
    }
  }, [ward, department]);

  useEffect(() => {
    fetchTransparency();
  }, [fetchTransparency]);

  const summary = data?.summary || { total: 0, open: 0, resolved: 0, overdue: 0, escalatedOutside: 0 };
  const ageingBuckets = data?.ageingBuckets || [];
  const stuckByLevel = data?.stuckByLevel || [];
  const byWard = data?.byWard || [];
  const byDepartment = data?.byDepartment || [];
  const wards = data?.filters?.wards || [];
  const departments = data?.filters?.departments || [];

  const maxAgeing = Math.max(1, ...ageingBuckets.map((b) => b.count || 0));
  const maxStuck = Math.max(1, ...stuckByLevel.map((s) => s.count || 0));

  return (
    <div className="bg-[#F3ECE2] min-h-screen py-6 md:py-10 px-4 md:px-8">
      <div className="max-w-6xl mx-auto">
        <PageHeader
          title="Public Civic Transparency"
          subtitle="Live aggregate grievance metrics by ward, department, pending age, and escalation level. No personal data is exposed."
          breadcrumb={[{ label: 'Transparency' }]}
          rightContent={
            <button
              type="button"
              onClick={fetchTransparency}
              disabled={loading}
              className="btn-secondary flex items-center gap-2 text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          }
        />

        {/* Privacy & Filter Bar */}
        <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4 md:p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-[#4A3F35]">
            <ShieldCheck className="w-4 h-4 text-[#046A38] shrink-0" />
            <span>
              Aggregate civic accountability view &mdash; citizen &amp; officer identities are strictly redacted.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#3D312A]">
              <Filter className="w-3.5 h-3.5 text-[#6B5D52]" />
              Filters:
            </div>
            <select
              aria-label="Filter by Ward"
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#D8CCB9] bg-[#F3ECE2] text-xs font-semibold text-[#3D312A] focus:outline-none focus:ring-2 focus:ring-[#3D312A]"
            >
              <option value="All">All Wards</option>
              {wards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#D8CCB9] bg-[#F3ECE2] text-xs font-semibold text-[#3D312A] focus:outline-none focus:ring-2 focus:ring-[#3D312A]"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {(ward !== 'All' || department !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setWard('All');
                  setDepartment('All');
                }}
                className="text-xs font-bold text-[#9A3412] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 mb-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-red-800 font-semibold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchTransparency}
              className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && !data ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-5 animate-pulse">
                <div className="h-3 w-20 bg-[#E9DFD1] rounded mb-3" />
                <div className="h-7 w-14 bg-[#E9DFD1] rounded" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B5D52] mb-1">
                  <span>Total Complaints</span>
                  <BarChart3 className="w-4 h-4 text-[#3D312A]" />
                </div>
                <p className="text-2xl font-extrabold text-[#3D312A]">{summary.total}</p>
              </div>

              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B5D52] mb-1">
                  <span>Open / Pending</span>
                  <Clock className="w-4 h-4 text-[#B45309]" />
                </div>
                <p className="text-2xl font-extrabold text-[#B45309]">{summary.open}</p>
              </div>

              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B5D52] mb-1">
                  <span>Resolved</span>
                  <CheckCircle2 className="w-4 h-4 text-[#046A38]" />
                </div>
                <p className="text-2xl font-extrabold text-[#046A38]">{summary.resolved}</p>
              </div>

              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B5D52] mb-1">
                  <span>Overdue (SLA)</span>
                  <AlertTriangle className="w-4 h-4 text-red-700" />
                </div>
                <p className="text-2xl font-extrabold text-red-700">{summary.overdue}</p>
              </div>

              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-4 col-span-2 md:col-span-1">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B5D52] mb-1">
                  <span>Escalated Outside</span>
                  <ExternalLink className="w-4 h-4 text-[#9A3412]" />
                </div>
                <p className="text-2xl font-extrabold text-[#9A3412]">{summary.escalatedOutside}</p>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Ageing Buckets Chart */}
              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-5 md:p-6">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#3D312A] mb-1">
                  Pending Complaint Ageing
                </h2>
                <p className="text-xs text-[#6B5D52] mb-5">
                  Distribution of currently open grievances by days since submission
                </p>

                <div className="space-y-4">
                  {ageingBuckets.map((b) => {
                    const pct = Math.round(((b.count || 0) / maxAgeing) * 100);
                    const barColor =
                      b.bucket === '15+'
                        ? 'bg-red-700'
                        : b.bucket === '8-14'
                        ? 'bg-[#B45309]'
                        : b.bucket === '4-7'
                        ? 'bg-[#8C6D46]'
                        : 'bg-[#3D312A]';
                    return (
                      <div key={b.bucket}>
                        <div className="flex items-center justify-between text-xs font-bold text-[#3D312A] mb-1.5">
                          <span>{b.label}</span>
                          <span>{b.count} open</span>
                        </div>
                        <div className="w-full h-3 bg-[#E9DFD1] rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                            style={{ width: `${b.count > 0 ? Math.max(pct, 6) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stuck by Escalation Level Chart */}
              <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl p-5 md:p-6">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#3D312A] mb-1">
                  Open Cases by Escalation Level
                </h2>
                <p className="text-xs text-[#6B5D52] mb-5">
                  Active complaints currently held at each municipal authority tier
                </p>

                <div className="space-y-4">
                  {stuckByLevel.length === 0 ? (
                    <p className="text-xs text-[#6B5D52]">No escalation level data configured.</p>
                  ) : (
                    stuckByLevel.map((lvl) => {
                      const pct = Math.round(((lvl.count || 0) / maxStuck) * 100);
                      return (
                        <div key={lvl.levelNo}>
                          <div className="flex items-center justify-between text-xs font-bold text-[#3D312A] mb-1.5">
                            <span>
                              L{lvl.levelNo} &mdash; {lvl.designation}
                            </span>
                            <span>{lvl.count} open</span>
                          </div>
                          <div className="w-full h-3 bg-[#E9DFD1] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#3D312A] rounded-full transition-all duration-300"
                              style={{ width: `${lvl.count > 0 ? Math.max(pct, 6) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Breakdown Tables */}
            <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#D8CCB9] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#3D312A]">
                    Ward &amp; Department Breakdown
                  </h2>
                  <p className="text-xs text-[#6B5D52]">
                    Comparative SLA performance across civic jurisdictions
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-[#D8CCB9] bg-[#F3ECE2] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('ward')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      activeTab === 'ward'
                        ? 'bg-[#3D312A] text-[#FAF6F0]'
                        : 'text-[#4A3F35] hover:text-[#3D312A]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    By Ward ({byWard.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('department')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      activeTab === 'department'
                        ? 'bg-[#3D312A] text-[#FAF6F0]'
                        : 'text-[#4A3F35] hover:text-[#3D312A]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    By Department ({byDepartment.length})
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#EFE6D8] border-b border-[#D8CCB9] text-[11px] font-bold uppercase tracking-wider text-[#4A3F35]">
                      <th className="py-3 px-5">{activeTab === 'ward' ? 'Ward' : 'Department'}</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4 text-right">Open</th>
                      <th className="py-3 px-4 text-right">Resolved</th>
                      <th className="py-3 px-4 text-right">Overdue</th>
                      <th className="py-3 px-5 text-right">Escalated Outside</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9DFD1] text-sm">
                    {(activeTab === 'ward' ? byWard : byDepartment).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-[#6B5D52]">
                          No complaints match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      (activeTab === 'ward' ? byWard : byDepartment).map((row) => {
                        const label = activeTab === 'ward' ? row.ward : row.department;
                        return (
                          <tr key={label} className="hover:bg-[#F3ECE2]/60 transition-colors">
                            <td className="py-3 px-5 font-bold text-[#3D312A]">{label}</td>
                            <td className="py-3 px-4 text-right font-semibold text-[#4A3F35]">{row.total}</td>
                            <td className="py-3 px-4 text-right font-semibold text-[#B45309]">{row.open}</td>
                            <td className="py-3 px-4 text-right font-semibold text-[#046A38]">{row.resolved}</td>
                            <td className="py-3 px-4 text-right font-bold text-red-700">{row.overdue}</td>
                            <td className="py-3 px-5 text-right font-bold text-[#9A3412]">
                              {row.escalatedOutside}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

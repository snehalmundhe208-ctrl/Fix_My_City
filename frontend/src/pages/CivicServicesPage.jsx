import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Truck, Waves, Lightbulb, Droplets, ArrowRight, ShieldCheck, Clock, FileCheck, AlertCircle } from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { PageHeader } from '../components/common/PageHeader';

export const CivicServicesPage = () => {
  const { portalContent, loading, error, refreshComplaints } = useCivic();
  const serviceCategories = portalContent?.categories || [];

  const getCategoryIcon = (id) => {
    switch (id) {
      case 'garbage': return Trash2;
      case 'roads': return Truck;
      case 'drainage': return Waves;
      case 'streetlights': return Lightbulb;
      case 'water': return Droplets;
      default: return FileCheck;
    }
  };

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Civic Services Directory"
        subtitle="Explore public grievance redressal categories, statutory resolution deadlines, and direct reporting channels"
        breadcrumb={[{ label: 'Civic Services' }]}
      />

      {error && (
        <div className="p-4 bg-status-breachedBg border border-status-breachedBorder rounded-card text-sm text-status-breachedText flex items-center justify-between gap-3">
          <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />{error}</span>
          <button type="button" onClick={refreshComplaints} className="btn-danger text-xs shrink-0">Retry</button>
        </div>
      )}

      {loading && serviceCategories.length === 0 ? (
        <div className="p-12 text-center text-portal-textMuted text-sm portal-card">
          Loading civic services from database...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {serviceCategories.map((cat) => {
            const Icon = getCategoryIcon(cat.id);
            return (
              <div
                key={cat.id}
                className="portal-card p-6 flex flex-col justify-between hover:border-navy-800 transition-colors"
              >
                <div>
                  <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>

                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-base sm:text-lg font-bold text-portal-text">{cat.name}</h3>
                    <span className="text-xs font-bold text-navy-800 bg-navy-50 px-2.5 py-0.5 rounded-[2px] border border-navy-200 shrink-0">
                      {cat.slaHours}h SLA
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
                    {cat.desc}
                  </p>

                  <div className="mt-4 pt-3 border-t border-portal-border space-y-1.5 text-xs text-portal-textMuted">
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-portal-saffron shrink-0" aria-hidden="true" />
                      <span>Inspection target: within 4 hours</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-navy-800 shrink-0" aria-hidden="true" />
                      <span>Compensation eligible if breached</span>
                    </p>
                  </div>
                </div>

                <Link
                  to={`/report?cat=${cat.id}`}
                  className="btn-primary w-full min-h-[44px] mt-5"
                >
                  <span>Report {cat.name} Issue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

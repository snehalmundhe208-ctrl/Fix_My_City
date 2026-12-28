import React from 'react';
import { Building2, ShieldCheck, Award } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { ApplicationsSection } from '../components/common/ApplicationsSection';

export const AboutUsPage = () => {
  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="About FixMyCity Portal"
        subtitle="Citizen Civic Charter, SLA commitments, and transparent neighborhood grievance redressal"
        breadcrumb={[{ label: 'About Us' }]}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="portal-card p-6">
          <div className="w-10 h-10 rounded-portal bg-navy-800 text-white flex items-center justify-center mb-3">
            <Building2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="font-bold text-portal-text text-base mb-1">Direct Field Triage</h3>
          <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
            Eliminates traditional bureaucratic gatekeeping. Complaints are automatically geo-routed directly to the designated Ward Junior Engineer.
          </p>
        </div>

        <div className="portal-card p-6">
          <div className="w-10 h-10 rounded-portal bg-navy-800 text-white flex items-center justify-center mb-3">
            <ShieldCheck className="w-5 h-5 text-portal-saffron" aria-hidden="true" />
          </div>
          <h3 className="font-bold text-portal-text text-base mb-1">SLA Escalation Guarantee</h3>
          <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
            Every category has a binding SLA (12 to 48 hours). When an issue is delayed, our system flags the SLA breach for immediate escalation.
          </p>
        </div>

        <div className="portal-card p-6">
          <div className="w-10 h-10 rounded-portal bg-portal-saffron text-navy-950 flex items-center justify-center mb-3">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="font-bold text-portal-text text-base mb-1">Incentivized Stewardship</h3>
          <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
            Citizens earn verified civic points redeemable for public transit passes, community grocery discounts, and tree plantations.
          </p>
        </div>
      </div>

      <div className="portal-card p-6 sm:p-8 space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-navy-800">Standard Turnaround Commitments (SLAs)</h2>
        <div className="divide-y divide-portal-border text-xs sm:text-sm">
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="font-semibold text-portal-text">Water Pipeline Burst / Contamination</span>
            <span className="font-bold text-navy-800">12 Hours Guaranteed</span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="font-semibold text-portal-text">Clogged Stormwater Drain / Sewer Overflow</span>
            <span className="font-bold text-navy-800">24 Hours Guaranteed</span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="font-semibold text-portal-text">Commercial / Residential Garbage Dump</span>
            <span className="font-bold text-navy-800">24 Hours Guaranteed</span>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="font-semibold text-portal-text">Dangerous Road Potholes &amp; Asphalt Defects</span>
            <span className="font-bold text-navy-800">48 Hours Guaranteed</span>
          </div>
        </div>
      </div>

      <ApplicationsSection embedded />
    </div>
  );
};

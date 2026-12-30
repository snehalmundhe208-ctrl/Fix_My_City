import React, { useState } from 'react';
import { Phone, Mail, MapPin, Send, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { useCivic } from '../context/CivicContext';

export const ContactPage = () => {
  const { portalContent } = useCivic();
  const helpline = portalContent?.orgSettings?.helpline;
  const orgEmail = portalContent?.orgSettings?.email || 'fixmycity.web@gmail.com';
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="portal-container py-6 space-y-6">
      <PageHeader
        title="Civic Grievance & Ward Helplines"
        subtitle="Reach our 24x7 central grievance desk or contact your local municipal ward officer"
        breadcrumb={[{ label: 'Contact' }]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Contact details */}
        <div className="portal-card p-6 space-y-5 h-fit">
          <h3 className="font-bold text-navy-800 text-base border-b border-portal-border pb-2.5">
            Direct Channels
          </h3>

          {helpline && (
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-bold text-portal-text">24x7 Toll Free Helpline</p>
                <p className="text-sm font-bold text-navy-800">{helpline}</p>
                <p className="text-xs text-portal-textMuted">Accessible from all cellular operators nationwide</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-portal-text">Email Escalation Desk</p>
              <p className="text-sm font-bold text-navy-800">{orgEmail}</p>
              <p className="text-xs text-portal-textMuted">4-hour email response turnaround</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-portal-text">Central Citizen Redressal Center</p>
              <p className="text-xs text-portal-textSecondary">Civic Command Center, 4th Floor, Municipal Plaza</p>
              <p className="text-xs text-portal-textMuted">Monday to Saturday: 9:00 AM – 6:00 PM</p>
            </div>
          </div>
        </div>

        {/* Message form */}
        <div className="portal-card p-6">
          <h3 className="font-bold text-navy-800 text-base mb-1">Send Citizen Inquiry</h3>
          <p className="text-xs text-portal-textMuted mb-4">Have questions regarding policies, ward boundaries, or civic services?</p>

          {submitted ? (
            <div className="p-6 text-center space-y-2 bg-status-resolvedBg rounded-portal border border-status-resolvedBorder">
              <CheckCircle2 className="w-10 h-10 text-status-resolvedText mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-status-resolvedText">Inquiry Dispatched Successfully!</p>
              <p className="text-xs text-status-resolvedText">A civic coordinator will respond to your email within 24 hours.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="portal-label">Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Sharma"
                  className="portal-input text-sm"
                />
              </div>

              <div>
                <label className="portal-label">Email or Phone</label>
                <input
                  type="text"
                  required
                  placeholder="name@example.com or mobile"
                  className="portal-input text-sm"
                />
              </div>

              <div>
                <label className="portal-label">Subject / Question</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe your inquiry or feedback..."
                  className="portal-textarea text-sm"
                />
              </div>

              <button
                type="submit"
                className="btn-primary w-full min-h-[44px]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Submit Inquiry</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

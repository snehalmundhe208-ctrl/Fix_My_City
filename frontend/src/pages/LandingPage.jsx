import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, PlusCircle, ArrowRight, ShieldCheck, CheckCircle2,
  Clock, AlertCircle, Trash2, Truck, Waves, Lightbulb, Droplets,
  Star, ChevronRight, FileText, Megaphone, Users, Gift, PhoneCall, Briefcase
} from 'lucide-react';
import { StatCard } from '../components/common/StatCard';
import { StatusPill } from '../components/common/StatusPill';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const LandingPage = () => {
  const navigate = useNavigate();
  const {
    complaints,
    stats,
    portalContent,
    statsLoading,
    statsError,
    loading,
    error,
    refreshComplaints,
  } = useCivic();
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/community?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleQuickChip = (category) => {
    navigate(`/community?category=${encodeURIComponent(category)}`);
  };

  const handleReportClick = () => {
    if (!isAuthenticated) {
      navigate('/login?redirect=/report');
    } else {
      navigate('/report');
    }
  };

  const latestComplaints = complaints.slice(0, 4);

  const getCategoryIcon = (id) => {
    switch (id) {
      case 'garbage': return Trash2;
      case 'roads': return Truck;
      case 'drainage': return Waves;
      case 'streetlights': return Lightbulb;
      case 'water': return Droplets;
      default: return AlertCircle;
    }
  };

  return (
    <div className="space-y-10 py-6">
      {/* 1. Flat Light-Blue Gov-Portal Hero Banner with Inline Compact Search */}
      <section className="portal-container">
        <div className="bg-portal-banner border border-portal-bannerBorder rounded-card p-6 sm:p-8 border-l-4 border-l-navy-800">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-bold bg-white text-navy-800 border border-portal-bannerBorder">
                <ShieldCheck className="w-4 h-4 text-portal-saffron shrink-0" aria-hidden="true" />
                <span>Citizen Civic Redressal Portal</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-navy-800 leading-tight">
                {t('welcomeTitle') || "Welcome to FixMyCity"}
              </h1>

              <p className="text-sm sm:text-base text-portal-textSecondary font-medium leading-relaxed">
                {t('welcomeSubtitle') || "A Smarter Way to Report, Track and Resolve Civic Issues"}
              </p>

              <p className="text-xs sm:text-sm text-portal-textMuted">
                {t('welcomeTagline') || "Together, let's build cleaner, safer and better cities."}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleReportClick}
                  className="btn-saffron min-h-[44px]"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Report an Issue</span>
                </button>

                <Link
                  to="/track"
                  className="btn-secondary min-h-[44px]"
                >
                  <Search className="w-4 h-4 text-navy-800 shrink-0" aria-hidden="true" />
                  <span>Track Complaint</span>
                </Link>
              </div>
            </div>

            {/* Compact Search Inside Banner */}
            <div className="lg:col-span-5 bg-white border border-portal-border rounded-card p-4 space-y-3">
              <p className="text-xs font-bold text-navy-800 uppercase tracking-wider">
                Quick Grievance Search
              </p>
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-portal-textMuted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchPlaceholder') || "Search services or complaints..."}
                    className="w-full min-h-[42px] bg-white text-portal-text placeholder:text-portal-textMuted pl-9 pr-3 py-2 rounded-input border border-portal-borderStrong text-sm focus:outline-none focus:border-navy-800 focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary min-h-[42px] shrink-0"
                >
                  {t('searchButton') || "Search"}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-portal-textMuted font-semibold mr-1">
                  Topics:
                </span>
                {['Garbage', 'Roads', 'Drainage', 'Water Supply'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickChip(chip)}
                    className="px-2.5 py-1 text-xs font-medium rounded-[2px] bg-portal-surfaceMuted text-navy-800 border border-portal-border hover:border-navy-800 transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Citizen Interface Section (6 Square Bordered Tiles) */}
      <section className="portal-container">
        <div className="flex items-center justify-between border-b-2 border-navy-800 pb-2 mb-5">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-800 uppercase tracking-wide">
              Citizen Interface
            </h2>
            <p className="text-xs text-portal-textMuted">
              Direct single-window civic portals for grievance lodging, tracking, and community support
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <button
            type="button"
            onClick={handleReportClick}
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <PlusCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Report Issue
            </span>
          </button>

          <Link
            to="/track"
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <Search className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Track Complaint
            </span>
          </Link>

          <Link
            to="/community"
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Community
            </span>
          </Link>

          <Link
            to="/services"
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <Briefcase className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Services
            </span>
          </Link>

          <Link
            to="/rewards"
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <Gift className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Rewards
            </span>
          </Link>

          <Link
            to="/contact"
            className="bg-white border border-portal-border hover:border-navy-800 rounded-card p-5 flex flex-col items-center justify-center text-center gap-3 min-h-[136px] transition-colors group"
          >
            <div className="w-11 h-11 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center group-hover:bg-navy-800 group-hover:text-white transition-colors">
              <PhoneCall className="w-5 h-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold text-portal-text group-hover:text-navy-800">
              Helpline
            </span>
          </Link>
        </div>
      </section>

      {/* 3. Dynamic Stats Strip (from /api/stats) */}
      <section className="portal-container">
        {statsError ? (
          <div className="bg-status-breachedBg border border-status-breachedBorder rounded-card p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-status-breachedText font-medium">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Failed to load live grievance statistics: {statsError}</span>
            </div>
            <button
              type="button"
              onClick={refreshComplaints}
              className="btn-danger text-xs shrink-0"
            >
              Retry
            </button>
          </div>
        ) : statsLoading && !stats ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="bg-white rounded-card border border-portal-border p-5 animate-pulse space-y-2">
                <div className="h-3.5 w-28 bg-portal-surfaceMuted rounded-[2px]" />
                <div className="h-7 w-20 bg-portal-surfaceMuted rounded-[2px]" />
                <div className="h-3 w-40 bg-portal-surfaceMuted rounded-[2px]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard
              icon={FileText}
              label="Total Complaints"
              value={(stats?.total ?? 0).toLocaleString()}
              subtext="Registered across municipal wards"
              iconBg="bg-navy-50 text-navy-800 border border-navy-200"
              valueColor="text-navy-800"
            />
            <StatCard
              icon={CheckCircle2}
              label="Resolved Complaints"
              value={(stats?.resolved ?? 0).toLocaleString()}
              subtext="Verified redressal completed"
              iconBg="bg-status-resolvedBg text-status-resolvedText border border-status-resolvedBorder/60"
              valueColor="text-status-resolvedText"
            />
            <StatCard
              icon={Clock}
              label="In Progress Redressal"
              value={(stats?.inProgress ?? 0).toLocaleString()}
              subtext="Active ward team field action"
              iconBg="bg-status-progressBg text-status-progressText border border-status-progressBorder/60"
              valueColor="text-status-progressText"
            />
          </div>
        )}
      </section>

      {/* 4. How It Works (4 Steps) */}
      <section className="portal-container">
        <div className="border-b-2 border-navy-800 pb-2 mb-5">
          <h2 className="text-lg sm:text-xl font-bold text-navy-800 uppercase tracking-wide">
            How It Works
          </h2>
          <p className="text-xs text-portal-textMuted">
            Four-stage transparent grievance redressal workflow under the Citizen Charter
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { step: '01', title: 'Register Complaint', desc: 'Sign in, choose a civic category, add location details and photo evidence.' },
            { step: '02', title: 'Auto Ward Routing', desc: 'Ticket is assigned to the respective Ward Engineer with an SLA deadline.' },
            { step: '03', title: 'Field Inspection & Work', desc: 'Track stage updates on the portal as the municipal team clears the issue.' },
            { step: '04', title: 'Resolved & Verified', desc: 'Receive resolution confirmation and earn +15 citizen reward points.' },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-portal-border rounded-card p-5 space-y-2 border-t-[3px] border-t-navy-800">
              <span className="inline-block px-2 py-0.5 text-xs font-bold bg-portal-saffron text-navy-950 rounded-[2px]">
                STEP {item.step}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-navy-800">
                {item.title}
              </h3>
              <p className="text-xs text-portal-textMuted leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Civic Service Categories List (from /api/portal/content) */}
      <section className="portal-container">
        <div className="flex items-center justify-between border-b-2 border-navy-800 pb-2 mb-5">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-800 uppercase tracking-wide">
              Civic Services &amp; SLA Categories
            </h2>
            <p className="text-xs text-portal-textMuted">
              Select an issue category to launch reporting with statutory resolution turnaround
            </p>
          </div>
          <Link to="/services" className="text-xs font-bold text-navy-800 hover:underline flex items-center gap-1 shrink-0">
            <span>View All Services</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {loading && (portalContent?.categories || []).length === 0 ? (
            <div className="col-span-full bg-white rounded-card border border-portal-border p-6 text-center text-sm text-portal-textMuted">
              Loading civic service categories...
            </div>
          ) : (portalContent?.categories || []).length === 0 ? (
            <div className="col-span-full bg-white rounded-card border border-portal-border p-6 text-center text-sm text-portal-textMuted">
              {error ? `Failed to load civic service categories: ${error}` : 'No service categories available.'}
            </div>
          ) : (
            (portalContent?.categories || []).map((cat) => {
              const Icon = getCategoryIcon(cat.id);
              return (
                <div
                  key={cat.id}
                  onClick={handleReportClick}
                  className="bg-white rounded-card border border-portal-border hover:border-navy-800 p-4 flex flex-col justify-between group cursor-pointer transition-colors"
                >
                  <div>
                    <div className="w-10 h-10 rounded-portal bg-navy-50 border border-navy-200 text-navy-800 flex items-center justify-center mb-3 group-hover:bg-navy-800 group-hover:text-white transition-colors">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-bold text-sm text-portal-text group-hover:text-navy-800">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-portal-textMuted mt-1 line-clamp-2 leading-relaxed">
                      {cat.desc}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-portal-border flex items-center justify-between text-xs">
                    <span className="font-bold text-navy-800">{cat.slaHours}h SLA</span>
                    <ArrowRight className="w-3.5 h-3.5 text-portal-textMuted group-hover:text-navy-800" aria-hidden="true" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 6. Two Columns: Latest Announcements & Latest Civic Complaints */}
      <section className="portal-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Latest Announcements */}
          <div className="lg:col-span-5 bg-white rounded-card border border-portal-border p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-portal-border">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-portal-saffron shrink-0" aria-hidden="true" />
                  <h3 className="font-bold text-navy-800 text-base uppercase tracking-wide">
                    Latest Announcements
                  </h3>
                </div>
                <span className="text-xs bg-status-pendingBg text-status-pendingText border border-status-pendingBorder/50 px-2 py-0.5 rounded-[2px] font-bold">
                  Notice
                </span>
              </div>

              <div className="divide-y divide-portal-border mt-2">
                {(portalContent?.announcements || []).length === 0 ? (
                  <p className="text-xs text-portal-textMuted py-6 text-center">
                    {loading ? 'Loading announcements...' : 'No official announcements found.'}
                  </p>
                ) : (
                  (portalContent?.announcements || []).map((item) => (
                    <div key={item.id} className="py-3 hover:bg-portal-surfaceMuted/60 transition-colors px-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-navy-800 bg-navy-50 border border-navy-200 px-1.5 py-0.5 rounded-[2px]">
                        {item.tag}
                      </span>
                      <h4 className="text-sm font-semibold text-portal-text mt-1.5 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-xs text-portal-textMuted mt-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{item.date}</span>
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-portal-border">
              <Link to="/about" className="text-xs font-bold text-navy-800 hover:underline flex items-center justify-between">
                <span>View all civic notices &amp; SLA details</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Latest Civic Complaints */}
          <div className="lg:col-span-7 bg-white rounded-card border border-portal-border p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-portal-border">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-navy-800 shrink-0" aria-hidden="true" />
                  <h3 className="font-bold text-navy-800 text-base uppercase tracking-wide">
                    Latest Civic Complaints
                  </h3>
                </div>
                <Link to="/community" className="text-xs font-bold text-navy-800 hover:underline">
                  View All
                </Link>
              </div>

              <div className="divide-y divide-portal-border mt-2">
                {latestComplaints.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/track?id=${c.id}`)}
                    className="py-3 hover:bg-portal-surfaceMuted/60 transition-colors px-2 cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-navy-800">#{c.id}</span>
                        <span className="text-xs text-portal-textMuted">•</span>
                        <span className="text-xs text-portal-textMuted font-medium">{c.category}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-portal-text truncate mt-0.5">
                        {c.title}
                      </h4>
                      <p className="text-xs text-portal-textMuted mt-0.5">
                        {c.ward} • Reported {c.reportedAt}
                      </p>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <StatusPill status={c.status} />
                      <ChevronRight className="w-4 h-4 text-portal-textMuted" aria-hidden="true" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-portal-border flex items-center justify-between">
              <span className="text-xs text-portal-textMuted">
                Public grievance feed updated from database
              </span>
              <Link
                to="/community"
                className="text-xs font-bold text-navy-800 hover:underline flex items-center gap-1"
              >
                <span>Browse Community Feed</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Citizen Testimonials (from /api/portal/content) */}
      <section className="portal-container">
        <div className="border-b-2 border-navy-800 pb-2 mb-5">
          <h2 className="text-lg sm:text-xl font-bold text-navy-800 uppercase tracking-wide">
            Citizen Testimonials
          </h2>
          <p className="text-xs text-portal-textMuted">
            Verified redressal feedback from neighborhood residents
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(portalContent?.testimonials || []).map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-card border border-portal-border p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-1 text-portal-saffron mb-2.5">
                  {[...Array(item.stars)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-portal-saffron" aria-hidden="true" />
                  ))}
                </div>
                <p className="text-sm text-portal-textSecondary leading-relaxed">
                  "{item.quote}"
                </p>
              </div>

              <div className="flex items-center gap-3 pt-4 mt-4 border-t border-portal-border">
                <div className="w-9 h-9 rounded-full bg-navy-800 text-white font-bold flex items-center justify-center text-xs shrink-0">
                  {item.initials}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-portal-text">{item.name}</h4>
                  <p className="text-xs text-portal-textMuted">{item.locality}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

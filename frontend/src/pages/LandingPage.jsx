import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, PlusCircle, ArrowRight, ShieldCheck, CheckCircle2,
  Clock, AlertCircle, Trash2, Truck, Waves, Lightbulb, Droplets,
  Star, ChevronRight, FileText, Megaphone, Users, Sparkles
} from 'lucide-react';
import { CityAssistChat } from '../components/common/CityAssistChat';
import { Mascot } from '../components/common/Mascot';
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
  const { isAuthenticated, isCitizen } = useAuth();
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
    <div className="space-y-12 sm:space-y-16 py-4 animate-in fade-in duration-200">
      
      {/* 1. Search Band (navy rounded strip) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-navy-800 rounded-2xl p-4 sm:p-5 shadow-md border border-navy-700">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full">
              <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder') || "Search civic services, complaints or announcements..."}
                className="w-full bg-white text-gray-900 placeholder-gray-400 pl-12 pr-4 py-3 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
              />
            </div>
            
            <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
              <button
                type="submit"
                className="bg-amber-500 hover:bg-amber-600 text-navy-950 font-bold px-6 py-3 rounded-xl text-sm transition-colors shadow-2xs shrink-0 flex items-center gap-1.5"
              >
                <span>{t('searchButton') || "Search"}</span>
              </button>

              <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto pl-2 border-l border-navy-700/80">
                <span className="text-xs text-gray-300 font-semibold uppercase tracking-wider whitespace-nowrap">
                  Quick:
                </span>
                {['Garbage', 'Roads', 'Drainage', 'Water Supply'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickChip(chip)}
                    className="px-3 py-1 text-xs font-medium rounded-lg bg-navy-700/80 text-gray-200 hover:bg-navy-600 hover:text-white transition-colors border border-navy-600 whitespace-nowrap"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* 2. Hero Section: Left ~70% Local SVG Banner, Right ~30% CityAssist AI Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Left ~70% Hero Banner with Local SVG */}
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden min-h-[440px] sm:min-h-[480px] flex flex-col justify-end p-6 sm:p-10 shadow-md border border-gray-200 bg-navy-900">
            {/* Background Local Image */}
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
              style={{
                backgroundImage: `url('/images/hero-city.svg')`
              }}
            />
            {/* Dark Navy Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/80 to-navy-900/40" />

            {/* Content overlay */}
            <div className="relative z-10 flex items-end justify-between gap-6">
              <div className="space-y-4 max-w-xl text-white">
                {/* Neutral civic badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 backdrop-blur-xs">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>Civic Community Platform — Public Participation Model</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                  {t('welcomeTitle') || "Welcome to FixMyCity"}
                </h1>

                <p className="text-base sm:text-lg text-gray-200 font-medium leading-relaxed">
                  {t('welcomeSubtitle') || "A Smarter Way to Report, Track and Resolve Civic Issues"}
                </p>

                <p className="text-sm text-gray-300 font-normal">
                  {t('welcomeTagline') || "Together, let's build cleaner, safer and better cities."}
                </p>

                <div className="pt-3 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={handleReportClick}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-600 text-white shadow-md transition-all hover:translate-y-[-1px]"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>+ Report an Issue</span>
                  </button>

                  <Link
                    to="/track"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm bg-white hover:bg-gray-100 text-navy-800 shadow-md transition-all hover:translate-y-[-1px]"
                  >
                    <Search className="w-4 h-4 text-gray-500" />
                    <span>🔍 Track Complaint</span>
                  </Link>
                </div>
              </div>

              <div className="hidden md:flex items-center justify-center shrink-0 pointer-events-none select-none bg-white/95 rounded-2xl p-2 shadow-cardHover border border-navy-200">
                <Mascot mood="wave" className="w-28 h-28" />
              </div>
            </div>
          </div>

          {/* Right ~30% Hero Panel: CityAssist AI Assistant Card */}
          <div className="lg:col-span-4 flex flex-col">
            <CityAssistChat />
          </div>
        </div>
      </section>

      {/* 3. 3 Feature Image Cards with Local SVGs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Card 1: Online Civic Services */}
          <div className="relative rounded-2xl overflow-hidden min-h-[270px] p-6 flex flex-col justify-between group shadow-xs border border-gray-200 bg-navy-900">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
              style={{ backgroundImage: `url('/images/services-card.svg')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/75 to-navy-900/40" />
            
            <div className="relative z-10">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                MUNICIPAL DIRECTORY
              </span>
              <h3 className="text-xl font-bold text-white mt-2">Online Civic Services</h3>
              <p className="text-sm text-gray-300 mt-1 leading-relaxed">
                Access 40+ civic services across road maintenance, garbage disposal schedules, and water pipelines.
              </p>
            </div>
            <div className="relative z-10 pt-4">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-navy-800 text-xs font-bold hover:bg-gray-100 transition-colors shadow-2xs"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Report & Track Complaints */}
          <div className="relative rounded-2xl overflow-hidden min-h-[270px] p-6 flex flex-col justify-between group shadow-xs border border-gray-200 bg-navy-900">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
              style={{ backgroundImage: `url('/images/report-card.svg')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/75 to-navy-900/40" />
            
            <div className="relative z-10">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                TRANSPARENT TRIAGE
              </span>
              <h3 className="text-xl font-bold text-white mt-2">Report & Track Complaints</h3>
              <p className="text-sm text-gray-300 mt-1 leading-relaxed">
                Submit complaints with GPS coordinates and photos. Track field officer allocation in real-time.
              </p>
            </div>
            <div className="relative z-10 pt-4">
              <button
                type="button"
                onClick={handleReportClick}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-navy-800 text-xs font-bold hover:bg-gray-100 transition-colors shadow-2xs"
              >
                <span>Report Issue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 3: Community Participation */}
          <div className="relative rounded-2xl overflow-hidden min-h-[270px] p-6 flex flex-col justify-between group shadow-xs border border-gray-200 bg-navy-900">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
              style={{ backgroundImage: `url('/images/community-card.svg')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-900/75 to-navy-900/40" />
            
            <div className="relative z-10">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-300 bg-blue-950/60 border border-blue-500/30 px-2.5 py-0.5 rounded-full">
                CITIZEN ACTION
              </span>
              <h3 className="text-xl font-bold text-white mt-2">Community Participation</h3>
              <p className="text-sm text-gray-300 mt-1 leading-relaxed">
                Upvote issues in your ward, discuss solutions, take awareness quizzes, and earn civic reward points.
              </p>
            </div>
            <div className="relative z-10 pt-4">
              <Link
                to="/community"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-navy-800 text-xs font-bold hover:bg-gray-100 transition-colors shadow-2xs"
              >
                <span>Join Community</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 4. Quick Civic Service Categories (5 cards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
              Quick Civic Service Categories
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Select an issue category to launch immediate reporting with statutory SLA redressal
            </p>
          </div>
          <Link to="/services" className="text-xs font-bold text-navy-800 hover:underline flex items-center gap-1">
            <span>View All Services</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {loading && (portalContent?.categories || []).length === 0 ? (
            <div className="col-span-full bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500">
              Loading civic service categories...
            </div>
          ) : (portalContent?.categories || []).length === 0 ? (
            <div className="col-span-full bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-500">
              {error ? `Failed to load civic service categories: ${error}` : 'No service categories available.'}
            </div>
          ) : (
            (portalContent?.categories || []).map((cat) => {
              const Icon = getCategoryIcon(cat.id);
              return (
                <div
                  key={cat.id}
                  onClick={handleReportClick}
                  className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-xs hover:border-navy-800/40 transition-all flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center mb-3 group-hover:bg-navy-800 group-hover:text-emerald-400 transition-colors">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-sm sm:text-base text-gray-900 group-hover:text-navy-800">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                      {cat.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                    <span className="font-semibold text-emerald-600">{cat.slaHours}h SLA</span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-navy-800 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 5. Dynamic Stats Row (3 cards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        {statsError ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <span>Failed to load live grievance statistics: {statsError}</span>
            </div>
            <button
              type="button"
              onClick={refreshComplaints}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
            >
              Retry
            </button>
          </div>
        ) : statsLoading && !stats ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-gray-200 p-6 animate-pulse space-y-3">
                <div className="h-4 w-28 bg-gray-200 rounded" />
                <div className="h-8 w-20 bg-gray-200 rounded" />
                <div className="h-3 w-40 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <StatCard
              icon={FileText}
              label="Total Complaints"
              value={(stats?.total ?? 0).toLocaleString()}
              subtext="Real-time synchronized across 14 municipal wards"
              iconBg="bg-blue-50 text-navy-800"
            />
            <StatCard
              icon={CheckCircle2}
              label="Resolved Complaints"
              value={(stats?.resolved ?? 0).toLocaleString()}
              subtext="Verified with audit photographic proof"
              iconBg="bg-emerald-50 text-emerald-700"
              valueColor="text-emerald-700"
            />
            <StatCard
              icon={Clock}
              label="In Progress Redressal"
              value={(stats?.inProgress ?? 0).toLocaleString()}
              subtext="Active field team mobilization underway"
              iconBg="bg-amber-50 text-amber-700"
              valueColor="text-amber-600"
            />
          </div>
        )}
      </section>

      {/* 6. Two Columns: Latest Announcements & Latest Civic Complaints */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Latest Announcements (~5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-xs p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-navy-800 text-white flex items-center justify-center">
                    <Megaphone className="w-4 h-4 text-amber-400" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-base">
                    Latest Announcements
                  </h3>
                </div>
                <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full font-semibold">
                  Official
                </span>
              </div>

              <div className="divide-y divide-gray-100 mt-2">
                {(portalContent?.announcements || []).length === 0 ? (
                  <p className="text-xs text-gray-400 py-6 text-center">
                    {loading ? 'Loading announcements...' : 'No official announcements found.'}
                  </p>
                ) : (
                  (portalContent?.announcements || []).map((item) => (
                    <div key={item.id} className="py-3.5 hover:bg-gray-50/60 transition-colors rounded-lg px-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-navy-700 bg-navy-50 px-2 py-0.5 rounded">
                        {item.tag}
                      </span>
                      <h4 className="text-sm font-semibold text-gray-900 hover:text-navy-800 cursor-pointer transition-colors mt-1.5 leading-snug">
                        {item.title}
                      </h4>
                      <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{item.date}</span>
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100">
              <Link to="/about" className="text-xs font-bold text-navy-800 hover:underline flex items-center justify-between">
                <span>View all civic notices & updates</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Latest Civic Complaints (~7 cols) */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-xs p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-navy-800 text-white flex items-center justify-center">
                    <AlertCircle className="w-4 h-4 text-emerald-400" />
                  </div>
                  <h3 className="font-bold text-gray-900 text-base">
                    Latest Civic Complaints
                  </h3>
                </div>
                <Link to="/community" className="text-xs font-bold text-navy-800 hover:underline">
                  View All
                </Link>
              </div>

              <div className="divide-y divide-gray-100 mt-2">
                {latestComplaints.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/track?id=${c.id}`)}
                    className="py-3.5 hover:bg-gray-50/70 transition-colors rounded-lg px-2 cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-navy-800">#{c.id}</span>
                        <span className="text-xs text-gray-400">•</span>
                        <span className="text-xs text-gray-600 font-medium">{c.category}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-gray-900 truncate mt-0.5">
                        {c.title}
                      </h4>
                      <p className="text-xs text-gray-500 mt-1">
                        {c.ward} • Reported {c.reportedAt}
                      </p>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <StatusPill status={c.status} />
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Public feed updated in real-time
              </span>
              <Link
                to="/community"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
              >
                <span>Browse All Community Issues</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 7. Citizen Testimonials (3 cards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-8">
          <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            Verified Experiences
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mt-2">
            Citizen Testimonials
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Real redressal outcomes from verified neighborhood residents using FixMyCity
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(portalContent?.testimonials || []).map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-1 text-amber-400 mb-3">
                  {[...Array(item.stars)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-gray-700 leading-relaxed italic">
                  "{item.quote}"
                </p>
              </div>

              <div className="flex items-center gap-3 pt-5 mt-4 border-t border-gray-100">
                <div className="w-10 h-10 rounded-full bg-navy-800 text-white font-bold flex items-center justify-center text-xs shadow-2xs">
                  {item.initials}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-gray-900">{item.name}</h4>
                  <p className="text-xs text-gray-500">{item.locality}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};

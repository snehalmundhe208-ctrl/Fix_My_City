import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HardHat,
  MapPin,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Award,
  Zap,
} from 'lucide-react';
import { useCivic } from '../context/CivicContext';
import { useAuth } from '../context/AuthContext';

const SERVICE_CARDS = [
  {
    id: 'roads',
    name: 'Roads & Potholes',
    desc: 'Damaged asphalt, sunken manholes, and crosswalks.',
    cta: 'Report Road',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#DBE1FF" />
        <path d="M16 36L20 12H28L32 36H16Z" fill="#0F2942" />
        <path d="M24 15V19M24 23V27M24 31V34" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="26.5" cy="27.5" rx="3.5" ry="2" fill="#EA580C" />
      </svg>
    ),
  },
  {
    id: 'garbage',
    name: 'Garbage & Sanitation',
    desc: 'Missed pickups, overflowing bins, and street sweeping.',
    cta: 'Report Waste',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#DCFCE7" />
        <rect x="16" y="18" width="16" height="18" rx="3" fill="#0F2942" />
        <path d="M14 16H34" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M21 13H27" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M21 23V31M27 23V31" stroke="#DCFCE7" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'drainage',
    name: 'Drainage',
    desc: 'Blocked stormwater drains, waterlogging, and grates.',
    cta: 'Report Drain',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#DBE1FF" />
        <rect x="13" y="15" width="22" height="10" rx="2" fill="#0F2942" />
        <path d="M18 18V22M24 18V22M30 18V22" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        <path d="M14 31C16.5 29 19.5 29 22 31C24.5 33 27.5 33 30 31C31.5 29.8 33 29.5 34 30" stroke="#0A53CE" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'water',
    name: 'Water Supply',
    desc: 'Pipeline leaks, low pressure, and valve maintenance.',
    cta: 'Report Water',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#DBE1FF" />
        <path d="M24 12C24 12 15 22 15 28C15 32.97 19.03 37 24 37C28.97 37 33 32.97 33 28C33 22 24 12 24 12Z" fill="#0A53CE" />
        <path d="M20.5 28.5C20.5 30.5 22 32 24 32" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'streetlights',
    name: 'Streetlights',
    desc: 'Unlit LED poles, flickering timers, and dark alleys.',
    cta: 'Report Light',
    svg: (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#FFEDE7" />
        <path d="M18 36V17C18 14.79 19.79 13 22 13H28" stroke="#0F2942" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="26" y="12" width="7" height="4" rx="2" fill="#EA580C" />
        <path d="M27 19L25 23M30 19V24M33 19L35 23" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
];

const getCategoryFallbackImage = (category = '') => {
  const lower = category.toLowerCase();
  if (lower.includes('road') || lower.includes('pothole')) return '/images/sample-pothole.jpg';
  if (lower.includes('garbage') || lower.includes('sanitation') || lower.includes('waste')) return '/images/sample-sanitation.jpg';
  if (lower.includes('drain')) return '/images/drainage.svg';
  if (lower.includes('water')) return '/images/sample-water.jpg';
  if (lower.includes('light')) return '/images/sample-streetlight.jpg';
  return '/images/sample-pothole.jpg';
};

const getStatusBadgeClasses = (status = '') => {
  const s = status.toLowerCase();
  if (s === 'resolved') return 'bg-[#E6ECE4] text-[#3A543E]';
  if (s === 'in progress') return 'bg-[#F2E7D5] text-[#6E5233]';
  return 'bg-[#F3E2DF] text-[#7D342C]';
};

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
  const [activeStatusTab, setActiveStatusTab] = useState('All');

  const handleReportClick = (categoryName) => {
    const target = categoryName
      ? `/report?category=${encodeURIComponent(categoryName)}`
      : '/report';
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(target)}`);
    } else {
      navigate(target);
    }
  };

  const resolutionRate = useMemo(() => {
    const total = stats?.total ?? 0;
    const resolved = stats?.resolved ?? 0;
    if (!total) return '0.0%';
    return `${((resolved / total) * 100).toFixed(1)}%`;
  }, [stats]);

  const filteredComplaints = useMemo(() => {
    const list = complaints || [];
    if (activeStatusTab === 'All') return list.slice(0, 4);
    return list
      .filter((c) => (c.status || '').toLowerCase() === activeStatusTab.toLowerCase())
      .slice(0, 4);
  }, [complaints, activeStatusTab]);

  const categorySlaMap = useMemo(() => {
    const map = {};
    (portalContent?.categories || []).forEach((cat) => {
      map[(cat.name || '').toLowerCase()] = cat;
      map[(cat.id || '').toLowerCase()] = cat;
    });
    return map;
  }, [portalContent]);

  return (
    <div className="bg-[#F3ECE2] text-[#191C1E]">
      {/* 1. IMMERSIVE HERO SECTION */}
      <section className="relative overflow-hidden bg-[#2B1F17] text-white py-14 lg:py-20 min-h-[480px] flex items-center">
        <img
          src="/images/hero-building.jpg"
          alt="Civic municipal secretariat building"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#2B1F17]/90 via-[#2B1F17]/65 to-[#2B1F17]/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#E9DFD1] to-transparent"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 md:px-8">
          <div className="max-w-2xl flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#FAF6F0] text-[#3D312A] px-4 py-1.5 shadow-sm">
              <span
                role="status"
                aria-label="Active municipal network"
                className="inline-block w-2 h-2 rounded-full bg-[#B39B80]"
              />
              <span className="text-[12px] font-semibold tracking-wide">
                Municipal Smart-City Network
              </span>
            </div>

            <h1 className="text-[34px] md:text-[52px] font-bold leading-[1.12] tracking-[-0.02em] text-[#FAF6F0]">
              Your City. Your Voice. Your Impact.
            </h1>

            <p className="text-[17px] md:text-[18px] leading-[28px] text-[#E9DFD1] max-w-prose">
              Report civic issues, track resolutions and help build a better neighbourhood.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => handleReportClick()}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#3D312A] text-[#FAF6F0] border border-[#B39B80]/50 px-7 py-3.5 text-[14px] font-semibold shadow-md transition-colors hover:bg-[#4A3F35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6F0]"
              >
                <Megaphone className="w-4 h-4" aria-hidden="true" />
                <span>Report an Issue</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/track')}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FAF6F0] text-[#3D312A] border border-[#D8CCB9] px-7 py-3.5 text-[14px] font-semibold transition-colors hover:bg-[#E9DFD1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6F0]"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>Track Complaint</span>
              </button>
            </div>

            {/* Compact Trust Summary */}
            <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-[#D1E4FF]/25">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#DCFCE7]" aria-hidden="true" />
                <span className="text-[13px] text-[#D1E4FF]">
                  Municipal Departments Connected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#FFEDE7]" aria-hidden="true" />
                <span className="text-[13px] text-[#D1E4FF]">
                  Live SLA &amp; Ward Tracking
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. LIVE CITY STATISTICS */}
      <section
        aria-label="Live city statistics"
        className="py-12 bg-gradient-to-b from-[#E9DFD1] to-[#F3ECE2] border-b border-[#D8CCB9]"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          {statsError && (
            <div className="mb-4 rounded-[16px] border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center justify-between gap-4">
              <span>Could not load live statistics: {statsError}</span>
              <button
                type="button"
                onClick={refreshComplaints}
                className="px-3 py-1.5 rounded-full bg-white border border-red-300 text-red-800 text-[12px] font-semibold hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          )}

          {statsLoading && !stats ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="rounded-[20px] bg-white p-6 flex items-center gap-4 animate-pulse"
                >
                  <div className="w-12 h-12 rounded-[14px] bg-[#ECEEF0] shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-6 w-20 bg-[#ECEEF0] rounded" />
                    <div className="h-3.5 w-32 bg-[#ECEEF0] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              <article className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center gap-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#E9DFD1] text-[#001428] flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-semibold text-[#001428] tabular-nums">
                    {(stats?.total ?? 0).toLocaleString()}
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    Total Complaints Registered
                  </span>
                </div>
              </article>

              <article className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center gap-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#DCFCE7] text-[#14532D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-semibold text-[#001428] tabular-nums">
                    {(stats?.resolved ?? 0).toLocaleString()}
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">Issues Resolved</span>
                </div>
              </article>

              <article className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center gap-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#FEF3C7] text-[#78350F] flex items-center justify-center shrink-0">
                  <HardHat className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-semibold text-[#001428] tabular-nums">
                    {(stats?.inProgress ?? 0).toLocaleString()}
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">Complaints In Progress</span>
                </div>
              </article>

              <article className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center gap-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#FFEDE7] text-[#7F2B00] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-semibold text-[#001428] tabular-nums">
                    {resolutionRate}
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">Resolution Rate</span>
                </div>
              </article>
            </div>
          )}
        </div>
      </section>

      {/* 3. EXPLORE CIVIC SERVICES */}
      <section id="services" className="py-16 bg-[#F3ECE2]">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="flex flex-col gap-1.5 max-w-2xl">
              <h2 className="text-[28px] md:text-[36px] font-bold leading-[1.2] tracking-[-0.015em] text-[#001428]">
                Explore Civic Services
              </h2>
              <p className="text-[15px] leading-[24px] text-[#43474D]">
                Select a municipal category to report an issue directly to the assigned city department.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleReportClick()}
              className="self-start md:self-auto inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#3D312A] hover:text-[#6B5D52] transition-colors"
            >
              <span>Submit New Report</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 items-stretch">
            {SERVICE_CARDS.map((card) => {
              const apiCat =
                categorySlaMap[card.id] || categorySlaMap[card.name.toLowerCase()];
              const slaText = apiCat?.slaHours ? `${apiCat.slaHours}h SLA` : card.cta;
              return (
                <div
                  key={card.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleReportClick(apiCat?.name || card.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleReportClick(apiCat?.name || card.name);
                    }
                  }}
                  className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex flex-col justify-between gap-6 cursor-pointer transition-all hover:-translate-y-1 hover:border-[#001428] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001428]"
                >
                  <div className="flex flex-col gap-4">
                    {card.svg}
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-[18px] leading-[26px] font-bold text-[#001428]">
                        {apiCat?.name || card.name}
                      </h3>
                      <p className="text-[13px] leading-[20px] text-[#43474D]">
                        {apiCat?.desc || card.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#D8CCB9]/70 flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#4A3F35]">
                      {slaText}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#3D312A]" aria-hidden="true" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. LIVE COMMUNITY ACTIVITY */}
      <section
        id="community"
        className="py-16 bg-[#E9DFD1]/60 border-y border-[#D8CCB9]"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-[28px] md:text-[36px] font-bold leading-[1.2] tracking-[-0.015em] text-[#001428]">
                Live Community Activity
              </h2>
              <p className="text-[15px] leading-[24px] text-[#43474D]">
                Recent civic complaints reported by citizens. Click any card to inspect full resolution details.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Complaint status filters"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#FAF6F0] border border-[#D8CCB9] shadow-sm self-start md:self-auto"
            >
              {['All', 'Pending', 'In Progress', 'Resolved'].map((tab) => {
                const isActive = activeStatusTab === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setActiveStatusTab(tab)}
                    className={`rounded-full px-4 py-1.5 text-[14px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#001428] text-white'
                        : 'text-[#43474D] hover:text-[#001428]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="mb-6 rounded-[16px] border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center justify-between gap-4">
              <span>Failed to load complaints: {error}</span>
              <button
                type="button"
                onClick={refreshComplaints}
                className="px-3 py-1.5 rounded-full bg-white border border-red-300 text-red-800 text-[12px] font-semibold hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          )}

          {loading && filteredComplaints.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="rounded-[20px] bg-white border border-[#C3C6CE]/60 overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-[#ECEEF0]" />
                  <div className="p-6 space-y-3">
                    <div className="h-3 w-24 bg-[#ECEEF0] rounded" />
                    <div className="h-5 w-full bg-[#ECEEF0] rounded" />
                    <div className="h-3.5 w-32 bg-[#ECEEF0] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredComplaints.length === 0 ? (
            <div className="rounded-[20px] bg-white border border-[#C3C6CE]/60 p-10 text-center">
              <p className="text-[15px] text-[#43474D]">
                No complaints match the "{activeStatusTab}" filter right now.
              </p>
              <button
                type="button"
                onClick={() => setActiveStatusTab('All')}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#001428] text-white px-5 py-2 text-[13px] font-semibold"
              >
                Show All Complaints
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {filteredComplaints.map((c) => {
                const imgSrc = c.imageUrl || getCategoryFallbackImage(c.category);
                return (
                  <article
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/track?id=${encodeURIComponent(c.id)}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/track?id=${encodeURIComponent(c.id)}`);
                      }
                    }}
                    className="h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex flex-col justify-between cursor-pointer transition-all hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001428]"
                  >
                    <div>
                      <div className="relative h-44 w-full overflow-hidden bg-[#ECEEF0]">
                        <img
                          src={imgSrc}
                          alt={c.title}
                          onError={(e) => {
                            e.currentTarget.src = getCategoryFallbackImage(c.category);
                          }}
                          className="w-full h-full object-cover"
                        />
                        <span
                          role="status"
                          className={`absolute top-3 right-3 inline-flex items-center rounded-full px-3 py-1 text-[12px] font-semibold shadow-sm ${getStatusBadgeClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <div className="p-6 flex flex-col gap-1.5">
                        <span className="text-[12px] font-semibold text-[#6B5D52]">
                          {c.category}
                        </span>
                        <h3 className="text-[18px] leading-[26px] font-bold text-[#2B211B] line-clamp-2">
                          {c.title}
                        </h3>
                        <p className="text-[13px] leading-[20px] text-[#4A3F35] truncate">
                          {c.location || c.ward}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-5 pt-3 border-t border-[#C3C6CE]/40 flex items-center justify-between">
                      <span className="font-mono text-[12px] text-[#43474D] tabular-nums">
                        {c.reportedAt}
                      </span>
                      <span className="text-[12px] font-semibold text-[#001428]">
                        View Details
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="mt-8 flex justify-end">
            <Link
              to="/community"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#3D312A] hover:text-[#6B5D52] transition-colors"
            >
              <span>Browse All Community Complaints</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. HOW FIXMYCITY WORKS */}
      <section id="how-it-works" className="py-16 bg-[#F3ECE2]">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col gap-1.5 max-w-2xl mb-8">
            <h2 className="text-[28px] md:text-[36px] font-bold leading-[1.2] tracking-[-0.015em] text-[#001428]">
              How FixMyCity Works
            </h2>
            <p className="text-[15px] leading-[24px] text-[#43474D]">
              From snapping a photo to verified municipal resolution, every step is tracked transparently.
            </p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-4 gap-6 items-stretch">
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-14 left-[12%] right-[12%] h-0.5 bg-[#C3C6CE]/60"
            />

            {[
              {
                title: 'Report Issue',
                desc: 'Pin the location, attach a photo, and select a civic category in under 30 seconds.',
                icon: Camera,
                badgeClass: 'bg-[#3D312A] text-[#FAF6F0]',
              },
              {
                title: 'Verification',
                desc: 'Ward officers verify the report and issue a live tracking ID to your account.',
                icon: ClipboardCheck,
                badgeClass: 'bg-[#5C4E42] text-[#FAF6F0]',
              },
              {
                title: 'Department Assignment',
                desc: 'The complaint routes directly to the responsible municipal engineering team.',
                icon: UserCheck,
                badgeClass: 'bg-[#B39B80] text-[#2B211B]',
              },
              {
                title: 'Resolution',
                desc: 'Receive completion confirmation and earn verified civic reward points.',
                icon: ShieldCheck,
                badgeClass: 'bg-[#4B6B52] text-[#FAF6F0]',
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="relative z-10 h-full rounded-[20px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex flex-col gap-4"
                >
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm ${step.badgeClass}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-[18px] leading-[26px] font-bold text-[#001428]">
                      {step.title}
                    </h3>
                    <p className="text-[13px] leading-[20px] text-[#43474D]">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CITIZEN REWARDS SHOWCASE */}
      <section className="py-16 bg-[#E9DFD1]/70 border-t border-[#D8CCB9]">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="rounded-[24px] bg-[#FAF6F0] text-[#001428] p-8 md:p-12 shadow-md border border-[#D8CCB9] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#FFEDE7] text-[#7F2B00] px-4 py-1.5">
                <Award className="w-4 h-4" aria-hidden="true" />
                <span className="text-[12px] font-semibold">Civic Rewards Program</span>
              </div>

              <h2 className="text-[28px] md:text-[36px] font-bold leading-[1.2] tracking-[-0.015em] text-[#001428]">
                Earn Reward Points for Every Verified Contribution
              </h2>

              <p className="text-[16px] md:text-[18px] leading-[28px] text-[#4A3F35] max-w-prose">
                Active citizens help cities spot issues faster. When you submit verified reports or receive SLA delay compensation, you earn reward points redeemable for city transit passes, vouchers, and recognition badges.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="rounded-[20px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#001428] tabular-nums">
                    +15 pts
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    Verified Issue Report
                  </span>
                </div>
                <div className="rounded-[20px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#001428]">
                    SLA Offer
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    Points, UPI or Ward Fund
                  </span>
                </div>
                <div className="rounded-[20px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#001428]">
                    Ward Champion
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    500+ Points Milestone
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  to="/rewards"
                  className="inline-flex items-center gap-2 rounded-full bg-[#001428] text-white px-6 py-3 text-[14px] font-semibold hover:bg-[#2B1F17] transition-colors"
                >
                  <span>Explore Citizen Rewards</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <div className="rounded-[24px] bg-[#E9DFD1] border border-[#D8CCB9] p-6 shadow-sm max-w-xs w-full flex flex-col items-center gap-4 text-center">
                <img
                  src="/images/ward-badge.jpg"
                  alt="FixMyCity Ward Champion civic achievement badge"
                  className="w-48 h-48 object-cover rounded-[16px]"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="text-[18px] font-bold text-[#001428]">
                    Ward Champion Badge
                  </h3>
                  <p className="text-[13px] leading-[20px] text-[#43474D]">
                    Awarded to top civic contributors in each municipal ward.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

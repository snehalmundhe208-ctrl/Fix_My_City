import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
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
import { ApplicationsSection } from '../components/common/ApplicationsSection';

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

const CountUpValue = ({ target, ready, decimals = 0, suffix = '' }) => {
  const prefersReduced = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const [display, setDisplay] = useState(target ?? 0);

  useEffect(() => {
    if (!ready || target === null || target === undefined) return;
    if (prefersReduced || !inView) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const duration = 900;
    const start = performance.now();
    const numericTarget = Number(target) || 0;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(numericTarget * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(numericTarget);
      }
    };

    setDisplay(0);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, ready, inView, prefersReduced]);

  if (!ready || target === null || target === undefined) {
    return <span ref={ref}>0{suffix}</span>;
  }

  const formatted =
    decimals > 0
      ? Number(display).toFixed(decimals)
      : Math.round(Number(display)).toLocaleString();

  return (
    <span ref={ref}>
      {formatted}
      {suffix}
    </span>
  );
};

const staggerContainer = (delay = 0.08) => ({
  hidden: {},
  visible: {
    transition: {
      staggerChildren: delay,
    },
  },
});

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: 'easeOut' },
  },
};

const JaaliLatticeTexture = ({ id, color = '#3D312A', opacityClass = 'opacity-[0.06]' }) => (
  <svg
    aria-hidden="true"
    className={`pointer-events-none absolute inset-0 w-full h-full ${opacityClass}`}
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern id={id} width="48" height="48" patternUnits="userSpaceOnUse">
        <path
          d="M24 0L48 24L24 48L0 24Z M24 8L40 24L24 40L8 24Z M0 0L8 8M48 0L40 8M48 48L40 40M0 48L8 40"
          fill="none"
          stroke={color}
          strokeWidth="1"
        />
        <circle cx="24" cy="24" r="2.2" fill={color} />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${id})`} />
  </svg>
);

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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const prefersReduced = useReducedMotion();
  const heroRef = useRef(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroParallaxY = useTransform(heroScrollProgress, [0, 1], [0, 24]);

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

  const resolutionPercent = useMemo(() => {
    const total = stats?.total ?? 0;
    const resolved = stats?.resolved ?? 0;
    if (!total) return 0;
    return Number(((resolved / total) * 100).toFixed(1));
  }, [stats]);
  const statsReady = Boolean(!statsLoading && stats);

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
      <section
        ref={heroRef}
        className="relative overflow-hidden bg-[#2B1F17] text-white pt-16 pb-28 sm:py-0 min-h-[480px] sm:min-h-0 sm:aspect-[16/9] w-full flex items-center"
      >
        <motion.div
          aria-hidden={heroImgFailed ? 'true' : undefined}
          style={prefersReduced ? undefined : { y: heroParallaxY }}
          className="absolute inset-0 will-change-transform"
        >
          {!heroImgFailed && (
            <img
              src="/images/hero-sansad.jpg"
              alt="Parliament House, New Delhi"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          )}
        </motion.div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#2B1F17]/90 via-[#2B1F17]/60 to-transparent"
        />
        {/* Smooth foggy fade where the hero photo meets the cream background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-gradient-to-t from-[#F3ECE2] via-[#F3ECE2]/80 to-transparent"
        />
        <motion.div
          aria-hidden="true"
          animate={
            prefersReduced
              ? undefined
              : { opacity: [0.5, 0.8, 0.5], x: ['-2%', '2%', '-2%'] }
          }
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-x-8 bottom-0 h-24 sm:h-28 bg-gradient-to-t from-[#F3ECE2] via-[#FAF6F0]/65 to-transparent blur-md"
        />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="max-w-xl flex flex-col items-start text-left gap-5"
          >
            <div className="inline-flex items-center gap-2 self-start rounded-[4px] bg-[#FAF6F0] text-[#2B1F17] border-l-4 border-[#B85D3B] px-3.5 py-1.5">
              <span
                role="status"
                aria-label="Active municipal network"
                className="inline-block w-2 h-2 rounded-full bg-[#3A543E]"
              />
              <span className="text-[12px] font-bold uppercase tracking-wider">
                Municipal Smart-City Network
              </span>
            </div>

            <h1 className="text-[32px] sm:text-[40px] md:text-[48px] font-bold leading-[1.15] tracking-[-0.02em] text-[#FAF6F0]">
              Your City. Your Voice. Your Impact.
            </h1>

            <p className="text-[16px] md:text-[18px] leading-[28px] text-[#EFE6D8] max-w-prose">
              Report civic issues, track resolutions and help build a better neighbourhood.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => handleReportClick()}
                className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#B85D3B] text-[#FAF6F0] border border-[#B85D3B] px-6 py-3 text-[14px] font-bold transition-colors hover:bg-[#9E4B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6F0]"
              >
                <Megaphone className="w-4 h-4" aria-hidden="true" />
                <span>Report an Issue</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/track')}
                className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#FAF6F0] text-[#2B1F17] border border-[#D8CCB9] px-6 py-3 text-[14px] font-bold transition-colors hover:bg-[#E9DFD1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6F0]"
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>Track Complaint</span>
              </button>
            </div>

            {/* Compact Trust Summary */}
            <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-[#FAF6F0]/20">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#DCFCE7]" aria-hidden="true" />
                <span className="text-[13px] text-[#EFE6D8]">
                  Municipal Departments Connected
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                <span className="text-[13px] text-[#EFE6D8]">
                  Live SLA &amp; Ward Tracking
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. LIVE CITY STATISTICS (Cream/White Cards overlapping bottom of Hero) */}
      <motion.section
        aria-label="Live city statistics"
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-20 -mt-10 pb-12 bg-transparent border-b border-[#D8CCB9]"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          {statsError && (
            <div className="mb-4 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center justify-between gap-4">
              <span>Could not load live statistics: {statsError}</span>
              <button
                type="button"
                onClick={refreshComplaints}
                className="px-3 py-1.5 rounded-[6px] bg-white border border-red-300 text-red-800 text-[12px] font-semibold hover:bg-red-100"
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
                  className="rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 flex items-center gap-4 animate-pulse"
                >
                  <div className="w-12 h-12 rounded-[8px] bg-[#E9DFD1] shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-6 w-20 bg-[#E9DFD1] rounded" />
                    <div className="h-3.5 w-32 bg-[#E9DFD1] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <motion.div
              variants={staggerContainer(0.08)}
              initial={prefersReduced ? false : 'hidden'}
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch"
            >
              <motion.article
                variants={cardVariants}
                className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#E8890C] p-6 shadow-sm flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-[8px] bg-[#FEF3C7] text-[#78350F] flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-bold text-[#2B1F17] tabular-nums">
                    <CountUpValue target={stats?.total ?? 0} ready={statsReady} />
                  </span>
                  <span className="text-[13px] font-medium text-[#4A3F35]">
                    Total Complaints Registered
                  </span>
                </div>
              </motion.article>

              <motion.article
                variants={cardVariants}
                className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#15803D] p-6 shadow-sm flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-[8px] bg-[#DCFCE7] text-[#14532D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-bold text-[#2B1F17] tabular-nums">
                    <CountUpValue target={stats?.resolved ?? 0} ready={statsReady} />
                  </span>
                  <span className="text-[13px] font-medium text-[#4A3F35]">Issues Resolved</span>
                </div>
              </motion.article>

              <motion.article
                variants={cardVariants}
                className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#F59E0B] p-6 shadow-sm flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-[8px] bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
                  <HardHat className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-bold text-[#2B1F17] tabular-nums">
                    <CountUpValue target={stats?.inProgress ?? 0} ready={statsReady} />
                  </span>
                  <span className="text-[13px] font-medium text-[#4A3F35]">Complaints In Progress</span>
                </div>
              </motion.article>

              <motion.article
                variants={cardVariants}
                className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#DC2626] p-6 shadow-sm flex items-center gap-4"
              >
                <div className="w-12 h-12 rounded-[8px] bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[28px] leading-[34px] font-bold text-[#2B1F17] tabular-nums">
                    <CountUpValue target={resolutionPercent} ready={statsReady} decimals={1} suffix="%" />
                  </span>
                  <span className="text-[13px] font-medium text-[#4A3F35]">Resolution Rate</span>
                </div>
              </motion.article>
            </motion.div>
          )}
        </div>
      </motion.section>

      {/* 3. EXPLORE CIVIC SERVICES */}
      <motion.section
        id="services"
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative overflow-hidden py-16 bg-[#F3ECE2] border-b border-[#D8CCB9]"
      >
        <JaaliLatticeTexture id="jaali-services" color="#3D312A" opacityClass="opacity-[0.06]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="text-[28px] md:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-[#2B1F17]">
                Explore Civic Services
              </h2>
              <p className="text-[15px] leading-[24px] text-[#4A3F35]">
                Select a municipal category to report an issue directly to the assigned city department.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleReportClick()}
              className="self-start md:self-auto inline-flex items-center gap-1.5 text-[14px] font-bold text-[#3D312A] hover:text-[#B85D3B] transition-colors"
            >
              <span>Submit New Report</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <motion.div
            variants={staggerContainer(0.08)}
            initial={prefersReduced ? false : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, amount: 0.08 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 items-stretch"
          >
            {SERVICE_CARDS.map((card) => {
              const apiCat =
                categorySlaMap[card.id] || categorySlaMap[card.name.toLowerCase()];
              const slaText = apiCat?.slaHours ? `${apiCat.slaHours}h SLA` : card.cta;
              return (
                <motion.div
                  key={card.id}
                  variants={cardVariants}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleReportClick(apiCat?.name || card.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleReportClick(apiCat?.name || card.name);
                    }
                  }}
                  className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 flex flex-col justify-between gap-6 cursor-pointer transition-colors hover:border-[#B85D3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D312A]"
                >
                  <div className="flex flex-col gap-4">
                    {card.svg}
                    <div className="flex flex-col gap-2">
                      <h3 className="text-[18px] leading-[24px] font-bold text-[#2B1F17]">
                        {apiCat?.name || card.name}
                      </h3>
                      <p className="text-[13px] leading-[20px] text-[#4A3F35]">
                        {apiCat?.desc || card.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#D8CCB9] flex items-center justify-between">
                    <span className="text-[12px] font-bold text-[#3D312A]">
                      {slaText}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#B85D3B]" aria-hidden="true" />
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </motion.section>

      {/* 4. LIVE COMMUNITY ACTIVITY */}
      <motion.section
        id="community"
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative overflow-hidden py-16 bg-[#FAF6F0] border-b border-[#D8CCB9]"
      >
        <JaaliLatticeTexture id="jaali-community" color="#3D312A" opacityClass="opacity-[0.05]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div className="flex flex-col gap-2">
              <h2 className="text-[28px] md:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-[#2B1F17]">
                Live Community Activity
              </h2>
              <p className="text-[15px] leading-[24px] text-[#4A3F35]">
                Recent civic complaints reported by citizens. Click any card to inspect full resolution details.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Complaint status filters"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] self-start md:self-auto"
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
                    className={`rounded-[6px] px-4 py-1.5 text-[14px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#3D312A] text-[#FAF6F0]'
                        : 'text-[#4A3F35] hover:text-[#2B1F17]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="mb-6 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center justify-between gap-4">
              <span>Failed to load complaints: {error}</span>
              <button
                type="button"
                onClick={refreshComplaints}
                className="px-3 py-1.5 rounded-[6px] bg-white border border-red-300 text-red-800 text-[12px] font-semibold hover:bg-red-100"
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
                  className="rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] overflow-hidden animate-pulse"
                >
                  <div className="h-44 bg-[#E9DFD1]" />
                  <div className="p-6 space-y-3">
                    <div className="h-3 w-24 bg-[#E9DFD1] rounded" />
                    <div className="h-5 w-full bg-[#E9DFD1] rounded" />
                    <div className="h-3.5 w-32 bg-[#E9DFD1] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredComplaints.length === 0 ? (
            <div className="rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] p-10 text-center">
              <p className="text-[15px] text-[#43474D]">
                No complaints match the "{activeStatusTab}" filter right now.
              </p>
              <button
                type="button"
                onClick={() => setActiveStatusTab('All')}
                className="mt-4 inline-flex items-center gap-2 rounded-[8px] bg-[#0F1F3D] text-white px-5 py-2 text-[13px] font-semibold"
              >
                Show All Complaints
              </button>
            </div>
          ) : (
            <motion.div
              variants={staggerContainer(0.08)}
              initial={prefersReduced ? false : 'hidden'}
              whileInView="visible"
              viewport={{ once: true, amount: 0.08 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch"
            >
              {filteredComplaints.map((c) => {
                const imgSrc = c.imageUrl || getCategoryFallbackImage(c.category);
                return (
                  <motion.article
                    key={c.id}
                    variants={cardVariants}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/track?id=${encodeURIComponent(c.id)}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/track?id=${encodeURIComponent(c.id)}`);
                      }
                    }}
                    className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] overflow-hidden flex flex-col justify-between cursor-pointer transition-colors hover:border-[#B85D3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D312A]"
                  >
                    <div>
                      <div className="relative h-44 w-full overflow-hidden bg-[#E9DFD1]">
                        <img
                          src={imgSrc}
                          alt={c.title}
                          onError={(e) => {
                            e.currentTarget.src = getCategoryFallbackImage(c.category);
                          }}
                          className="w-full h-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#2B1F17]/55 to-transparent"
                        />
                        <span
                          role="status"
                          className={`absolute top-3 right-3 inline-flex items-center rounded-[4px] px-2.5 py-1 text-[12px] font-semibold ${getStatusBadgeClasses(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <div className="p-6 flex flex-col gap-2">
                        <span className="text-[12px] font-bold uppercase tracking-wider text-[#6B5D52]">
                          {c.category}
                        </span>
                        <h3 className="text-[18px] leading-[24px] font-bold text-[#2B1F17] line-clamp-2">
                          {c.title}
                        </h3>
                        <p className="text-[13px] leading-[20px] text-[#4A3F35] truncate">
                          {c.location || c.ward}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-5 pt-3 border-t border-[#D8CCB9] flex items-center justify-between">
                      <span className="font-mono text-[12px] text-[#4A3F35] tabular-nums">
                        {c.reportedAt}
                      </span>
                      <span className="text-[12px] font-bold text-[#3D312A]">
                        View Details
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          )}

          <div className="mt-8 flex justify-end">
            <Link
              to="/community"
              className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#3D312A] hover:text-[#B85D3B] transition-colors"
            >
              <span>Browse All Community Complaints</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* 5. HOW FIXMYCITY WORKS */}
      <motion.section
        id="how-it-works"
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative overflow-hidden py-16 bg-white border-b border-[#D8CCB9]"
      >
        <JaaliLatticeTexture id="jaali-how" color="#3D312A" opacityClass="opacity-[0.05]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex flex-col gap-2 max-w-2xl mb-8">
            <h2 className="text-[28px] md:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-[#2B1F17]">
              How FixMyCity Works
            </h2>
            <p className="text-[15px] leading-[24px] text-[#4A3F35]">
              From snapping a photo to verified municipal resolution, every step is tracked transparently.
            </p>
          </div>

          <motion.div
            variants={staggerContainer(0.14)}
            initial={prefersReduced ? false : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="relative grid grid-cols-1 md:grid-cols-4 gap-6 items-stretch"
          >
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-14 left-[12%] right-[12%] h-0.5 bg-[#D8CCB9]"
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
                badgeClass: 'bg-[#B85D3B] text-[#FAF6F0]',
              },
              {
                title: 'Department Assignment',
                desc: 'The complaint routes directly to the responsible municipal engineering team.',
                icon: UserCheck,
                badgeClass: 'bg-[#B39B80] text-[#2B1F17]',
              },
              {
                title: 'Resolution',
                desc: 'Receive completion confirmation and earn verified civic reward points.',
                icon: ShieldCheck,
                badgeClass: 'bg-[#3A543E] text-[#FAF6F0]',
              },
            ].map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.title}
                  variants={cardVariants}
                  className="relative z-10 h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] p-6 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-12 h-12 rounded-[8px] flex items-center justify-center ${step.badgeClass}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[#6B5D52]">
                      Step 0{index + 1}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <h3 className="text-[18px] leading-[24px] font-bold text-[#2B1F17]">
                      {step.title}
                    </h3>
                    <p className="text-[13px] leading-[20px] text-[#4A3F35]">
                      {step.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </motion.section>

      {/* 5B. WHERE FIXMYCITY CAN BE USED */}
      <ApplicationsSection />

      {/* 6. CITIZEN REWARDS SHOWCASE (Soft Saffron Tint) */}
      <motion.section
        initial={prefersReduced ? false : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.08 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative overflow-hidden py-16 bg-[#FFF8EB] border-b border-[#F59E0B]/25"
      >
        <JaaliLatticeTexture id="jaali-rewards" color="#B45309" opacityClass="opacity-[0.05]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8">
          <div className="rounded-[8px] bg-[#FAF6F0] text-[#2B1F17] p-8 md:p-12 border border-[#D8CCB9] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start rounded-[4px] bg-[#F4E3DC] text-[#8C3B2B] border border-[#B85D3B]/30 px-3.5 py-1.5">
                <Award className="w-4 h-4" aria-hidden="true" />
                <span className="text-[12px] font-bold uppercase tracking-wider">Civic Rewards Program</span>
              </div>

              <h2 className="text-[28px] md:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-[#2B1F17]">
                Earn Reward Points for Every Verified Contribution
              </h2>

              <p className="text-[16px] leading-[26px] text-[#4A3F35] max-w-prose">
                Active citizens help cities spot issues faster. When you submit verified reports, you earn reward points redeemable for city transit passes, vouchers, and recognition badges.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="rounded-[8px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#2B1F17] tabular-nums">
                    +15 pts
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    Verified Issue Report
                  </span>
                </div>
                <div className="rounded-[8px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#2B1F17]">
                    SLA Track
                  </span>
                  <span className="text-[13px] text-[#4A3F35]">
                    12h–48h Redressal Target
                  </span>
                </div>
                <div className="rounded-[8px] bg-[#F3ECE2] border border-[#D8CCB9] p-4 flex flex-col gap-1">
                  <span className="text-[22px] font-bold text-[#2B1F17]">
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
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#3D312A] text-[#FAF6F0] px-6 py-3 text-[14px] font-bold hover:bg-[#2B1F17] transition-colors"
                >
                  <span>Explore Citizen Rewards</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <div className="rounded-[8px] bg-[#E9DFD1] border border-[#D8CCB9] p-6 max-w-xs w-full flex flex-col items-center gap-4 text-center">
                <img
                  src="/images/ward-badge.jpg"
                  alt="FixMyCity Ward Champion civic achievement badge"
                  className="w-48 h-48 object-cover rounded-[8px]"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="text-[18px] font-bold text-[#2B1F17]">
                    Ward Champion Badge
                  </h3>
                  <p className="text-[13px] leading-[20px] text-[#4A3F35]">
                    Awarded to top civic contributors in each municipal ward.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
};

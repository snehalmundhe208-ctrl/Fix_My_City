import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

const STORY_STEPS = [
  {
    id: 'report',
    num: '01',
    title: 'Report',
    headline: 'Snap, geo-tag, and submit in seconds',
    description:
      'Citizens attach photo evidence, detect GPS coordinates, and submit an issue directly to the municipal intake desk.',
    icon: Camera,
    badge: 'Citizen Intake',
    mockTitle: 'New Grievance #CM-XXXX',
    mockLines: ['Category: Roads & Potholes', 'GPS: Auto-detected coordinates', 'Evidence: Photo attached'],
    statKey: 'total',
    statLabel: 'Total Complaints Registered',
  },
  {
    id: 'verify',
    num: '02',
    title: 'Verify',
    headline: 'Duplicate check & ward validation',
    description:
      'The portal checks nearby reports, assigns a unique ticket ID, and routes the grievance to the correct ward jurisdiction.',
    icon: ClipboardCheck,
    badge: 'Ward Validation',
    mockTitle: 'Ticket Verified & Logged',
    mockLines: ['Ward Jurisdiction Confirmed', 'SLA Target Clock Started', 'Live Tracking Link Issued'],
    statKey: 'pending',
    statLabel: 'Currently Queued / Pending',
  },
  {
    id: 'assign',
    num: '03',
    title: 'Assign',
    headline: 'Routed to an active field officer',
    description:
      'Supervisors dispatch the ticket to an available department engineer while tracking live active-case workload.',
    icon: UserCheck,
    badge: 'Field Dispatch',
    mockTitle: 'Officer Dispatched',
    mockLines: ['Department Engineering Team', 'Field Inspection Scheduled', 'Workload Counter Updated'],
    statKey: 'activeOfficers',
    statLabel: 'Active Field Officers',
  },
  {
    id: 'escalate',
    num: '04',
    title: 'Escalate',
    headline: 'Automatic SLA breach escalation',
    description:
      'If a deadline is missed, the escalation engine sends a 75% reminder and moves the ticket from L1 up to L4 or External Appeal.',
    icon: AlertTriangle,
    badge: 'SLA Enforcement',
    mockTitle: 'Escalation Chain Active',
    mockLines: ['L1 Ward Officer → L2 Dept Head', 'L3 Asst. Commissioner → L4', '75% SLA Reminder Logged'],
    statKey: 'slaBreached',
    statLabel: 'Escalated / SLA Breached Cases',
  },
  {
    id: 'resolve',
    num: '05',
    title: 'Resolve',
    headline: 'Verified closure with after-photo proof',
    description:
      'Officers cannot mark a ticket Resolved without uploading after-work photo proof and a resolution note for citizen sign-off.',
    icon: CheckCircle2,
    badge: 'Proof-Backed Closure',
    mockTitle: 'Resolved with Photo Proof',
    mockLines: ['After-Work Photo Uploaded', 'Officer Note Recorded', 'Citizen Satisfaction Check'],
    statKey: 'avgResolution',
    statLabel: 'Average Resolution Time',
  },
  {
    id: 'audit',
    num: '06',
    title: 'Audit',
    headline: 'Read-only oversight & public transparency',
    description:
      'Auditors inspect bottlenecks and ageing buckets while citizens view aggregate ward accountability on the Transparency portal.',
    icon: Eye,
    badge: 'Public Accountability',
    mockTitle: 'Transparency & Audit Desk',
    mockLines: ['Ageing Buckets (0–15+ Days)', 'Level Bottleneck Breakdown', 'Zero-PII Public Metrics'],
    statKey: 'resolutionRate',
    statLabel: 'Overall Resolution Rate',
  },
];

function formatLiveStat(step, stats, statsLoading) {
  if (statsLoading || !stats) return 'Loading...';
  if (step.statKey === 'total') return Number(stats.total ?? 0).toLocaleString();
  if (step.statKey === 'pending') return Number(stats.pending ?? 0).toLocaleString();
  if (step.statKey === 'activeOfficers') {
    const count = stats.activeOfficers ?? (Array.isArray(stats.officerWorkload) ? stats.officerWorkload.length : 0);
    return Number(count).toLocaleString();
  }
  if (step.statKey === 'slaBreached') return Number(stats.slaBreached ?? 0).toLocaleString();
  if (step.statKey === 'avgResolution') {
    if (stats.avgResolutionHours !== null && stats.avgResolutionHours !== undefined) {
      return `${stats.avgResolutionHours} hrs`;
    }
    return `${Number(stats.resolved ?? 0).toLocaleString()} resolved`;
  }
  if (step.statKey === 'resolutionRate') {
    const total = Number(stats.total ?? 0);
    const resolved = Number(stats.resolved ?? 0);
    return total > 0 ? `${((resolved / total) * 100).toFixed(1)}%` : '0.0%';
  }
  return '0';
}

const StepVisualCard = ({ step, liveStat }) => {
  const Icon = step.icon;
  return (
    <div className="rounded-[16px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#B85D3B] p-6 sm:p-8 shadow-md space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#D8CCB9] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[10px] bg-[#B85D3B] text-[#FAF6F0] flex items-center justify-center shrink-0 shadow-sm">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B85D3B]">
              Step {step.num} &bull; {step.badge}
            </span>
            <h4 className="text-base font-bold text-[#2B1F17]">{step.mockTitle}</h4>
          </div>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#E9DFD1] text-[#3D312A] border border-[#D8CCB9]">
          Live Workflow
        </span>
      </div>

      <div className="space-y-2.5">
        {step.mockLines.map((line, i) => (
          <div
            key={line}
            className="flex items-center gap-3 rounded-[10px] bg-[#F3ECE2] border border-[#D8CCB9] px-3.5 py-2.5 text-xs font-semibold text-[#2B1F17]"
          >
            <span className="w-5 h-5 rounded-full bg-[#3D312A] text-[#FAF6F0] text-[10px] font-bold flex items-center justify-center shrink-0">
              {i + 1}
            </span>
            <span>{line}</span>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-[#D8CCB9] flex items-center justify-between gap-4">
        <span className="text-xs font-semibold text-[#6B5D52]">{step.statLabel}</span>
        <span className="text-lg font-extrabold text-[#B85D3B] tabular-nums">
          {liveStat}
        </span>
      </div>
    </div>
  );
};

export const ScrollStorySection = ({ stats, statsLoading }) => {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });
  const progressScale = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (prefersReduced) return;
    const idx = Math.min(
      STORY_STEPS.length - 1,
      Math.max(0, Math.floor(latest * STORY_STEPS.length))
    );
    setActiveIndex(idx);
  });

  const activeStep = STORY_STEPS[activeIndex] || STORY_STEPS[0];

  return (
    <section
      id="scroll-story"
      aria-label="Six-stage grievance lifecycle"
      className="relative bg-gradient-to-b from-[#FAF6F0] via-[#EFE6D8] to-[#FAF6F0] border-b border-[#D8CCB9] py-14 lg:py-16"
    >
      {/* Clipped decorative background wrapper so section overflow never breaks position:sticky */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#E8890C]/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#B85D3B]/10 blur-3xl" />
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.06]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="jaali-scroll-story" width="48" height="48" patternUnits="userSpaceOnUse">
              <path
                d="M24 0L48 24L24 48L0 24Z M24 8L40 24L24 40L8 24Z M0 0L8 8M48 0L40 8M48 48L40 40M0 48L8 40"
                fill="none"
                stroke="#3D312A"
                strokeWidth="1"
              />
              <circle cx="24" cy="24" r="2" fill="#B85D3B" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#jaali-scroll-story)" />
        </svg>
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-24 text-[#3D312A]/[0.05]"
          fill="currentColor"
        >
          <path d="M0 120V84H72V62H124V84H180V44H236V84H296V68H352V36H412V84H476V58H536V84H600V30H668V84H732V52H796V84H860V40H928V84H992V64H1056V84H1120V46H1184V84H1248V56H1312V84H1376V68H1440V120H0Z" />
        </svg>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8">
        <div className="max-w-2xl mb-10">
          <div className="inline-flex items-center gap-2 rounded-[4px] bg-[#FAF6F0] text-[#2B1F17] border border-[#D8CCB9] border-l-4 border-l-[#B85D3B] px-3 py-1 mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B85D3B]" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-wider">End-to-End Civic Lifecycle</span>
          </div>
          <h2 className="text-[28px] md:text-[32px] font-bold leading-[1.2] text-[#2B1F17]">
            From Complaint to Verified Audit
          </h2>
          <p className="text-[15px] text-[#4A3F35] mt-2">
            Scroll through the six accountability stages backed by live portal metrics.
          </p>
        </div>

        {/* Desktop Sticky Scroll Story (disabled into stacked view if prefers-reduced-motion) */}
        {!prefersReduced && (
          <div ref={containerRef} className="hidden lg:block relative min-h-[165vh]">
            <div className="sticky top-24 space-y-6">
              {/* Top Progress Line */}
              <div className="w-full h-1.5 bg-[#E9DFD1] rounded-full overflow-hidden border border-[#D8CCB9]/60">
                <motion.div
                  style={{ scaleX: progressScale }}
                  className="h-full w-full origin-left bg-[#B85D3B]"
                />
              </div>

              {/* Step Selector Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {STORY_STEPS.map((st, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                        isActive
                          ? 'bg-[#3D312A] text-[#FAF6F0] border-[#3D312A] shadow-sm'
                          : 'bg-[#FAF6F0] text-[#4A3F35] border-[#D8CCB9] hover:border-[#B85D3B] hover:text-[#2B1F17]'
                      }`}
                    >
                      {st.num}. {st.title}
                    </button>
                  );
                })}
              </div>

              {/* Two-column Sticky Content */}
              <div className="grid grid-cols-12 gap-8 items-center pt-2">
                <div className="col-span-6 space-y-5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStep.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: 0.25, ease: 'easeOut' }}
                      className="space-y-4"
                    >
                      <span className="text-xs font-extrabold uppercase tracking-widest text-[#B85D3B]">
                        Stage {activeStep.num} of 06 &mdash; {activeStep.title}
                      </span>
                      <h3 className="text-3xl font-extrabold text-[#2B1F17] leading-tight">
                        {activeStep.headline}
                      </h3>
                      <p className="text-base text-[#4A3F35] leading-relaxed">
                        {activeStep.description}
                      </p>

                      <div className="inline-flex items-center gap-3 rounded-[12px] bg-[#FAF6F0] border border-[#D8CCB9] px-4 py-3 shadow-sm">
                        <MapPin className="w-4 h-4 text-[#B85D3B] shrink-0" aria-hidden="true" />
                        <div className="flex flex-col">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5D52]">
                            {activeStep.statLabel}
                          </span>
                          <span className="text-xl font-extrabold text-[#2B1F17] tabular-nums">
                            {formatLiveStat(activeStep, stats, statsLoading)}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="col-span-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStep.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.25, ease: 'easeOut' }}
                    >
                      <StepVisualCard
                        step={activeStep}
                        liveStat={formatLiveStat(activeStep, stats, statsLoading)}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile (and Reduced-Motion Fallback) Stacked Layout */}
        <div className={`${prefersReduced ? 'grid' : 'grid lg:hidden'} grid-cols-1 md:grid-cols-2 gap-6`}>
          {STORY_STEPS.map((st) => (
            <div key={st.id} className="space-y-3">
              <div className="space-y-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#B85D3B]">
                  {st.num}. {st.title}
                </span>
                <h3 className="text-lg font-bold text-[#2B1F17]">{st.headline}</h3>
                <p className="text-xs text-[#4A3F35]">{st.description}</p>
              </div>
              <StepVisualCard step={st} liveStat={formatLiveStat(st, stats, statsLoading)} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

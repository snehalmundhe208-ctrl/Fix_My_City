import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Building2,
  Cpu,
  GraduationCap,
  Landmark,
  MapPin,
  Users,
} from 'lucide-react';
import { FIXMYCITY_APPLICATIONS } from '../../content/applications';

const ICON_MAP = {
  Landmark,
  Cpu,
  Building2,
  GraduationCap,
  Users,
  MapPin,
};

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' },
  },
};

export const ApplicationsSection = ({ embedded = false }) => {
  const prefersReduced = useReducedMotion();

  const content = (
    <div className={embedded ? 'space-y-6' : 'max-w-7xl mx-auto px-4 md:px-8'}>
      <div className="flex flex-col gap-2 max-w-3xl mb-8">
        <div className="inline-flex items-center gap-2 self-start rounded-[4px] bg-[#FAF6F0] text-[#0F1F3D] border border-[#D8CCB9] border-l-4 border-l-[#E8890C] px-3 py-1">
          <span className="text-[11px] font-bold uppercase tracking-wider">
            Adaptable Civic Architecture
          </span>
        </div>
        <h2 className="text-[26px] md:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-[#0F1F3D]">
          Where FixMyCity Can Be Used
        </h2>
        <p className="text-[15px] leading-[24px] text-[#4A3F35]">
          Configurable categories and escalation levels let the same platform adapt to different organisations.
        </p>
      </div>

      <motion.div
        variants={containerVariants}
        initial={prefersReduced ? false : 'hidden'}
        whileInView="visible"
        viewport={{ once: true, amount: 0.08 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch"
      >
        {FIXMYCITY_APPLICATIONS.map((item) => {
          const Icon = ICON_MAP[item.icon] || Building2;
          return (
            <motion.article
              key={item.id}
              variants={itemVariants}
              whileHover={prefersReduced ? undefined : { y: -4 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="h-full rounded-[8px] bg-[#FAF6F0] border border-[#D8CCB9] border-t-4 border-t-[#E8890C] p-6 flex flex-col justify-between gap-4 transition-colors hover:border-[#0F1F3D]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="w-11 h-11 rounded-[8px] bg-[#F3ECE2] border border-[#D8CCB9] text-[#0F1F3D] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="inline-flex items-center justify-center rounded-[4px] bg-[#0F1F3D] text-[#FAF6F0] px-2.5 py-1 text-[11px] font-bold tracking-wider tabular-nums">
                  {item.number}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h3 className="text-[18px] leading-[24px] font-bold text-[#0F1F3D]">
                  {item.title}
                </h3>
                <p className="text-[13px] leading-[20px] text-[#4A3F35]">
                  {item.description}
                </p>
              </div>
            </motion.article>
          );
        })}
      </motion.div>
    </div>
  );

  if (embedded) {
    return (
      <section aria-label="Where FixMyCity Can Be Used" className="pt-2">
        {content}
      </section>
    );
  }

  return (
    <motion.section
      id="applications"
      aria-label="Where FixMyCity Can Be Used"
      initial={prefersReduced ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="relative overflow-hidden py-16 bg-[#F3ECE2] border-b border-[#D8CCB9]"
    >
      {content}
    </motion.section>
  );
};

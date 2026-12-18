import React from 'react';
import { Link } from 'react-router-dom';
import { PhoneCall, ShieldCheck, Mail, MapPin, Globe, Type, Info } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { CityPinLogo } from '../common/CityPinLogo';

export const Footer = () => {
  const { lang, setLang } = useLanguage();
  const { fontSize, setFontSize } = useAccessibility();

  return (
    <footer className="bg-navy-800 text-gray-200 border-t-4 border-portal-saffron mt-12">
      <div className="portal-container pt-10 pb-6">
        {/* 4 Columns: About, Citizen Interface, Other Links, Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-navy-700">
          {/* Col 1: About */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <CityPinLogo className="w-10 h-10 shrink-0 border border-navy-600 rounded-portal" />
              <div>
                <span className="text-lg font-bold tracking-tight text-white block leading-tight">
                  FixMyCity
                </span>
                <span className="text-xs text-gray-300 font-medium">
                  Citizen Civic Services Portal
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-200 leading-relaxed">
              FixMyCity enables residents to report local civic grievances, monitor SLA-backed field redressal, participate in ward discussions, and earn community rewards.
            </p>

            <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Public Grievance &amp; SLA Portal</span>
            </div>
          </div>

          {/* Col 2: Citizen Interface */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 pb-1.5 border-b border-navy-700">
              Citizen Interface
            </h4>
            <ul className="space-y-1 text-sm text-gray-200">
              <li>
                <Link to="/report" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Report an Issue
                </Link>
              </li>
              <li>
                <Link to="/track" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Track Complaint Status
                </Link>
              </li>
              <li>
                <Link to="/community" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Community Discussions
                </Link>
              </li>
              <li>
                <Link to="/services" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Civic Services Directory
                </Link>
              </li>
              <li>
                <Link to="/rewards" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Citizen Rewards
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Other Links */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 pb-1.5 border-b border-navy-700">
              Other Links
            </h4>
            <ul className="space-y-1 text-sm text-gray-200">
              <li>
                <Link to="/dashboard" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Citizen Dashboard
                </Link>
              </li>
              <li>
                <Link to="/admin" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Admin Console
                </Link>
              </li>
              <li>
                <Link to="/about" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Citizen Charter &amp; SLA
                </Link>
              </li>
              <li>
                <Link to="/contact" className="inline-flex items-center min-h-[38px] hover:text-amber-300 hover:underline transition-colors">
                  Ward Helplines
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 pb-1.5 border-b border-navy-700">
              Contact
            </h4>
            <div className="space-y-3 text-sm text-gray-200">
              <div className="flex items-start gap-2.5">
                <PhoneCall className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="text-white font-bold block text-sm">1800-120-2255</span>
                  <span className="text-xs text-gray-300">24x7 Toll-Free Civic Helpline</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="text-white block font-medium text-xs">help@fixmycity.org</span>
                  <span className="text-xs text-gray-300">Grievance Escalation Desk</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-xs text-gray-300 leading-normal">
                  Central Citizen Services Center, Civic Square
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Accessibility & Language Bar */}
        <div className="py-3 border-b border-navy-700 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-gray-200 font-medium">
              <Globe className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Language:
            </span>
            <div className="inline-flex rounded-[2px] bg-navy-900 p-0.5 border border-navy-700">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-2.5 rounded-[2px] text-xs transition-colors ${
                  lang === 'en' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`min-h-[36px] px-2.5 rounded-[2px] text-xs transition-colors ${
                  lang === 'hi' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang('mr')}
                className={`min-h-[36px] px-2.5 rounded-[2px] text-xs transition-colors ${
                  lang === 'mr' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
              >
                मराठी
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-gray-200 font-medium">
              <Type className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Text Size:
            </span>
            <div className="inline-flex rounded-[2px] bg-navy-900 p-0.5 border border-navy-700">
              <button
                type="button"
                onClick={() => setFontSize('sm')}
                className={`min-w-[36px] min-h-[36px] px-2 rounded-[2px] text-xs transition-colors ${
                  fontSize === 'sm' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
                title="Small font"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSize('base')}
                className={`min-w-[36px] min-h-[36px] px-2 rounded-[2px] text-xs transition-colors ${
                  fontSize === 'base' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
                title="Default font"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setFontSize('lg')}
                className={`min-w-[36px] min-h-[36px] px-2 rounded-[2px] text-xs transition-colors ${
                  fontSize === 'lg' ? 'bg-white text-navy-900 font-bold' : 'text-gray-200 hover:text-white'
                }`}
                title="Large font"
              >
                A+
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Copyright, Privacy Policy & Required Demo Notice */}
        <div className="pt-4 space-y-3">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-[2px] bg-navy-900 border border-navy-700 text-xs text-amber-200 font-medium">
            <Info className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Demo project, official government website nahi hai.</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-300">
            <p>© 2026 FixMyCity Platform. Designed for transparent civic participation.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/about" className="hover:text-white hover:underline transition-colors">
                Privacy Policy
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/about" className="hover:text-white hover:underline transition-colors">
                SLA Charter
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/contact" className="hover:text-white hover:underline transition-colors">
                Contact Desk
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

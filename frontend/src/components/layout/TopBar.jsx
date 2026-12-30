import React from 'react';
import { Link } from 'react-router-dom';
import { useCivic } from '../../context/CivicContext';

export const TopBar = () => {
  const { portalContent } = useCivic();
  const helpline = portalContent?.orgSettings?.helpline;
  return (
    <div className="w-full select-none">
      {/* Thin civic strip */}
      <div className="gov-tricolor-strip" aria-hidden="true" />

      {/* Slim Dark Navy Utility Bar */}
      <div className="bg-navy-900 text-gray-100 text-xs border-b border-navy-700">
        <div className="portal-container flex flex-wrap items-center justify-between gap-2 py-1">
          {/* Left: Skip to main content + 3 compact utility links */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="#main-content"
              className="inline-flex items-center min-h-[36px] px-1.5 text-xs font-semibold text-amber-300 hover:text-white underline underline-offset-2 rounded-[2px] focus-visible:ring-2 focus-visible:ring-white"
            >
              Skip to main content
            </a>
            <span className="text-navy-200/40 hidden sm:inline" aria-hidden="true">|</span>
            <Link
              to="/track"
              className="hidden sm:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
            >
              Track Grievance
            </Link>
            <span className="text-navy-200/40 hidden md:inline" aria-hidden="true">|</span>
            <Link
              to="/about"
              className="hidden md:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
            >
              Citizen Charter
            </Link>
            {helpline && (
              <>
                <span className="text-navy-200/40 hidden md:inline" aria-hidden="true">|</span>
                <Link
                  to="/contact"
                  className="hidden md:inline-flex items-center min-h-[36px] px-1.5 text-xs text-gray-200 hover:text-white hover:underline"
                >
                  Helpline: {helpline}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

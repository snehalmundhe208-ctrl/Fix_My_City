import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/**
 * Purely presentational gov-portal breadcrumb + flat page-title bar for inner pages.
 */
export const PageHeader = ({ title, subtitle, breadcrumb = [], rightContent = null }) => {
  return (
    <div className="bg-[#FAF6F0] border border-[#D8CCB9] rounded-[16px] mb-6 overflow-hidden">
      <div className="px-4 sm:px-6 py-2.5 bg-[#E9DFD1] border-b border-[#D8CCB9]">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C5045]">
          <Link to="/" className="font-semibold text-[#3D312A] hover:underline">
            Home
          </Link>
          {breadcrumb.map((item, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3.5 h-3.5 text-[#5C5045] shrink-0" aria-hidden="true" />
              {item.to ? (
                <Link to={item.to} className="font-medium text-[#3D312A] hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span className="font-semibold text-[#2B211B]">{item.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div className="px-4 sm:px-6 py-4 sm:py-5 border-l-4 border-[#B39B80] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#2B211B] tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-portal-textMuted mt-1">
              {subtitle}
            </p>
          )}
        </div>
        {rightContent && <div className="shrink-0">{rightContent}</div>}
      </div>
    </div>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import { useCivic } from '../../context/CivicContext';

export const Footer = () => {
  const { portalContent } = useCivic();
  const helpline = portalContent?.orgSettings?.helpline;
  return (
    <footer className="bg-[#E9DFD1] text-[#001428] border-t border-[#D8CCB9] pt-14 pb-8">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#D8CCB9]">
          {/* Brand Identity */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect width="40" height="40" rx="10" fill="#0F2942" />
                <path d="M25.5 9C21.91 9 19 11.91 19 15.5C19 20.38 25.5 27.5 25.5 27.5C25.5 27.5 32 20.38 32 15.5C32 11.91 29.09 9 25.5 9Z" fill="#EA580C" />
                <path d="M23 15.5L24.75 17.25L28.25 13.75" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="text-[18px] font-bold text-[#001428]">FixMyCity</span>
            </div>
            <p className="text-[13px] leading-[20px] text-[#4A3F35]">
              An integrated smart-city civic grievance and community transparency platform connecting citizens with municipal authorities.
            </p>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[16px] font-semibold text-[#001428] mb-1">Quick Links</h3>
            <Link to="/" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Home
            </Link>
            <Link to="/services" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Civic Services
            </Link>
            <Link to="/community" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Community Activity
            </Link>
            <Link to="/track" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Track Complaint
            </Link>
          </div>

          {/* Civic Services */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[16px] font-semibold text-[#001428] mb-1">Civic Services</h3>
            <Link to="/report" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Roads &amp; Potholes
            </Link>
            <Link to="/report" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Garbage &amp; Sanitation
            </Link>
            <Link to="/report" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Stormwater Drainage
            </Link>
            <Link to="/report" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Water Supply &amp; Streetlights
            </Link>
          </div>

          {/* Help Centre & Contact */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-[16px] font-semibold text-[#001428] mb-1">Help Centre &amp; Contact</h3>
            {helpline && (
              <span className="text-[13px] text-[#4A3F35]">24x7 Civic Helpline: {helpline}</span>
            )}
            <span className="text-[13px] text-[#4A3F35]">Email: fixmycity.web@gmail.com</span>
            <Link to="/contact" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Central Citizen Services Center
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[13px] text-[#4A3F35]">
            © 2026 FixMyCity Municipal Smart-City Initiative. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/about" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Privacy Policy
            </Link>
            <Link to="/about" className="text-[13px] text-[#4A3F35] hover:text-[#001428] transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

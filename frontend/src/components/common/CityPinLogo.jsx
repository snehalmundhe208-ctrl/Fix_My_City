import React from 'react';

/**
 * Simple original civic city-and-pin logo SVG (no official government emblems).
 */
export const CityPinLogo = ({ className = 'w-10 h-10', alt = 'FixMyCity logo' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      className={className}
      role="img"
      aria-label={alt}
    >
      <rect width="40" height="40" rx="8" fill="#0F1F3D" />
      {/* Thin civic tricolor accent bar along top edge inside tile */}
      <rect x="4" y="4" width="10.6" height="2" rx="1" fill="#FF9933" />
      <rect x="14.7" y="4" width="10.6" height="2" rx="1" fill="#FFFFFF" />
      <rect x="25.4" y="4" width="10.6" height="2" rx="1" fill="#138808" />

      {/* Outer map pin silhouette */}
      <path
        d="M20 9.5c-5.25 0-9.5 4.25-9.5 9.5 0 6.55 9.5 15.2 9.5 15.2S29.5 25.55 29.5 19c0-5.25-4.25-9.5-9.5-9.5z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Simple 3-building city skyline inside the pin */}
      <rect x="14.5" y="16.5" width="3" height="6.5" rx="0.5" fill="#FF9933" />
      <rect x="18.5" y="13.5" width="3" height="9.5" rx="0.5" fill="#FFFFFF" />
      <rect x="22.5" y="15.5" width="3" height="7.5" rx="0.5" fill="#138808" />
    </svg>
  );
};

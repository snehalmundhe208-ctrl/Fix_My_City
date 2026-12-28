import React, { useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { apiClient } from '../../api/client';

export const DemoModeBanner = () => {
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get('/meta')
      .then((res) => {
        if (!cancelled && res?.demo_mode) {
          setIsDemoMode(true);
        }
      })
      .catch(() => {
        // Ignore if meta endpoint unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isDemoMode) return null;

  return (
    <div
      role="status"
      className="w-full bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-1.5 text-center text-xs font-bold tracking-wide flex items-center justify-center gap-2 z-50"
    >
      <FlaskConical className="w-3.5 h-3.5 text-amber-800 shrink-0" aria-hidden="true" />
      <span>DEMO DATA: simulated historical data</span>
    </div>
  );
};

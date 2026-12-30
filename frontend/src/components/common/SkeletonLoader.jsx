import React from 'react';

export const ListSkeleton = ({ rows = 4 }) => (
  <div className="divide-y divide-[#D8CCB9] dark:divide-slate-700" aria-busy="true" aria-label="Loading list">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="p-4 sm:p-5 flex items-center justify-between gap-4 animate-pulse">
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#E9DFD1] dark:bg-slate-700 shrink-0" />
          <div className="space-y-2 flex-1 min-w-0">
            <div className="h-4 w-2/3 bg-[#E9DFD1] dark:bg-slate-700 rounded" />
            <div className="h-3 w-1/3 bg-[#E9DFD1] dark:bg-slate-700 rounded" />
          </div>
        </div>
        <div className="h-6 w-20 bg-[#E9DFD1] dark:bg-slate-700 rounded-full shrink-0" />
      </div>
    ))}
  </div>
);

export const CardGridSkeleton = ({ cards = 4 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" aria-busy="true" aria-label="Loading cards">
    {Array.from({ length: cards }).map((_, i) => (
      <div
        key={i}
        className="rounded-[8px] bg-[#FAF6F0] dark:bg-slate-800 border border-[#D8CCB9] dark:border-slate-700 overflow-hidden animate-pulse"
      >
        <div className="h-40 bg-[#E9DFD1] dark:bg-slate-700" />
        <div className="p-5 space-y-3">
          <div className="h-3 w-20 bg-[#E9DFD1] dark:bg-slate-700 rounded" />
          <div className="h-5 w-full bg-[#E9DFD1] dark:bg-slate-700 rounded" />
          <div className="h-3.5 w-28 bg-[#E9DFD1] dark:bg-slate-700 rounded" />
        </div>
      </div>
    ))}
  </div>
);

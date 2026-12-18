import React from 'react';
import { Clock, CircleDot, Check } from 'lucide-react';

export const Timeline = ({ items = [] }) => {
  return (
    <div className="relative pl-7 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-portal-border">
      {items.map((item, index) => {
        const isCompleted = item.status === 'completed';
        const isCurrent = item.status === 'current';
        const isPending = item.status === 'pending';

        return (
          <div key={index} className="relative flex items-start">
            {/* Dot indicator */}
            <div className="absolute -left-7 sm:-left-8 flex items-center justify-center">
              {isCompleted ? (
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-status-resolvedText text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" aria-hidden="true" />
                </div>
              ) : isCurrent ? (
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-portal-saffron text-navy-950 flex items-center justify-center border-2 border-navy-800">
                  <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" aria-hidden="true" />
                </div>
              ) : (
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-portal-surfaceMuted border border-portal-borderStrong text-portal-textMuted flex items-center justify-center">
                  <CircleDot className="w-3 h-3" aria-hidden="true" />
                </div>
              )}
            </div>

            {/* Content */}
            <div className="min-w-0 flex-1 ml-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <h5 className={`text-sm sm:text-base font-semibold ${
                  isCurrent ? 'text-status-pendingText' : isCompleted ? 'text-portal-text' : 'text-portal-textMuted'
                }`}>
                  {item.step}
                  {isCurrent && (
                    <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-[2px] text-xs font-semibold bg-status-pendingBg text-status-pendingText border border-status-pendingBorder/60">
                      Current Stage
                    </span>
                  )}
                </h5>
                <span className="text-xs font-medium text-portal-textMuted shrink-0">
                  {item.time}
                </span>
              </div>
              {item.desc && (
                <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${
                  isPending ? 'text-portal-textMuted' : 'text-portal-textSecondary'
                }`}>
                  {item.desc}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

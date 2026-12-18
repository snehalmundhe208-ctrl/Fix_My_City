import React from 'react';

export const StatCard = ({ icon: Icon, label, value, subtext, iconBg = "bg-navy-50 text-navy-800 border border-navy-200", valueColor = "text-navy-800" }) => {
  return (
    <div className="bg-white rounded-card border border-portal-border p-5 flex items-center justify-between gap-4">
      <div>
        <p className="text-xs font-bold text-portal-textMuted uppercase tracking-wider mb-1">{label}</p>
        <p className={`text-2xl sm:text-3xl font-bold tracking-tight ${valueColor}`}>{value}</p>
        {subtext && (
          <p className="text-xs text-portal-textMuted mt-1 flex items-center gap-1">{subtext}</p>
        )}
      </div>
      {Icon && (
        <div className={`w-11 h-11 rounded-portal flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
    </div>
  );
};

import React from 'react';

export const StatusPill = ({ status, className = "" }) => {
  const normalized = (status || "").toLowerCase().trim();

  if (normalized === 'submitted' || normalized === 'pending') {
    return (
      <span className={`status-pending ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-pendingText"></span>
        {normalized === 'pending' ? 'Pending' : 'Submitted'}
      </span>
    );
  }

  if (normalized === 'assigned') {
    return (
      <span className={`status-in-progress ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-progressText"></span>
        Assigned
      </span>
    );
  }

  if (normalized === 'in progress' || normalized === 'in-progress') {
    return (
      <span className={`status-in-progress ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-progressText"></span>
        In Progress
      </span>
    );
  }

  if (normalized === 'resolved') {
    return (
      <span className={`status-resolved ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-resolvedText"></span>
        Resolved
      </span>
    );
  }

  if (normalized === 'closed') {
    return (
      <span className={`status-resolved ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-resolvedText"></span>
        Closed
      </span>
    );
  }

  if (normalized === 'breached') {
    return (
      <span className={`status-breached ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-status-breachedText"></span>
        Breached
      </span>
    );
  }

  return (
    <span className={`status-badge bg-portal-surfaceMuted text-portal-textSecondary border-portal-border ${className}`}>
      {status}
    </span>
  );
};

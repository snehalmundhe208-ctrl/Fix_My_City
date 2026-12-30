import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AccessDenied403 } from './AccessDenied403';

/**
 * Ensures user is authenticated (either Citizen or Admin).
 * Unauthenticated visitors are redirected to /login with redirect query param.
 */
export const RequireAuth = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const returnUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${returnUrl}`} replace />;
  }

  return children;
};

/**
 * Ensures the user has the Citizen role.
 * Admin users attempting to access citizen-specific pages are redirected or shown 403.
 */
export const RequireCitizen = ({ children }) => {
  const { isAuthenticated, isCitizen, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const returnUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${returnUrl}`} replace />;
  }

  if (isAdmin) {
    // Admin cannot access citizen personal pages
    return <Navigate to="/admin" replace />;
  }

  if (!isCitizen) {
    return <AccessDenied403 />;
  }

  return children;
};

/**
 * Ensures the user has the Admin role.
 * Citizen users attempting to access admin endpoints/pages get 403 page.
 */
export const RequireAdmin = ({ children }) => {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const returnUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${returnUrl}`} replace />;
  }

  if (!isAdmin) {
    return <AccessDenied403 />;
  }

  return children;
};

export const RequireRoles = ({ allowedRoles = [], children }) => {
  const { isAuthenticated, currentUser } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const returnUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${returnUrl}`} replace />;
  }

  if (!allowedRoles.includes(currentUser?.role || '')) {
    return <AccessDenied403 />;
  }

  return children;
};

export const RequireSuperAdmin = ({ children }) => (
  <RequireRoles allowedRoles={['SuperAdmin', 'Admin']}>{children}</RequireRoles>
);

export const RequireOfficer = ({ children }) => (
  <RequireRoles allowedRoles={['Officer', 'SuperAdmin', 'Admin']}>{children}</RequireRoles>
);

export const RequireAuditor = ({ children }) => (
  <RequireRoles allowedRoles={['Auditor', 'SuperAdmin', 'Admin']}>{children}</RequireRoles>
);

/**
 * Redirects authenticated users away from guest-only pages like /login and /register.
 */
export const GuestOnly = ({ children }) => {
  const { isAuthenticated, isAdmin, isAuditor, isOfficer } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    const searchParams = new URLSearchParams(location.search);
    const redirect = searchParams.get('redirect');
    if (redirect) {
      return <Navigate to={redirect} replace />;
    }
    const target = isAuditor ? "/admin/auditor" : isOfficer ? "/admin/escalation" : isAdmin ? "/admin" : "/dashboard";
    return <Navigate to={target} replace />;
  }

  return children;
};

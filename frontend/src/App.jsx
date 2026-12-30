import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import { PublicLayout } from './components/layout/PublicLayout';
import { CitizenLayout } from './components/layout/CitizenLayout';
import { AdminLayout } from './components/layout/AdminLayout';

// Route Guards & Common
import {
  RequireAuth,
  RequireCitizen,
  RequireAdmin,
  RequireSuperAdmin,
  RequireOfficer,
  RequireAuditor,
  RequireRoles,
  GuestOnly,
} from './components/common/RouteGuards';
import { AccessDenied403 } from './components/common/AccessDenied403';

// Public Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { MfaPage } from './pages/MfaPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { CivicServicesPage } from './pages/CivicServicesPage';
import { CommunityComplaintsPage } from './pages/CommunityComplaintsPage';
import { ComplaintTrackingPage } from './pages/ComplaintTrackingPage';
import { AboutUsPage } from './pages/AboutUsPage';
import { ContactPage } from './pages/ContactPage';
import { TransparencyPage } from './pages/TransparencyPage';

// Citizen Pages
import { CitizenDashboard } from './pages/CitizenDashboard';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { CitizenRewardsPage } from './pages/CitizenRewardsPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

// Admin Pages
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminQueuePage } from './pages/admin/AdminQueuePage';
import { AdminOfficersPage } from './pages/admin/AdminOfficersPage';
import { AdminCitizensPage } from './pages/admin/AdminCitizensPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminEscalationQueuePage } from './pages/admin/AdminEscalationQueuePage';
import { AdminEscalationSettingsPage } from './pages/admin/AdminEscalationSettingsPage';
import { AdminAuditorPage } from './pages/admin/AdminAuditorPage';
import { AdminModelCardPage } from './pages/admin/AdminModelCardPage';

function App() {
  return (
    <Routes>
      {/* 1. Public / Guest Layout */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/services" element={<CivicServicesPage />} />
        <Route path="/community" element={<CommunityComplaintsPage />} />
        <Route path="/track" element={<ComplaintTrackingPage />} />
        <Route path="/transparency" element={<TransparencyPage />} />
        <Route path="/about" element={<AboutUsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/403" element={<AccessDenied403 />} />

        {/* Guest-only Auth Pages */}
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />
        <Route path="/mfa" element={<MfaPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* 2. Citizen Protected Layout */}
      <Route
        element={
          <RequireCitizen>
            <CitizenLayout />
          </RequireCitizen>
        }
      >
        <Route path="/dashboard" element={<CitizenDashboard />} />
        <Route path="/report" element={<ReportIssuePage />} />
        <Route path="/my-complaints" element={<MyComplaintsPage />} />
        <Route path="/rewards" element={<CitizenRewardsPage />} />
        <Route path="/profile" element={<ProfileSettingsPage />} />

        {/* Aliases for citizen navigation */}
        <Route path="/dashboard/complaints" element={<Navigate to="/my-complaints" replace />} />
        <Route path="/dashboard/settings" element={<Navigate to="/profile" replace />} />
      </Route>

      {/* 3. Admin Protected Layout (Completely separate dark navy console) */}
      <Route
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route path="/admin" element={<RequireSuperAdmin><AdminOverviewPage /></RequireSuperAdmin>} />
        <Route path="/admin/escalation" element={<RequireRoles allowedRoles={['SuperAdmin', 'Admin', 'Officer', 'Auditor']}><AdminEscalationQueuePage /></RequireRoles>} />
        <Route path="/admin/escalation-settings" element={<RequireSuperAdmin><AdminEscalationSettingsPage /></RequireSuperAdmin>} />
        <Route path="/admin/auditor" element={<RequireAuditor><AdminAuditorPage /></RequireAuditor>} />
        <Route path="/admin/model-card" element={<RequireRoles allowedRoles={['SuperAdmin', 'Admin', 'Officer', 'Auditor']}><AdminModelCardPage /></RequireRoles>} />
        <Route path="/admin/queue" element={<RequireOfficer><AdminQueuePage /></RequireOfficer>} />
        <Route path="/admin/officers" element={<RequireSuperAdmin><AdminOfficersPage /></RequireSuperAdmin>} />
        <Route path="/admin/citizens" element={<RequireSuperAdmin><AdminCitizensPage /></RequireSuperAdmin>} />
        <Route path="/admin/reports" element={<RequireSuperAdmin><AdminReportsPage /></RequireSuperAdmin>} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;

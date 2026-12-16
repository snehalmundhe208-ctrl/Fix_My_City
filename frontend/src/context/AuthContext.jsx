import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const AuthContext = createContext();

export const CITIZEN_DEMO_USER = {
  id: "usr-citizen-1",
  name: "Amit Sharma",
  email: "amit.sharma@example.com",
  role: "Citizen",
  phone: "+91 98220 12345",
  ward: "Ward 12",
  initials: "AS",
  avatarBg: "bg-navy-800 text-white"
};

export const ADMIN_DEMO_USER = {
  id: "usr-admin-1",
  name: "Sunil K. Verma",
  email: "admin@fixmycity.org",
  role: "Admin",
  phone: "+91 98110 55667",
  ward: "Central Ward",
  designation: "Central Civic Command Administrator",
  initials: "SV",
  avatarBg: "bg-emerald-700 text-white"
};

export const AuthProvider = ({ children }) => {
  // State: Guest by default unless an active token and user are saved
  const [currentUser, setCurrentUser] = useState(() => {
    const token = localStorage.getItem('fixmycity_token');
    const saved = localStorage.getItem('fixmycity_user');
    if (token && saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [pendingMfaUser, setPendingMfaUser] = useState(null);

  // Sync user state to localStorage
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('fixmycity_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('fixmycity_user');
    }
  }, [currentUser]);

  // Handle global 401 session expiration
  useEffect(() => {
    const handleExpired = () => {
      setCurrentUser(null);
      setPendingMfaUser(null);
      localStorage.removeItem('fixmycity_token');
      localStorage.removeItem('fixmycity_user');
    };
    window.addEventListener('fixmycity_session_expired', handleExpired);
    return () => window.removeEventListener('fixmycity_session_expired', handleExpired);
  }, []);

  const initiateLogin = async (email, password, role = 'Citizen') => {
    let targetUser = {
      email,
      role: role || (email.toLowerCase().includes('admin') ? 'Admin' : 'Citizen'),
      name: email.toLowerCase().includes('admin') ? 'Sunil K. Verma' : 'Amit Sharma',
      initials: email.toLowerCase().includes('admin') ? 'SV' : 'AS'
    };

    try {
      const res = await apiClient.post('/auth/login', { email, password, role });
      if (res && res.user) {
        targetUser = {
          ...targetUser,
          ...res.user,
          initials: (res.user.name || "User").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        };
      }
    } catch (e) {
      if (import.meta.env.VITE_OFFLINE_MODE === 'true' || localStorage.getItem('fixmycity_dev_offline_mode') === 'true') {
        targetUser = email.toLowerCase().includes('admin') ? ADMIN_DEMO_USER : CITIZEN_DEMO_USER;
      } else {
        throw e;
      }
    }

    setPendingMfaUser(targetUser);
    return { success: true, requireMfa: true, user: targetUser };
  };

  const verifyMfaOtp = async (otp) => {
    if (!pendingMfaUser) {
      return { success: false, message: "No pending login session found. Please sign in again." };
    }

    let verifiedUser = { ...pendingMfaUser };
    let destination = pendingMfaUser.role === 'Admin' ? '/admin' : '/dashboard';

    try {
      const res = await apiClient.post('/auth/verify-otp', { email: pendingMfaUser.email, otp });
      if (res && res.token) {
        localStorage.setItem('fixmycity_token', res.token);
      }
      if (res && res.user) {
        verifiedUser = {
          ...verifiedUser,
          ...res.user,
          initials: (res.user.name || "User").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        };
      }
      if (res && res.destination) {
        destination = res.destination;
      }
    } catch (e) {
      if (import.meta.env.VITE_OFFLINE_MODE === 'true' || localStorage.getItem('fixmycity_dev_offline_mode') === 'true') {
        localStorage.setItem('fixmycity_token', 'mock-token-offline');
      } else {
        return { success: false, message: e.message || "Invalid or expired OTP code" };
      }
    }

    localStorage.setItem('fixmycity_user', JSON.stringify(verifiedUser));
    setCurrentUser(verifiedUser);
    setPendingMfaUser(null);
    return { success: true, destination };
  };

  const registerCitizen = async ({ name, email, phone, password, ward }) => {
    let newUser = {
      id: `usr-${Date.now()}`,
      name: name || "New Citizen",
      email,
      phone: phone || "+91 98220 00000",
      role: "Citizen",
      ward: ward || "Ward 12",
      initials: (name || "NC").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2),
      avatarBg: "bg-navy-800 text-white"
    };

    try {
      const res = await apiClient.post('/auth/register', { name, email, phone, password, ward });
      if (res && res.user) {
        newUser = {
          ...newUser,
          ...res.user
        };
      }
    } catch (e) {
      if (import.meta.env.VITE_OFFLINE_MODE === 'true' || localStorage.getItem('fixmycity_dev_offline_mode') === 'true') {
        console.warn('Using offline registration');
      } else {
        throw e;
      }
    }

    setPendingMfaUser(newUser);
    return { success: true, requireMfa: true, user: newUser };
  };

  // Resend MFA OTP via backend email
  const resendMfaOtp = async () => {
    if (!pendingMfaUser?.email) {
      throw new Error("No pending verification session found. Please sign in again.");
    }
    return await apiClient.post('/auth/resend-otp', { email: pendingMfaUser.email });
  };

  // Profile update
  const updateUserProfile = async ({ name, phone, ward }) => {
    try {
      const res = await apiClient.put('/auth/profile', { name, phone, ward });
      if (res && res.user) {
        const updated = {
          ...currentUser,
          ...res.user,
          initials: (res.user.name || "User").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        };
        setCurrentUser(updated);
        return { success: true, user: updated };
      }
    } catch (e) {
      // Offline fallback
      if (currentUser) {
        const updated = {
          ...currentUser,
          name: name || currentUser.name,
          phone: phone || currentUser.phone,
          ward: ward || currentUser.ward,
          initials: (name || currentUser.name).split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        };
        setCurrentUser(updated);
        return { success: true, user: updated };
      }
      throw e;
    }
  };

  // Change password
  const changeUserPassword = async (current_password, new_password) => {
    return await apiClient.put('/auth/change-password', { current_password, new_password });
  };

  // Request password reset OTP
  const requestPasswordReset = async (email) => {
    return await apiClient.post('/auth/forgot-password', { email });
  };

  // Reset password using OTP
  const resetPasswordWithOtp = async (email, otp, new_password) => {
    return await apiClient.post('/auth/reset-password', { email, otp, new_password });
  };

  // Role switcher only for dev if explicitly configured
  const allowDevRoleSwitch = import.meta.env.DEV && import.meta.env.VITE_SHOW_ROLE_SWITCH === 'true';
  const switchRole = async (newRole) => {
    if (!allowDevRoleSwitch) return;
    if (newRole === 'Admin') {
      setCurrentUser(ADMIN_DEMO_USER);
      localStorage.setItem('fixmycity_token', 'dev-admin-token');
    } else {
      setCurrentUser(CITIZEN_DEMO_USER);
      localStorage.setItem('fixmycity_token', 'dev-citizen-token');
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setPendingMfaUser(null);
    localStorage.removeItem('fixmycity_token');
    localStorage.removeItem('fixmycity_user');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        pendingMfaUser,
        initiateLogin,
        verifyMfaOtp,
        resendMfaOtp,
        registerCitizen,
        updateUserProfile,
        changeUserPassword,
        requestPasswordReset,
        resetPasswordWithOtp,
        switchRole,
        allowDevRoleSwitch,
        logout,
        isAuthenticated: !!currentUser,
        isAdmin: currentUser?.role === 'Admin',
        isCitizen: currentUser?.role === 'Citizen',
        isGuest: !currentUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const AuthContext = createContext();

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
    const res = await apiClient.post('/auth/login', { email, password, role });
    if (!res || !res.token || !res.user) {
      throw new Error("Invalid login response from server.");
    }
    const loggedInUser = {
      ...res.user,
      initials: (res.user.name || "U").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    };
    localStorage.setItem('fixmycity_token', res.token);
    localStorage.setItem('fixmycity_user', JSON.stringify(loggedInUser));
    setCurrentUser(loggedInUser);
    return { success: true, token: res.token, user: loggedInUser };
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
          initials: (res.user.name || "U").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        };
      }
      if (res && res.destination) {
        destination = res.destination;
      }
    } catch (e) {
      return { success: false, message: e.message || "Invalid or expired OTP code" };
    }

    localStorage.setItem('fixmycity_user', JSON.stringify(verifiedUser));
    setCurrentUser(verifiedUser);
    setPendingMfaUser(null);
    return { success: true, destination };
  };

  const registerCitizen = async ({ name, email, phone, password, ward }) => {
    const res = await apiClient.post('/auth/register', { name, email, phone, password, ward });
    if (!res || !res.user) {
      throw new Error("Invalid registration response from server.");
    }
    const newUser = {
      ...res.user,
      initials: (res.user.name || "U").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    };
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
    const res = await apiClient.put('/auth/profile', { name, phone, ward });
    if (res && res.user) {
      const updated = {
        ...currentUser,
        ...res.user,
        initials: (res.user.name || "U").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
      };
      setCurrentUser(updated);
      return { success: true, user: updated };
    }
    throw new Error("Failed to update profile.");
  };

  // Change password
  const changeUserPassword = async (current_password, new_password) => {
    const res = await apiClient.put('/auth/change-password', { current_password, new_password });
    if (res && res.user) {
      const updated = {
        ...currentUser,
        ...res.user,
        initials: (res.user.name || "U").split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
      };
      setCurrentUser(updated);
    }
    return res;
  };

  // Request password reset OTP
  const requestPasswordReset = async (email) => {
    return await apiClient.post('/auth/forgot-password', { email });
  };

  // Reset password using OTP
  const resetPasswordWithOtp = async (email, otp, new_password) => {
    return await apiClient.post('/auth/reset-password', { email, otp, new_password });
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
        allowDevRoleSwitch: false,
        logout,
        isAuthenticated: !!currentUser,
        isAdmin: ['SuperAdmin', 'Officer', 'Auditor', 'Admin'].includes(currentUser?.role),
        isSuperAdmin: ['SuperAdmin', 'Admin'].includes(currentUser?.role),
        isOfficer: currentUser?.role === 'Officer',
        isAuditor: currentUser?.role === 'Auditor',
        isStaff: ['SuperAdmin', 'Officer', 'Auditor', 'Admin'].includes(currentUser?.role),
        isCitizen: currentUser?.role === 'Citizen',
        isGuest: !currentUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

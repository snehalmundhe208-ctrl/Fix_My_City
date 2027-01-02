const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const IS_OFFLINE_MODE = import.meta.env.VITE_OFFLINE_MODE === 'true';

// Global listeners for backend connectivity status
const statusListeners = new Set();
let isBackendOnline = true;
let lastCheckError = null;

export const subscribeBackendStatus = (callback) => {
  statusListeners.add(callback);
  callback({ isOnline: isBackendOnline, error: lastCheckError });
  return () => statusListeners.delete(callback);
};

const notifyStatus = (online, error = null) => {
  isBackendOnline = online;
  lastCheckError = error;
  statusListeners.forEach(cb => cb({ isOnline: online, error }));
};

const getHeaders = (isFormData = false) => {
  const token = localStorage.getItem('fixmycity_token');
  const orgId = localStorage.getItem('fixmycity_org_id');
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (orgId) {
    headers['X-Org-Id'] = orgId;
  }
  return headers;
};

const PUBLIC_PATHS = new Set([
  '/',
  '/services',
  '/community',
  '/track',
  '/about',
  '/contact',
  '/login',
  '/register',
  '/forgot-password',
  '/mfa',
  '/403',
]);

const handleUnauthorized = () => {
  localStorage.removeItem('fixmycity_token');
  localStorage.removeItem('fixmycity_user');
  window.dispatchEvent(new CustomEvent('fixmycity_session_expired'));
  if (typeof window !== 'undefined') {
    const path = window.location.pathname;
    if (!PUBLIC_PATHS.has(path)) {
      window.location.href = '/login?expired=true';
    }
  }
};

export const apiClient = {
  getIsBackendOnline() {
    return isBackendOnline;
  },

  async checkHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        notifyStatus(true);
        return true;
      }
      throw new Error(`Health check returned status ${res.status}`);
    } catch (err) {
      notifyStatus(false, err.message || "Failed to connect to backend server");
      return false;
    }
  },

  async get(endpoint, extraOptions = {}) {
    try {
      const fetchOptions = {
        headers: getHeaders(false),
      };
      if (extraOptions.signal) {
        fetchOptions.signal = extraOptions.signal;
      } else if (extraOptions.timeoutMs) {
        fetchOptions.signal = AbortSignal.timeout(extraOptions.timeoutMs);
      }
      const res = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
        }
        const errorData = await res.json().catch(() => ({ detail: res.statusText }));
        const err = new Error(errorData.detail || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      notifyStatus(true);
      return await res.json();
    } catch (err) {
      if (err.status) {
        // HTTP response from server (e.g. 403, 401, 404)
        notifyStatus(true);
        throw err;
      }
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        const timeoutErr = new Error('Request timed out. Please try again.');
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      // Network failure / server offline
      notifyStatus(false, err.message);
      if (!IS_OFFLINE_MODE) {
        throw new Error(`Backend offline: Unable to reach ${API_BASE_URL}. Start server or set VITE_OFFLINE_MODE=true.`);
      }
      throw err;
    }
  },

  async post(endpoint, body, isFormData = false, extraOptions = {}) {
    try {
      const options = {
        method: 'POST',
        headers: getHeaders(isFormData)
      };
      if (isFormData) {
        options.body = body; // Native FormData
      } else {
        options.body = JSON.stringify(body);
      }
      if (extraOptions.signal) {
        options.signal = extraOptions.signal;
      } else if (extraOptions.timeoutMs) {
        options.signal = AbortSignal.timeout(extraOptions.timeoutMs);
      }

      const res = await fetch(`${API_BASE_URL}${endpoint}`, options);
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
        }
        const errorData = await res.json().catch(() => ({ detail: res.statusText }));
        const err = new Error(errorData.detail || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      notifyStatus(true);
      return await res.json();
    } catch (err) {
      if (err.status) {
        notifyStatus(true);
        throw err;
      }
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        const timeoutErr = new Error('Request timed out. Please try again.');
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      notifyStatus(false, err.message);
      if (!IS_OFFLINE_MODE) {
        throw new Error(`Backend offline: Unable to reach ${API_BASE_URL}. Start server or set VITE_OFFLINE_MODE=true.`);
      }
      throw err;
    }
  },

  async put(endpoint, body) {
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'PUT',
        headers: getHeaders(false),
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        if (res.status === 401) {
          handleUnauthorized();
        }
        const errorData = await res.json().catch(() => ({ detail: res.statusText }));
        const err = new Error(errorData.detail || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      notifyStatus(true);
      return await res.json();
    } catch (err) {
      if (err.status) {
        notifyStatus(true);
        throw err;
      }
      if (err.name === 'AbortError' || err.name === 'TimeoutError') {
        const timeoutErr = new Error('Request timed out. Please try again.');
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      notifyStatus(false, err.message);
      if (!IS_OFFLINE_MODE) {
        throw new Error(`Backend offline: Unable to reach ${API_BASE_URL}. Start server or set VITE_OFFLINE_MODE=true.`);
      }
      throw err;
    }
  }
};

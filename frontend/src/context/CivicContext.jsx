import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from './AuthContext';
import { emitToast } from './ToastContext';

const CivicContext = createContext();

export const CivicProvider = ({ children }) => {
  const { currentUser, isAuthenticated } = useAuth();

  const [complaints, setComplaints] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [rewardPoints, setRewardPoints] = useState(0);
  const [rewardsSummary, setRewardsSummary] = useState(null);
  const [adminFeedbacks, setAdminFeedbacks] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [portalContent, setPortalContent] = useState({
    categories: [],
    announcements: [],
    testimonials: [],
    orgSettings: {
      areaLabel: 'Ward',
      helpline: '',
      email: '',
      wards: [],
      mapCenter: null,
    },
  });
  const [stats, setStats] = useState({
    total: 0,
    resolved: 0,
    inProgress: 0,
    pending: 0,
    slaBreached: 0,
    byCategory: {},
    officerWorkload: []
  });

  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statsError, setStatsError] = useState(null);
  const [actionError, setActionError] = useState(null);

  const buildActivitiesFromComplaints = (items) => {
    return items.slice(0, 6).map((c) => {
      const latestUpdate = c.updates && c.updates[0];
      return {
        id: `act-${c.id}`,
        title: `Complaint #${c.id} (${c.status})`,
        text: latestUpdate ? `${c.id}: ${latestUpdate.title}` : `${c.id}: ${c.title}`,
        subtitle: latestUpdate ? latestUpdate.title : c.title,
        time: latestUpdate?.time || c.reportedAt || '',
        type: (c.status === 'Resolved' || c.status === 'Closed') ? 'resolved' : 'status'
      };
    });
  };

  const refreshComplaints = useCallback(async () => {
    setLoading(true);
    setStatsLoading(true);
    setError(null);
    setStatsError(null);

    let activeRole = null;
    try {
      activeRole = JSON.parse(localStorage.getItem('fixmycity_user') || 'null')?.role || null;
    } catch {
      activeRole = null;
    }
    const isStaffUser = ['SuperAdmin', 'Officer', 'Auditor', 'Admin'].includes(activeRole);
    const hasToken = !!localStorage.getItem('fixmycity_token');

    const [complaintsResult, officersResult, statsResult, portalResult] = await Promise.allSettled([
      apiClient.get('/complaints'),
      hasToken && isStaffUser ? apiClient.get('/officers') : Promise.resolve([]),
      apiClient.get('/stats'),
      apiClient.get('/portal/content')
    ]);

    if (complaintsResult.status === 'fulfilled' && Array.isArray(complaintsResult.value)) {
      setComplaints(complaintsResult.value);
      setRecentActivities(buildActivitiesFromComplaints(complaintsResult.value));
    } else {
      setError(complaintsResult.reason?.message || 'Unable to load complaints from server.');
    }

    if (officersResult.status === 'fulfilled' && Array.isArray(officersResult.value)) {
      setOfficers(officersResult.value);
    }

    if (statsResult.status === 'fulfilled' && statsResult.value) {
      setStats(statsResult.value);
    } else {
      setStatsError(statsResult.reason?.message || 'Unable to load statistics from server.');
    }

    if (portalResult.status === 'fulfilled' && portalResult.value) {
      setPortalContent({
        categories: Array.isArray(portalResult.value.categories) ? portalResult.value.categories : [],
        announcements: Array.isArray(portalResult.value.announcements) ? portalResult.value.announcements : [],
        testimonials: Array.isArray(portalResult.value.testimonials) ? portalResult.value.testimonials : [],
        orgSettings: portalResult.value.orgSettings || {
          areaLabel: 'Ward',
          helpline: '',
          email: '',
          wards: [],
          mapCenter: null,
        },
      });
    }

    if (localStorage.getItem('fixmycity_token')) {
      try {
        const [me, rwMe] = await Promise.all([
          apiClient.get('/auth/me'),
          apiClient.get('/rewards/me').catch(() => null)
        ]);
        if (rwMe && typeof rwMe.balance === 'number') {
          setRewardPoints(rwMe.balance);
          setRewardsSummary(rwMe);
        } else if (me && typeof me.pointsBalance === 'number') {
          setRewardPoints(me.pointsBalance);
        }
        if (me?.role === 'Admin' || me?.role === 'SuperAdmin') {
          try {
            const fbList = await apiClient.get('/admin/feedback');
            setAdminFeedbacks(Array.isArray(fbList) ? fbList : []);
          } catch {
            setAdminFeedbacks([]);
          }
        } else {
          setAdminFeedbacks([]);
        }
      } catch (e) {
        setActionError(e.message || 'Failed to load citizen account data.');
      }
    } else {
      setRewardPoints(0);
      setRewardsSummary(null);
      setAdminFeedbacks([]);
    }

    setLoading(false);
    setStatsLoading(false);
  }, []);

  useEffect(() => {
    refreshComplaints();
  }, [refreshComplaints, isAuthenticated, currentUser?.email, currentUser?.role]);

  const clearActionError = () => setActionError(null);

  const addComplaint = async (newComplaintData) => {
    setActionError(null);
    let serverResponse;
    try {
      if (newComplaintData.file) {
        const formData = new FormData();
        formData.append('category', newComplaintData.category || 'Roads');
        formData.append('description', newComplaintData.description || '');
        formData.append('location', newComplaintData.location || '');
        if (newComplaintData.latitude !== null && newComplaintData.latitude !== undefined) {
          formData.append('latitude', String(newComplaintData.latitude));
        }
        if (newComplaintData.longitude !== null && newComplaintData.longitude !== undefined) {
          formData.append('longitude', String(newComplaintData.longitude));
        }
        if (newComplaintData.ward) formData.append('ward', newComplaintData.ward);
        if (newComplaintData.contact) formData.append('contact', newComplaintData.contact);
        formData.append('urgency', newComplaintData.urgency || 'Medium');
        if (newComplaintData.title) formData.append('title', newComplaintData.title);
        if (newComplaintData.masterId) formData.append('masterId', newComplaintData.masterId);
        formData.append('file', newComplaintData.file);

        serverResponse = await apiClient.post('/complaints', formData, true);
      } else {
        const payload = {
          title: newComplaintData.title,
          category: newComplaintData.category || 'Roads',
          description: newComplaintData.description || '',
          location: newComplaintData.location || '',
          ward: newComplaintData.ward,
          contact: newComplaintData.contact || '',
          urgency: newComplaintData.urgency || 'Medium',
          masterId: newComplaintData.masterId
        };
        serverResponse = await apiClient.post('/complaints', payload);
      }

      if (!serverResponse || !serverResponse.id) {
        throw new Error('Invalid complaint response from server.');
      }

      await refreshComplaints();
      emitToast('success', `Complaint #${serverResponse.id} submitted successfully.`);
      return serverResponse;
    } catch (e) {
      const msg = e.message || 'Failed to submit complaint.';
      setActionError(msg);
      emitToast('error', msg);
      throw e;
    }
  };

  const checkDuplicates = async (data) => {
    setActionError(null);
    try {
      const results = await apiClient.post('/complaints/check-duplicates', data);
      return Array.isArray(results) ? results : [];
    } catch (e) {
      setActionError(e.message || 'Failed to check for duplicates.');
      throw e;
    }
  };

  const assignOfficerToComplaint = async (complaintId, officerId, instructions = '') => {
    setActionError(null);
    try {
      await apiClient.post(`/complaints/${complaintId}/assign-officer`, {
        officer_id: officerId,
        instructions
      });
      await refreshComplaints();
    } catch (e) {
      setActionError(e.message || 'Failed to assign officer.');
      throw e;
    }
  };

  const updateComplaintStatus = async (complaintId, newStatus, note = '') => {
    setActionError(null);
    try {
      await apiClient.put(`/complaints/${complaintId}/status`, { status: newStatus, notes: note });
      await refreshComplaints();
      emitToast('success', `Complaint #${complaintId} updated to "${newStatus}".`);
    } catch (e) {
      const msg = e.message || 'Failed to update complaint status.';
      setActionError(msg);
      emitToast('error', msg);
      throw e;
    }
  };

  const reopenComplaint = async (complaintId, notes = '') => {
    setActionError(null);
    try {
      await apiClient.post(`/complaints/${complaintId}/reopen`, { notes });
      await refreshComplaints();
    } catch (e) {
      setActionError(e.message || 'Failed to reopen complaint.');
      throw e;
    }
  };

  const addOfficer = async ({ name, department, ward, phone }) => {
    setActionError(null);
    try {
      const created = await apiClient.post('/admin/officers', { name, department, ward, phone });
      setOfficers((prev) => [...prev, created]);
      return created;
    } catch (e) {
      setActionError(e.message || 'Failed to add officer.');
      throw e;
    }
  };

  const removeOfficer = async (officerId) => {
    setActionError(null);
    try {
      await apiClient.delete(`/admin/officers/${encodeURIComponent(officerId)}`);
      setOfficers((prev) => prev.filter((o) => o.id !== officerId));
      await refreshComplaints();
    } catch (e) {
      setActionError(e.message || 'Failed to remove officer.');
      throw e;
    }
  };

  const submitComplaintFeedback = async (complaintId, { rating, comment }) => {
    setActionError(null);
    try {
      const saved = await apiClient.post(`/complaints/${complaintId}/feedback`, {
        rating,
        comment: comment?.trim() || null
      });
      await refreshComplaints();
      return saved;
    } catch (e) {
      setActionError(e.message || 'Failed to submit feedback.');
      throw e;
    }
  };

  const toggleUpvote = async (complaintId) => {
    setActionError(null);
    try {
      const res = await apiClient.post(`/complaints/${complaintId}/upvote`, {});
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId
            ? { ...c, hasUpvoted: Boolean(res.hasUpvoted), upvotes: res.upvotes }
            : c
        )
      );
      emitToast('success', res.hasUpvoted ? `Upvoted #${complaintId}.` : `Removed upvote on #${complaintId}.`);
      return res;
    } catch (e) {
      const msg = e.message || 'Failed to update upvote.';
      setActionError(msg);
      emitToast('error', msg);
      throw e;
    }
  };

  const addComment = async (complaintId, text, userName, isOfficial = false) => {
    setActionError(null);
    try {
      const commentObj = await apiClient.post(`/complaints/${complaintId}/comments`, {
        text,
        user_name: userName,
        is_official: isOfficial
      });

      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id === complaintId) {
            return {
              ...c,
              commentsCount: (c.commentsCount || 0) + 1,
              comments: [...(c.comments || []), commentObj]
            };
          }
          return c;
        })
      );
      return commentObj;
    } catch (e) {
      setActionError(e.message || 'Failed to post comment.');
      throw e;
    }
  };

  const refreshRewards = useCallback(async () => {
    if (!localStorage.getItem('fixmycity_token')) {
      setRewardPoints(0);
      setRewardsSummary(null);
      return null;
    }
    try {
      const rwMe = await apiClient.get('/rewards/me');
      if (rwMe && typeof rwMe.balance === 'number') {
        setRewardPoints(rwMe.balance);
      }
      setRewardsSummary(rwMe || null);
      return rwMe;
    } catch (e) {
      setActionError(e.message || 'Failed to load rewards summary.');
      return null;
    }
  }, []);

  return (
    <CivicContext.Provider
      value={{
        complaints,
        officers,
        rewardPoints,
        rewardsSummary,
        refreshRewards,
        adminFeedbacks,
        recentActivities,
        portalContent,
        loading,
        statsLoading,
        error,
        statsError,
        actionError,
        clearActionError,
        refreshComplaints,
        addComplaint,
        checkDuplicates,
        assignOfficerToComplaint,
        addOfficer,
        removeOfficer,
        updateComplaintStatus,
        reopenComplaint,
        submitComplaintFeedback,
        toggleUpvote,
        addComment,
        stats
      }}
    >
      {children}
    </CivicContext.Provider>
  );
};

export const useCivic = () => useContext(CivicContext);

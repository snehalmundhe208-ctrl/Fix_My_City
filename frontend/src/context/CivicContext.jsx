import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { apiClient } from '../api/client';
import { useAuth } from './AuthContext';

const CivicContext = createContext();

export const CivicProvider = ({ children }) => {
  const { currentUser, isAuthenticated } = useAuth();

  const [complaints, setComplaints] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [rewardsCatalog, setRewardsCatalog] = useState([]);
  const [rewardPoints, setRewardPoints] = useState(0);
  const [redeemedRewards, setRedeemedRewards] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [portalContent, setPortalContent] = useState({
    categories: [],
    announcements: [],
    testimonials: []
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
        type: c.status === 'Resolved' ? 'resolved' : 'status'
      };
    });
  };

  const refreshComplaints = useCallback(async () => {
    setLoading(true);
    setStatsLoading(true);
    setError(null);
    setStatsError(null);

    const [complaintsResult, officersResult, statsResult, rewardsResult, portalResult] = await Promise.allSettled([
      apiClient.get('/complaints'),
      apiClient.get('/officers'),
      apiClient.get('/stats'),
      apiClient.get('/rewards'),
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

    if (rewardsResult.status === 'fulfilled' && Array.isArray(rewardsResult.value)) {
      setRewardsCatalog(rewardsResult.value);
    }

    if (portalResult.status === 'fulfilled' && portalResult.value) {
      setPortalContent({
        categories: Array.isArray(portalResult.value.categories) ? portalResult.value.categories : [],
        announcements: Array.isArray(portalResult.value.announcements) ? portalResult.value.announcements : [],
        testimonials: Array.isArray(portalResult.value.testimonials) ? portalResult.value.testimonials : []
      });
    }

    if (localStorage.getItem('fixmycity_token')) {
      try {
        const [me, claimed] = await Promise.all([
          apiClient.get('/auth/me'),
          apiClient.get('/rewards/claimed')
        ]);
        if (me && typeof me.pointsBalance === 'number') {
          setRewardPoints(me.pointsBalance);
        }
        if (Array.isArray(claimed)) {
          setRedeemedRewards(claimed);
        }
      } catch (e) {
        setActionError(e.message || 'Failed to load citizen account data.');
      }
    } else {
      setRewardPoints(0);
      setRedeemedRewards([]);
    }

    setLoading(false);
    setStatsLoading(false);
  }, []);

  useEffect(() => {
    refreshComplaints();
  }, [refreshComplaints, isAuthenticated, currentUser?.email]);

  const clearActionError = () => setActionError(null);

  const addComplaint = async (newComplaintData) => {
<<<<<<< HEAD
    setActionError(null);
    let serverResponse;
=======
    // Optimistic / Local creation
    const nextNum = Math.floor(8925 + Math.random() * 50);
    const tempId = `CM-${nextNum}`;

    let newComplaint = {
      id: tempId,
      title: newComplaintData.title || `${newComplaintData.category} Issue at ${newComplaintData.location}`,
      category: newComplaintData.category || "Garbage",
      description: newComplaintData.description || "",
      location: newComplaintData.location || "Central Market Road",
      latitude: newComplaintData.latitude ?? null,
      longitude: newComplaintData.longitude ?? null,
      ward: newComplaintData.ward || "Ward 12",
      contact: newComplaintData.contact || "+91 98220 12345",
      status: "Pending",
      urgency: newComplaintData.urgency || "Medium",
      reportedAt: "Just now",
      reportedDate: new Date().toISOString().replace('T', ' ').substring(0, 16),
      citizenName: newComplaintData.citizenName || "Amit Sharma",
      citizenEmail: newComplaintData.citizenEmail || "amit.sharma@example.com",
      department: getDepartmentForCategory(newComplaintData.category),
      assignedOfficer: null,
      upvotes: 1,
      hasUpvoted: true,
      commentsCount: 0,
      comments: [],
      timeline: [
        { step: "Complaint Registered", status: "completed", time: "Just now", desc: "Ticket logged successfully. Auto-routed to department." },
        { step: "Assigned to Ward Officer", status: "pending", time: "Pending", desc: "Awaiting triage." },
        { step: "Field Inspection Completed", status: "pending", time: "Pending", desc: "Inspection pending." },
        { step: "Work in Progress", status: "pending", time: "Pending", desc: "Ground work pending." },
        { step: "Resolved & Verified", status: "pending", time: "Pending", desc: "Resolution pending." }
      ],
      updates: [
        { title: "Complaint created via FixMyCity Portal", time: "Just now", icon: "file-text" }
      ],
      slaDeadline: new Date(Date.now() + 48 * 3600 * 1000).toISOString().replace('T', ' ').substring(0, 16),
      isBreached: false,
      compensationCredited: null,
      imageUrl: newComplaintData.imageUrl || "/images/pothole.svg"
    };

>>>>>>> origin/master
    try {
      if (newComplaintData.file) {
        const formData = new FormData();
        formData.append('category', newComplaintData.category || 'Roads');
        formData.append('description', newComplaintData.description || '');
<<<<<<< HEAD
        formData.append('location', newComplaintData.location || '');
        if (newComplaintData.ward) formData.append('ward', newComplaintData.ward);
        if (newComplaintData.contact) formData.append('contact', newComplaintData.contact);
=======
        formData.append('location', newComplaintData.location || 'Central Ward');
        if (newComplaintData.latitude !== null && newComplaintData.latitude !== undefined) {
          formData.append('latitude', String(newComplaintData.latitude));
        }
        if (newComplaintData.longitude !== null && newComplaintData.longitude !== undefined) {
          formData.append('longitude', String(newComplaintData.longitude));
        }
        formData.append('ward', newComplaintData.ward || 'Ward 12');
        formData.append('contact', newComplaintData.contact || '+91 98220 12345');
>>>>>>> origin/master
        formData.append('urgency', newComplaintData.urgency || 'Medium');
        if (newComplaintData.title) formData.append('title', newComplaintData.title);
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
          urgency: newComplaintData.urgency || 'Medium'
        };
        serverResponse = await apiClient.post('/complaints', payload);
      }

      if (!serverResponse || !serverResponse.id) {
        throw new Error('Invalid complaint response from server.');
      }

      await refreshComplaints();
      return serverResponse;
    } catch (e) {
      setActionError(e.message || 'Failed to submit complaint.');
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
    } catch (e) {
      setActionError(e.message || 'Failed to update complaint status.');
      throw e;
    }
  };

  const triggerCompensation = async (complaintId, compensationData) => {
    setActionError(null);
    try {
      await apiClient.post(`/complaints/${complaintId}/compensate`, compensationData);
      await refreshComplaints();
    } catch (e) {
      setActionError(e.message || 'Failed to process compensation.');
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
      return res;
    } catch (e) {
      setActionError(e.message || 'Failed to update upvote.');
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

  const redeemReward = async (reward) => {
    setActionError(null);
    try {
      const res = await apiClient.post('/rewards/redeem', { reward_id: reward.id });
      if (typeof res.remainingPoints === 'number') {
        setRewardPoints(res.remainingPoints);
      }
      if (res.voucher) {
        setRedeemedRewards((prev) => [res.voucher, ...prev]);
      }

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // ignore confetti error
      }

      return { success: true, voucher: res.voucher, remainingPoints: res.remainingPoints };
    } catch (e) {
      const msg = e.message || 'Failed to redeem reward.';
      setActionError(msg);
      return { success: false, message: msg };
    }
  };

  return (
    <CivicContext.Provider
      value={{
        complaints,
        officers,
        rewardsCatalog,
        rewardPoints,
        redeemedRewards,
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
        assignOfficerToComplaint,
        updateComplaintStatus,
        triggerCompensation,
        toggleUpvote,
        addComment,
        redeemReward,
        stats
      }}
    >
      {children}
    </CivicContext.Provider>
  );
};

export const useCivic = () => useContext(CivicContext);

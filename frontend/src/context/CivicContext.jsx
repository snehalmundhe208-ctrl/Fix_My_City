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
  const [redeemedRewards, setRedeemedRewards] = useState(() => {
    const saved = localStorage.getItem('fixmycity_redeemed');
    return saved ? JSON.parse(saved) : [];
  });
  const [recentActivities, setRecentActivities] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    resolved: 0,
    inProgress: 0,
    pending: 0,
    slaBreached: 0,
    byCategory: {},
    officerWorkload: []
  });

  const buildActivitiesFromComplaints = (items) => {
    const derived = [];
    items.slice(0, 6).forEach((c) => {
      const latestUpdate = c.updates && c.updates[0];
      derived.push({
        id: `act-${c.id}`,
        title: `Complaint #${c.id} (${c.status})`,
        text: latestUpdate ? `${c.id}: ${latestUpdate.title}` : `${c.id}: ${c.title}`,
        subtitle: latestUpdate ? latestUpdate.title : c.title,
        time: latestUpdate?.time || c.reportedAt || '',
        type: c.status === 'Resolved' ? 'resolved' : 'status'
      });
    });
    return derived;
  };

  const refreshComplaints = useCallback(async () => {
    const [complaintsResult, officersResult, statsResult, rewardsResult] = await Promise.allSettled([
      apiClient.get('/complaints'),
      apiClient.get('/officers'),
      apiClient.get('/stats'),
      apiClient.get('/rewards')
    ]);

    if (complaintsResult.status === 'fulfilled' && Array.isArray(complaintsResult.value)) {
      setComplaints(complaintsResult.value);
      setRecentActivities(buildActivitiesFromComplaints(complaintsResult.value));
    }
    if (officersResult.status === 'fulfilled' && Array.isArray(officersResult.value)) {
      setOfficers(officersResult.value);
    }
    if (statsResult.status === 'fulfilled' && statsResult.value) {
      setStats(statsResult.value);
    }
    if (rewardsResult.status === 'fulfilled' && Array.isArray(rewardsResult.value)) {
      setRewardsCatalog(rewardsResult.value);
    }

    if (localStorage.getItem('fixmycity_token')) {
      try {
        const me = await apiClient.get('/auth/me');
        if (me && typeof me.pointsBalance === 'number') {
          setRewardPoints(me.pointsBalance);
        }
      } catch (e) {
        // Session expiry is handled globally by apiClient
      }
    } else {
      setRewardPoints(0);
    }
  }, []);

  // Re-fetch complaints and user-scoped private fields whenever auth state changes
  useEffect(() => {
    refreshComplaints();
  }, [refreshComplaints, isAuthenticated, currentUser?.email]);

  useEffect(() => {
    localStorage.setItem('fixmycity_redeemed', JSON.stringify(redeemedRewards));
  }, [redeemedRewards]);

  const addComplaint = async (newComplaintData) => {
    let serverResponse;
    if (newComplaintData.file) {
      const formData = new FormData();
      formData.append('category', newComplaintData.category || 'Roads');
      formData.append('description', newComplaintData.description || '');
      formData.append('location', newComplaintData.location || '');
      if (newComplaintData.ward) formData.append('ward', newComplaintData.ward);
      if (newComplaintData.contact) formData.append('contact', newComplaintData.contact);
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
      throw new Error('Failed to register complaint on server.');
    }

    await refreshComplaints();
    return serverResponse;
  };

  const assignOfficerToComplaint = async (complaintId, officerId) => {
    await apiClient.post(`/complaints/${complaintId}/assign-officer`, { officer_id: officerId });
    await refreshComplaints();
  };

  const updateComplaintStatus = async (complaintId, newStatus, note = '') => {
    await apiClient.put(`/complaints/${complaintId}/status`, { status: newStatus, notes: note });
    await refreshComplaints();
  };

  const triggerCompensation = async (complaintId, compensationData) => {
    await apiClient.post(`/complaints/${complaintId}/compensate`, compensationData);
    await refreshComplaints();
  };

  const toggleUpvote = async (complaintId) => {
    const res = await apiClient.post(`/complaints/${complaintId}/upvote`, {});
    setComplaints((prev) =>
      prev.map((c) => (c.id === complaintId ? { ...c, hasUpvoted: true, upvotes: res.upvotes } : c))
    );
  };

  const addComment = async (complaintId, text, userName, isOfficial = false) => {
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
  };

  const redeemReward = async (reward) => {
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
        // ignore
      }

      return { success: true, voucher: res.voucher };
    } catch (e) {
      return { success: false, message: e.message || 'Failed to redeem reward.' };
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

import { apiClient } from './client';

export const escalationApi = {
  getLevels: () => apiClient.get('/escalation/levels'),
  updateLevels: (items) => apiClient.put('/admin/escalation/levels', items),
  getSla: () => apiClient.get('/escalation/sla'),
  updateSla: (items) => apiClient.put('/admin/escalation/sla', items),
  getConfig: () => apiClient.get('/escalation/config'),
  updateConfig: (payload) => apiClient.put('/admin/escalation/config', payload),
  getComplaintEscalation: (id) => apiClient.get(`/complaints/${encodeURIComponent(id)}/escalation`),
  manualEscalate: (id, reason) => apiClient.post(`/admin/complaints/${encodeURIComponent(id)}/escalate`, { reason }),
  needMoreInfo: (id, reason) => apiClient.post(`/admin/complaints/${encodeURIComponent(id)}/need-more-info`, { reason }),
  citizenReply: (id, message) => apiClient.post(`/complaints/${encodeURIComponent(id)}/citizen-reply`, { message }),
  resolveWithProof: (id, formData) => apiClient.post(`/complaints/${encodeURIComponent(id)}/resolve`, formData, true),
  confirmOrReopen: (id, payload) => apiClient.post(`/complaints/${encodeURIComponent(id)}/confirm`, payload),
  getAuditorOverview: () => apiClient.get('/auditor/overview'),
  getPublicTransparency: ({ ward, department } = {}) => {
    const params = new URLSearchParams();
    if (ward && ward !== 'All') params.set('ward', ward);
    if (department && department !== 'All') params.set('department', department);
    const qs = params.toString();
    return apiClient.get(`/public/transparency${qs ? `?${qs}` : ''}`);
  },
  getExternalRedressalOptions: () => apiClient.get('/external-redressal-options'),
  updateExternalRedressalOptions: (items) => apiClient.put('/admin/external-redressal-options', items),
  downloadAppealPack: async (id) => {
    const baseUrl = import.meta.env.VITE_API_URL || '/api';
    const token = localStorage.getItem('fixmycity_token');
    const res = await fetch(`${baseUrl}/complaints/${encodeURIComponent(id)}/appeal-pack`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      let msg = `Failed to download appeal pack (${res.status})`;
      try {
        const err = await res.json();
        if (err?.detail) msg = err.detail;
      } catch {
        // Ignore non-JSON error
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `appeal-pack-${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
  getComplaintRisk: (id) => apiClient.get(`/admin/complaints/${encodeURIComponent(id)}/risk`),
  getRiskScores: () => apiClient.get('/admin/ml/risk-scores'),
  getModelCard: () => apiClient.get('/admin/ml/model-card'),
  trainBreachModel: () => apiClient.post('/admin/ml/train', {}),
};

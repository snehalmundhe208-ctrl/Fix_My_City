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
};

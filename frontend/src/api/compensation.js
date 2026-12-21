import { apiClient } from './client';

export const compensationApi = {
  getMyOffers() {
    return apiClient.get('/compensation/mine');
  },

  chooseOption(compId, payload) {
    return apiClient.post(`/compensation/${encodeURIComponent(compId)}/choose`, payload);
  },

  getAdminCompensations() {
    return apiClient.get('/admin/compensation');
  },

  offerCompensation(complaintId, reason = 'Citizen Charter SLA Deadline Exceeded', amountInr = null) {
    const payload = { reason };
    if (amountInr !== null && amountInr !== undefined && amountInr !== '') {
      payload.amount_inr = Number(amountInr);
    }
    return apiClient.post(`/admin/compensation/${encodeURIComponent(complaintId)}/offer`, payload);
  },
};

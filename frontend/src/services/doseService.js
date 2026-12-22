import { api } from './api';

export const doseService = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return api.get(`/doses${query ? `?${query}` : ''}`);
  },
  get: (id, scheduledTime) =>
    api.get(
      `/doses/${id}${scheduledTime ? `?scheduledTime=${encodeURIComponent(scheduledTime)}` : ''}`
    ),
  markTaken: (id, data = {}) => api.post(`/doses/${id}/taken`, data),
  create: (data) => api.post('/doses', data),
};

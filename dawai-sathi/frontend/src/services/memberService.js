import { api } from './api';

export const memberService = {
  list: (householdId) => api.get(`/members${householdId ? `?householdId=${householdId}` : ''}`),
  get: (id) => api.get(`/members/${id}`),
  create: (data) => api.post('/members', data),
  update: (id, data) => api.put(`/members/${id}`, data),
  delete: (id) => api.delete(`/members/${id}`),
};

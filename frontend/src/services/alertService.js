import { api } from './api';

export const alertService = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return api.get(`/alerts${query ? `?${query}` : ''}`);
  },
  get: (id, createdAt) =>
    api.get(`/alerts/${id}${createdAt ? `?createdAt=${encodeURIComponent(createdAt)}` : ''}`),
  acknowledge: (id, data = {}) => api.post(`/alerts/${id}/acknowledge`, data),
  resolve: (id, data = {}) => api.post(`/alerts/${id}/resolve`, data),
};

export const pollyService = {
  readAloud: (payloadOrText, language = 'en') => {
    if (typeof payloadOrText === 'string') {
      return api.post('/polly/read-aloud', { text: payloadOrText, language });
    }
    return api.post('/polly/read-aloud', payloadOrText || { language });
  },
};

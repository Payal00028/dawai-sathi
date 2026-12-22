import { api } from './api';

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export const medicineService = {
  list: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return api.get(`/medicines${query ? `?${query}` : ''}`);
  },
  get: (id) => api.get(`/medicines/${id}`),
  create: (data) => api.post('/medicines', data),
  update: (id, data) => api.put(`/medicines/${id}`, data),
  delete: (id) => api.delete(`/medicines/${id}`),
  confirm: (id, data) => api.post(`/medicines/${id}/confirm`, data),
  extract: async (file, { memberId, householdId } = {}) => {
    const imageBase64 = await fileToBase64(file);
    return api.post('/medicines/extract', {
      imageBase64,
      contentType: file.type || 'image/jpeg',
      fileName: file.name || 'scan.jpg',
      memberId,
      householdId,
    });
  },
  extractText: async (ocrText, { memberId, householdId } = {}) => {
    return api.post('/medicines/extract-text', {
      ocrText,
      memberId,
      householdId,
    });
  },
  checkDuplicate: (householdId, activeIngredients) =>
    api.post('/medicines/check-duplicate', {
      householdId,
      activeIngredients,
      newIngredients: activeIngredients,
    }),
};

import { api } from './api';

export const resetService = {
  resetAll: (householdId) => api.post('/reset', { householdId }),
};

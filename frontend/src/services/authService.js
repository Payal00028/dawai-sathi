import { api } from './api';

export const authService = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (email, password, name, userType, familyMembers) =>
    api.post('/auth/register', { email, password, name, userType, familyMembers }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (code, newPassword) =>
    api.post('/auth/reset-password', { code, newPassword }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

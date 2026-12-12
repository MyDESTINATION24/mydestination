import { api } from './api';

export const authApi = {
  sendOtp: (phone: string, type: 'login' | 'register' = 'login', email = '') =>
    api.post('/auth/send-otp', { phone, type, role: 'user', email }).then((r) => r.data),
  verifyOtp: (payload: { phone: string; otp: string; name?: string; email?: string; referralCode?: string }) =>
    api.post('/auth/verify-otp', payload).then((r) => r.data),
  validateReferral: (referralCode: string) => api.post('/auth/validate-referral', { referralCode }).then((r) => r.data),
  updateProfile: (data: Record<string, any>) => api.put('/auth/update-profile', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

import api from '../../../shared/api/axiosInstance';
import { storeRefreshToken } from '../../shared/api/refreshSession';
import {
  clearTaxiUserSession,
  getTaxiUserToken,
  setTaxiUserSession,
} from '../../shared/authStorage';
const readLocalUserToken = () => getTaxiUserToken();

export const getLocalUserToken = readLocalUserToken;

export const clearLocalUserSession = () => {
  clearTaxiUserSession();
};

export const withUserAuth = (config = {}) => {
  const token = readLocalUserToken();

  if (!token) {
    return config;
  }

  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  };
};

export const userAuthService = {
  signup: (payload) => api.post('/users/signup', payload),
  login: (payload) => api.post('/users/login', payload),
  startOtp: (phone) => api.post('/users/auth/send-otp', { phone }),
  verifyOtp: (phone, otp) => api.post('/users/auth/verify-otp', { phone, otp }),
  verifyOtpLogin: (phone) => api.post('/users/otp-login', { phone }),
  uploadProfileImage: (dataUrl) => api.post('/users/profile-image', { dataUrl }),
  updateCurrentUser: (payload) => api.patch('/users/me', payload, withUserAuth()),
  getCurrentUser: () => api.get('/users/me', withUserAuth()),
  getSubscriptionPlans: () => api.get('/users/subscriptions/plans', withUserAuth()),
  getMySubscriptions: () => api.get('/users/subscriptions/me', withUserAuth()),
  buySubscription: (planId) => api.post('/users/subscriptions/purchase', { planId }, withUserAuth()),
  getWallet: () => api.get('/users/wallet', withUserAuth()),
  transferWallet: (phone, amount) => api.post('/users/wallet/transfer', { phone, amount }, withUserAuth()),
  transferWalletToDriver: (phone, amount) => api.post('/users/wallet/transfer/driver', { phone, amount }, withUserAuth()),
  createWalletTopupOrder: (amount) => api.post('/users/wallet/razorpay/order', { amount }, withUserAuth()),
  verifyWalletTopup: (payload) => api.post('/users/wallet/razorpay/verify', payload, withUserAuth()),
  createPhonePeWalletTopupOrder: (amount) => api.post('/users/wallet/phonepe/order', { amount }, withUserAuth()),
  verifyPhonePeWalletTopup: (merchantTransactionId) =>
    api.get(`/users/wallet/phonepe/status/${merchantTransactionId}`, withUserAuth()),
  requestAccountDeletion: (reason) => api.post('/users/me/delete-request', { reason }),
  getNotifications: () => api.get('/users/notifications', withUserAuth()),
  deleteNotification: (id) => api.delete(`/users/notifications/${id}`, withUserAuth()),
  clearAllNotifications: () => api.delete('/users/notifications', withUserAuth()),
  saveFcmToken: (token, platform) => api.post('/users/fcm-token', { token, platform }, withUserAuth()),
  getRideBids: (rideId) => api.get(`/rides/${rideId}/bids`, withUserAuth()),
  acceptRideBid: (rideId, bidId) => api.post(`/rides/${rideId}/bids/${bidId}/accept`, {}, withUserAuth()),
  increaseRideBidCeiling: (rideId, incrementSteps = 1) =>
    api.patch(`/rides/${rideId}/bids/ceiling`, { incrementSteps }, withUserAuth()),
};

// The refresh token was only saved by the OTP screen, so a password login or
// signup kept no way to renew -- those sessions were signed out the moment the
// access token expired. Save it here instead, so every login path is covered.
export const persistLocalUserSession = ({ token = '', user = null, refreshToken = '' } = {}) => {
  setTaxiUserSession({ token, user });
  storeRefreshToken('user', refreshToken);
  localStorage.setItem('role', 'user');
  localStorage.setItem('userInfo', JSON.stringify(user || {}));
};

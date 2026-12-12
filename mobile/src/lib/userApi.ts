import { Platform } from 'react-native';
import { api } from './api';

export type AppNotification = {
  _id: string;
  title?: string;
  body?: string;
  message?: string;
  isRead?: boolean;
  type?: string;
  createdAt: string;
  data?: Record<string, any>;
};

export const userApi = {
  me: () => api.get('/auth/me').then((r) => r.data?.user || r.data?.data || null),
  updateProfile: (data: Record<string, any>) => api.put('/auth/update-profile', data).then((r) => r.data),
  sendPhoneChangeOtp: (phone: string) => api.post('/auth/phone-change/send-otp', { phone }).then((r) => r.data),
  deleteAccount: () => api.delete('/users/profile').then((r) => r.data),
  notifications: (page = 1, limit = 100) =>
    api.get('/users/notifications', { params: { page, limit } }).then((r) => (r.data?.notifications || []) as AppNotification[]),
  deleteNotifications: (ids: string[]) => api.delete('/users/notifications', { data: { ids } }).then((r) => r.data),
  markAllRead: () => api.put('/users/notifications/read-all').then((r) => r.data),
  saveFcmToken: (fcmToken: string) => api.put('/users/fcm-token', { fcmToken, platform: Platform.OS === 'ios' ? 'ios' : 'android' }).then((r) => r.data),
  referralStats: () => api.get('/referrals/my-stats').then((r) => r.data?.data || null),
  referralProgram: () => api.get('/referrals/program/active').then((r) => r.data?.program || null),
  faqs: (audience = 'user') => api.get('/faqs', { params: { audience } }).then((r) => (r.data?.faqs || r.data?.data || []) as any[]),
  infoPage: (slug: string, audience = 'user') => api.get(`/info/${audience}/${slug}`).then((r) => r.data?.page || null),
  contactInfo: () => api.get('/cms/landing-page').then((r) => r.data?.data?.footer || r.data?.footer || {}),
  submitContact: (payload: Record<string, any>, audience = 'user') => api.post(`/contact/${audience}`, payload).then((r) => r.data),
  /** Upload an image picked on the device; returns { url, publicId }. */
  uploadImage: async (asset: { uri: string; mimeType?: string | null; fileName?: string | null }) => {
    const form = new FormData();
    const name = asset.fileName || `photo-${Date.now()}.jpg`;
    const type = asset.mimeType || 'image/jpeg';
    if (Platform.OS === 'web') {
      const blob = await fetch(asset.uri).then((r) => r.blob());
      form.append('files', blob, name);
    } else {
      form.append('files', { uri: asset.uri, name, type } as any);
    }
    const res = await api.post('/auth/partner/upload-docs', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    const file = res.data?.files?.[0];
    if (!file?.url) throw { message: 'Upload failed' };
    return { url: file.url as string, publicId: (file.publicId || '') as string };
  },
};

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.mydestination.user';
export const playStoreLink = (code?: string) => (code ? `${PLAY_STORE_URL}&referrer=${encodeURIComponent(code)}` : PLAY_STORE_URL);

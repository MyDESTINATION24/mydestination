import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { API_URL } from './config';

/**
 * Hotel partner API client — same calls as the website's partner portal
 * (frontend/src/services/apiService.js, walletService.js):
 *   https://api.mydestination.in/api/{auth,properties,hotels,bookings,availability,wallet,reviews,info,faqs,contact}
 * Auth = the partner JWT from POST /auth/verify-otp (role 'partner'). Partner
 * tokens don't expire; a 403 with `isBlocked` signs the partner out.
 *
 * `req.*` resolve to the response *body*, like the website's service functions.
 */
let authToken: string | null = null;
let onSignedOut: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const getAuthToken = () => authToken;
export const setSignedOutHandler = (fn: (() => void) | null) => {
  onSignedOut = fn;
};

export type ApiError = { message: string; status: number; data?: any };

const toApiError = (error: AxiosError<any>): ApiError => {
  if (!error.response) {
    const timedOut = error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '');
    return {
      status: 0,
      message: timedOut
        ? 'The server took too long to respond. Please try again.'
        : 'Could not reach the server. Check your internet connection.',
    };
  }
  const data = error.response.data || {};
  const message =
    data.message || data.error?.message || (typeof data.error === 'string' ? data.error : '') || `Request failed (${error.response.status})`;
  return { status: error.response.status, message, data };
};

export const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: Platform.OS === 'web' ? {} : { 'X-App-Client': 'native' },
});

api.interceptors.request.use((config) => {
  if (authToken && !config.headers?.Authorization) {
    config.headers = config.headers || ({} as any);
    (config.headers as any).Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<any>) => {
    const status = error.response?.status;
    if (status === 403 && error.response?.data?.isBlocked) onSignedOut?.();
    if (status === 401 && authToken) {
      const msg = String(error.response?.data?.message || '');
      // Deleted / unknown partner: the stored token is useless.
      if (/no longer exists|session expired|invalid token|token failed/i.test(msg)) onSignedOut?.();
    }
    return Promise.reject(toApiError(error));
  },
);

/** Website-style helpers: resolve to the response body. */
export const req = {
  get: <T = any>(url: string, config?: AxiosRequestConfig) => api.get(url, config).then((r) => r.data as T),
  post: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => api.post(url, body, config).then((r) => r.data as T),
  patch: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => api.patch(url, body, config).then((r) => r.data as T),
  put: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => api.put(url, body, config).then((r) => r.data as T),
  delete: <T = any>(url: string, config?: AxiosRequestConfig) => api.delete(url, config).then((r) => r.data as T),
};

/** `body.data ?? body` — some endpoints wrap results in { success, data }. */
export const unwrap = <T = any>(body: any): T => {
  if (body && typeof body === 'object' && 'data' in body && body.data !== undefined) return body.data as T;
  return body as T;
};

/** Pull the first array found in common response shapes. */
export const listOf = (body: any, ...keys: string[]): any[] => {
  if (Array.isArray(body)) return body;
  const d = unwrap(body);
  if (Array.isArray(d)) return d;
  for (const k of [...keys, 'results', 'items', 'list', 'docs', 'data']) {
    if (Array.isArray(d?.[k])) return d[k];
    if (Array.isArray(body?.[k])) return body[k];
  }
  return [];
};

export const errorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  const e = error as any;
  return e.message || e.data?.message || fallback;
};

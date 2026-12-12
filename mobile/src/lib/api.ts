import axios, { AxiosError, AxiosInstance } from 'axios';
import { Platform } from 'react-native';
import { API_URL, TAXI_API_URL } from './config';

/**
 * Two clients on the same login token:
 *  - api      -> /api       (hotels, wallet, wedding, content)
 *  - taxiApi  -> /api/taxi  (rides, parcels, rentals, bus, tours, airways)
 * The website stores one customer token for both, and so do we.
 */
let authToken: string | null = null;
let onBlocked: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const setOnBlocked = (handler: (() => void) | null) => {
  onBlocked = handler;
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

const build = (baseURL: string, timeout: number): AxiosInstance => {
  // Tells the API this is the native app (PhonePe then returns into the app).
  const client = axios.create({
    baseURL,
    timeout,
    headers: Platform.OS === 'web' ? {} : { 'X-App-Client': 'native' },
  });
  client.interceptors.request.use((config) => {
    if (authToken && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      (config.headers as any).Authorization = `Bearer ${authToken}`;
    }
    return config;
  });
  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError<any>) => {
      const apiError = toApiError(error);
      if (apiError.status === 403 && apiError.data?.isBlocked) onBlocked?.();
      return Promise.reject(apiError);
    },
  );
  return client;
};

export const api = build(API_URL, 60000);
export const taxiApi = build(TAXI_API_URL, 30000);

/** `res.data.data ?? res.data` — most endpoints wrap results in { success, data }. */
export const unwrap = <T = any>(res: { data: any }): T => {
  const body = res?.data;
  if (body && typeof body === 'object' && 'data' in body && body.data !== undefined) return body.data as T;
  return body as T;
};

export const errorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  const e = error as any;
  return e.message || e.data?.message || fallback;
};

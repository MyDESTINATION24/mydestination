import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import { API_URL, TAXI_API_URL } from './config';

/**
 * Driver API client, same calls as the website's driver module:
 *   taxiApi -> https://api.mydestination.in/api/taxi  (drivers/..., rides/..., common/...)
 *   api     -> https://api.mydestination.in/api       (rarely used)
 * Auth = the driver JWT. An expired token is refreshed once through
 * POST /taxi/drivers/auth/refresh (like the website's refreshSession('driver')).
 *
 * The website's axios instance returns the response *body*; `req` does the
 * same, so `res.data` here means what `response.data` means in the website code.
 */
let authToken: string | null = null;
let refreshToken: string | null = null;
let onTokens: ((t: { token: string; refreshToken?: string }) => void) | null = null;
let onSignedOut: (() => void) | null = null;

export const setAuthTokens = (token: string | null, refresh?: string | null) => {
  authToken = token;
  if (refresh !== undefined) refreshToken = refresh;
};
export const getAuthToken = () => authToken;
export const setAuthHandlers = (h: { onTokens?: typeof onTokens; onSignedOut?: typeof onSignedOut }) => {
  if (h.onTokens !== undefined) onTokens = h.onTokens;
  if (h.onSignedOut !== undefined) onSignedOut = h.onSignedOut;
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

let refreshing: Promise<string | null> | null = null;
export const refreshSession = (): Promise<string | null> => {
  if (refreshing) return refreshing;
  if (!refreshToken) return Promise.resolve(null);
  refreshing = (async () => {
    try {
      const res = await axios.post(`${TAXI_API_URL}/drivers/auth/refresh`, { refreshToken }, { timeout: 20000 });
      const next = res.data?.data || {};
      if (!next.token) return null;
      authToken = next.token;
      if (next.refreshToken) refreshToken = next.refreshToken;
      onTokens?.({ token: next.token, refreshToken: next.refreshToken });
      return next.token as string;
    } catch {
      return null;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
};

const build = (baseURL: string, timeout: number): AxiosInstance => {
  const client = axios.create({
    baseURL,
    timeout,
    headers: Platform.OS === 'web' ? {} : { 'X-App-Client': 'native' },
  });
  client.interceptors.request.use((config) => {
    if (authToken && !config.headers?.Authorization) {
      config.headers = config.headers || ({} as any);
      (config.headers as any).Authorization = `Bearer ${authToken}`;
    }
    return config;
  });
  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<any>) => {
      const status = error.response?.status;
      const msg = String(error.response?.data?.message || '');
      const cfg = error.config as (AxiosRequestConfig & { _retried?: boolean }) | undefined;
      const expired = msg === 'Authorization token expired' || msg === 'Invalid authorization token';
      if ((status === 401 || status === 403) && expired && cfg && !cfg._retried && !String(cfg.url).includes('/auth/refresh')) {
        const fresh = await refreshSession();
        if (fresh) {
          cfg._retried = true;
          cfg.headers = { ...(cfg.headers || {}), Authorization: `Bearer ${fresh}` } as any;
          return client.request(cfg);
        }
        onSignedOut?.();
      }
      return Promise.reject(toApiError(error));
    },
  );
  return client;
};

export const taxiApi = build(TAXI_API_URL, 30000);
export const api = build(API_URL, 60000);

/** Website-style helpers: resolve to the response body. */
export const req = {
  get: <T = any>(url: string, config?: AxiosRequestConfig) => taxiApi.get(url, config).then((r) => r.data as T),
  post: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => taxiApi.post(url, body, config).then((r) => r.data as T),
  patch: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => taxiApi.patch(url, body, config).then((r) => r.data as T),
  put: <T = any>(url: string, body?: any, config?: AxiosRequestConfig) => taxiApi.put(url, body, config).then((r) => r.data as T),
  delete: <T = any>(url: string, config?: AxiosRequestConfig) => taxiApi.delete(url, config).then((r) => r.data as T),
};

/** `body.data ?? body` — most endpoints wrap results in { success, data }. */
export const unwrap = <T = any>(body: any): T => {
  if (body && typeof body === 'object' && 'data' in body && body.data !== undefined) return body.data as T;
  return body as T;
};

/** Pull the first array found in common response shapes. */
export const listOf = (body: any, ...keys: string[]): any[] => {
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

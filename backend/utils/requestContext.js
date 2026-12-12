import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Per-request facts that deep code needs without threading `req` through
 * every call. Today: whether the caller is the native mobile app, so PhonePe
 * can send the customer back into the app instead of to a web page.
 */
const storage = new AsyncLocalStorage();

export const requestContextMiddleware = (req, _res, next) => {
  const client = String(req.headers['x-app-client'] || '').toLowerCase();
  storage.run({ nativeApp: client === 'native' }, next);
};

export const isNativeAppRequest = () => Boolean(storage.getStore()?.nativeApp);

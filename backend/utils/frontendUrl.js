/**
 * FRONTEND_URL may hold several comma-separated origins (it doubles as a CORS
 * allow-list on the server). Anything that builds a link -- payment gateway
 * return URLs above all -- needs exactly one of them; pasting the raw value
 * produced "http://localhost:5173,https://www.mydestination.in,.../wallet",
 * so PhonePe could never send the customer back and payments never settled.
 */
const DEFAULT_URL = 'http://localhost:5173';

const stripSlash = (value) => value.replace(/\/+$/, '');

export const getFrontendUrls = () =>
  String(process.env.FRONTEND_URL || '')
    .split(',')
    .map((value) => stripSlash(value.trim()))
    .filter((value) => /^https?:\/\//i.test(value));

const isLocal = (url) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(url);

/**
 * One frontend base URL, no trailing slash. Prefers the request's own Origin
 * when it is one of the configured URLs (so www vs bare domain, or a local dev
 * server, gets sent back to itself), then the first non-local entry.
 */
export const getFrontendBaseUrl = (req) => {
  const urls = getFrontendUrls();
  const origin = stripSlash(String(req?.headers?.origin || '').trim());
  if (origin && urls.includes(origin)) return origin;
  return urls.find((url) => !isLocal(url)) || urls[0] || DEFAULT_URL;
};

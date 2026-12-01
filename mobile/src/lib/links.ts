import { Linking } from 'react-native';
import { router } from 'expo-router';
import { SITE_URL } from './config';

/**
 * The CMS stores website paths (service cards, banners, notifications).
 * Map each to the matching app screen; anything unknown opens on the website.
 */
const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/?$/, () => '/(tabs)'],
  [/^\/home\/?$/, () => '/(tabs)'],
  [/^\/(hotels?|search|listings|serviced)\/?$/, () => '/hotels'],
  [/^\/hotel\/([a-f0-9]{24})/i, (m) => `/hotels/${m[1]}`],
  [/^\/(property|properties|hotels)\/([a-f0-9]{24})/i, (m) => `/hotels/${m[2]}`],
  [/^\/bookings?\/([a-f0-9]{24})/i, (m) => `/bookings/${m[1]}`],
  [/^\/bookings?\/?$/, () => '/(tabs)/bookings'],
  [/^\/wallet\/?$/, () => '/(tabs)/wallet'],
  [/^\/(profile|settings)\/?$/, () => '/(tabs)/profile'],
  [/^\/refer\/?$/, () => '/refer'],
  [/^\/notifications\/?$/, () => '/notifications'],
  [/^\/support\/?$/, () => '/support'],
  [/^\/saved-places\/?$/, () => '/saved'],
  [/^\/blogs?\/([^/?#]+)/, (m) => `/blogs/${m[1]}`],
  [/^\/blogs?\/?$/, () => '/blogs'],
  [/^\/articles\/([^/?#]+)/, (m) => `/articles/${m[1]}`],
  [/^\/articles\/?$/, () => '/articles'],
  [/^\/sections\/([^/?#]+)\/([^/?#]+)/, (m) => `/sections/${m[1]}/${m[2]}`],
  [/^\/sections\/([^/?#]+)/, (m) => `/sections/${m[1]}`],
  [/^\/(terms|privacy|cancellation|legal|about|contact|careers)\/?$/, (m) => `/legal/${m[1]}`],
  // Taxi (website: /taxi/user/...) -- a few website paths differ from the app's
  [/^\/taxi(\/user)?\/intercity\/(vehicle|details|confirm)\/?$/, () => '/taxi/intercity'],
  [/^\/taxi(\/user)?\/pooling\/(list|confirm)\/?$/, () => '/taxi/pooling'],
  [/^\/taxi(\/user)?\/bus\/details\/?$/, () => '/taxi/bus/preview'],
  [/^\/taxi(\/user)?\/profile\/bus-bookings\/([^/?#]+)/, (m) => `/taxi/bus/bookings/${m[2]}`],
  [/^\/taxi(\/user)?\/profile\/subscriptions\/?$/, () => '/taxi/subscriptions'],
  [/^\/taxi(\/user)?\/(rides|support\/tickets)\/?$/, (m) => (m[2] === 'rides' ? '/taxi/activity' : '/taxi/support')],
  [/^\/taxi(\/user)?\/safety\/sos\/?$/, () => '/taxi/sos'],
  [/^\/taxi(\/user)?\/?$/, () => '/taxi'],
  [/^\/taxi\/user\/(.+)$/, (m) => `/taxi/${m[1]}`],
  [/^\/taxi\/(.+)$/, (m) => `/taxi/${m[1]}`],
  // Wedding
  [/^\/wedding\/?$/, () => '/wedding'],
  [/^\/wedding\/(.+)$/, (m) => `/wedding/${m[1]}`],
  [/^\/r\/([^/?#]+)/, (m) => `/r/${m[1]}`],
];

export const toAppPath = (path?: string | null): string | null => {
  if (!path) return null;
  let p = String(path).trim();
  if (/^https?:\/\//i.test(p)) {
    const site = SITE_URL.replace(/^https?:\/\/(www\.)?/, '');
    const m = p.match(/^https?:\/\/(www\.)?([^/]+)(\/[^#]*)?/i);
    if (!m || m[2] !== site) return null;
    p = m[3] || '/';
  }
  const [pathname, query = ''] = p.split('?');
  for (const [re, to] of RULES) {
    const m = pathname.match(re);
    if (m) return query ? `${to(m)}?${query}` : to(m);
  }
  return null;
};

export const openLink = (path?: string | null) => {
  if (!path) return;
  const appPath = toAppPath(path);
  if (appPath) {
    router.push(appPath as any);
    return;
  }
  const url = /^https?:|^tel:|^mailto:|^whatsapp:/i.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
  Linking.openURL(url).catch(() => {});
};

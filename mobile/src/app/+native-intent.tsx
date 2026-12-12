import { toAppPath } from '@/lib/linkMap';

/**
 * Every link that opens the app passes through here (Android only; not on web):
 * - https://mydestination.in/... App Links: website paths are mapped to app
 *   screens (e.g. /hotel/:id → /hotels/:id); unknown pages open the home tab.
 * - mydestination://... : app routes (payment-return, wedding/..., r/CODE) pass
 *   through; website-style paths are mapped the same way.
 * Must never throw.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const raw = String(path || '');
    if (/^https?:\/\//i.test(raw)) return toAppPath(raw) || '/';
    const local = raw.replace(/^[a-z][a-z0-9+.-]*:\/\/\/?/i, '/').replace(/^\/{2,}/, '/');
    const [pathname] = local.split('?');
    // App-only routes the website doesn't have: keep them as they are.
    if (/^\/(payment-return|login|signup|notifications|saved|refer)(\/|$)/.test(pathname)) return local;
    return toAppPath(local) || local;
  } catch {
    return '/';
  }
}

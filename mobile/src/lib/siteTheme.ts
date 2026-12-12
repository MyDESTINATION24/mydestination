import { useEffect, useState } from 'react';
import { api } from './api';
import { storage } from './storage';

/**
 * The colours admins set in CMS → Hotel UI → Theme, the same ones the website
 * applies at start-up (App.jsx: GET /hotel-ui/settings/global-default):
 *  - surface: --color-surface (avatar, compass, active tab label)
 *  - gradient: --color-theme-gradient (active tab icon)
 *  - iconRadius: --icon-radius
 * Cached on the device so the first paint already uses the last known theme.
 */
export type SiteTheme = { surface: string; gradient: [string, string]; iconRadius: number };

const KEY = 'md_site_theme';
// Live values on 2026-12-01; used until the API answers the first time.
export const DEFAULT_SITE_THEME: SiteTheme = { surface: '#F0C7C7', gradient: ['#C9ABAB', '#000000'], iconRadius: 8 };

let cached: SiteTheme | null = null;
const listeners = new Set<(t: SiteTheme) => void>();

const px = (v: unknown, fallback: number) => {
  const s = String(v ?? '').trim();
  if (s.endsWith('%')) return 999; // "50%" = circle
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : fallback;
};

const fromApi = (t: any): SiteTheme | null => {
  if (!t || typeof t !== 'object') return null;
  const surface = t.cardBgColor || t.surfaceColor || t.primaryColor || DEFAULT_SITE_THEME.surface;
  const gradient: [string, string] =
    t.useGradient && t.gradientStart && t.gradientEnd ? [t.gradientStart, t.gradientEnd] : [t.primaryColor || surface, t.primaryColor || surface];
  return { surface, gradient, iconRadius: px(t.iconRadius, DEFAULT_SITE_THEME.iconRadius) };
};

let loading: Promise<void> | null = null;
const load = () => {
  if (loading) return loading;
  loading = (async () => {
    if (!cached) cached = (await storage.getJSON<SiteTheme>(KEY)) || null;
    if (cached) listeners.forEach((l) => l(cached!));
    try {
      const res = await api.get('/hotel-ui/settings/global-default');
      const next = fromApi(res.data?.data?.theme);
      if (next) {
        cached = next;
        listeners.forEach((l) => l(next));
        await storage.setJSON(KEY, next);
      }
    } catch {
      // keep the cached / default theme
    }
  })();
  return loading;
};

export function useSiteTheme(): SiteTheme {
  const [theme, setTheme] = useState<SiteTheme>(cached || DEFAULT_SITE_THEME);
  useEffect(() => {
    listeners.add(setTheme);
    load();
    return () => {
      listeners.delete(setTheme);
    };
  }, []);
  return theme;
}

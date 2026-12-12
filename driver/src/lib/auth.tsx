import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { req, setAuthHandlers, setAuthTokens, unwrap } from './api';
import { stopBackgroundDuty } from './backgroundDuty';
import { storage } from './storage';

/**
 * Driver session, like the website's registrationService:
 * token + refresh token + portal role, and the /drivers/me profile.
 * Roles: driver, owner, bus_driver, pooling, service_center, service_center_staff.
 */
export type Role = 'driver' | 'owner' | 'bus_driver' | 'pooling' | 'service_center' | 'service_center_staff';

export const KEYS = {
  token: 'drv_token',
  refresh: 'drv_refresh',
  role: 'drv_role',
  regSession: 'drv_reg_session',
  lang: 'drv_lang',
} as const;

export const normalizeRole = (value?: string | null): Role => {
  const r = String(value || '').toLowerCase().replace(/-/g, '_');
  if (r === 'owner') return 'owner';
  if (r === 'bus_driver' || r === 'busdriver') return 'bus_driver';
  if (r === 'pooling') return 'pooling';
  if (r === 'service_center' || r === 'servicecenter') return 'service_center';
  if (r === 'service_center_staff' || r === 'servicecenterstaff') return 'service_center_staff';
  return 'driver';
};

export const tokenPayload = (token?: string | null): any => {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = typeof atob === 'function' ? atob(padded) : '';
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
};

export const isApproved = (driver: any, role?: Role) => {
  if (!driver) return false;
  if (role === 'service_center' || role === 'service_center_staff') return driver.status !== 'inactive';
  const approval = String(driver.approve ?? '').toLowerCase();
  const status = String(driver.status || '').toLowerCase();
  return (
    driver.approve === true ||
    driver.approve === 1 ||
    ['true', '1', 'yes', 'approved'].includes(approval) ||
    ['approved', 'active', 'verified'].includes(status)
  );
};

/** Home route per portal role (website RegistrationStatus homeByRole). */
export const homeFor = (role: Role) =>
  ({
    driver: '/(driver)/home',
    owner: '/owner',
    bus_driver: '/bus',
    pooling: '/pooling',
    service_center: '/service-center',
    service_center_staff: '/service-center',
  })[role] || '/(driver)/home';

type AuthState = {
  ready: boolean;
  token: string | null;
  role: Role;
  driver: any | null;
  approved: boolean;
  signIn: (s: { token: string; refreshToken?: string; role: Role; driver?: any }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<any | null>;
  setDriver: (d: any) => void;
};

const Ctx = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<Role>('driver');
  const [driver, setDriver] = useState<any | null>(null);
  const roleRef = useRef<Role>('driver');

  const signOut = useCallback(async () => {
    stopBackgroundDuty();
    setAuthTokens(null, null);
    setToken(null);
    setDriver(null);
    await Promise.all([storage.remove(KEYS.token), storage.remove(KEYS.refresh), storage.remove(KEYS.regSession)]);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const me = unwrap(await req.get('/drivers/me'));
      const d = me?.driver || me;
      setDriver(d);
      const r = d?.role || d?.onboarding?.role;
      if (r) {
        const nr = normalizeRole(r);
        // a pooling/bus account can come back as plain "driver" from some endpoints: keep the stronger role
        if (!(roleRef.current !== 'driver' && nr === 'driver')) {
          roleRef.current = nr;
          setRole(nr);
          storage.set(KEYS.role, nr);
        }
      }
      return d;
    } catch (e: any) {
      if (e?.status === 401 || e?.status === 404) await signOut();
      return null;
    }
  }, [signOut]);

  useEffect(() => {
    setAuthHandlers({
      onTokens: ({ token: t, refreshToken }) => {
        setToken(t);
        storage.set(KEYS.token, t);
        if (refreshToken) storage.set(KEYS.refresh, refreshToken);
      },
      onSignedOut: () => {
        signOut();
      },
    });
    (async () => {
      const [t, rt, r] = await Promise.all([storage.get(KEYS.token), storage.get(KEYS.refresh), storage.get(KEYS.role)]);
      if (t) {
        setAuthTokens(t, rt);
        setToken(t);
        const nr = normalizeRole(r || tokenPayload(t)?.role);
        roleRef.current = nr;
        setRole(nr);
        await refreshMe();
      }
      setReady(true);
    })();
  }, [refreshMe, signOut]);

  const signIn = useCallback<AuthState['signIn']>(
    async ({ token: t, refreshToken, role: r, driver: d }) => {
      setAuthTokens(t, refreshToken || null);
      roleRef.current = r;
      setRole(r);
      setToken(t);
      if (d) setDriver(d);
      await Promise.all([
        storage.set(KEYS.token, t),
        refreshToken ? storage.set(KEYS.refresh, refreshToken) : storage.remove(KEYS.refresh),
        storage.set(KEYS.role, r),
      ]);
      await refreshMe();
    },
    [refreshMe],
  );

  const value = useMemo<AuthState>(
    () => ({ ready, token, role, driver, approved: isApproved(driver, role), signIn, signOut, refreshMe, setDriver }),
    [ready, token, role, driver, signIn, signOut, refreshMe],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

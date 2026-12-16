import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { req, setAuthToken, setSignedOutHandler } from './api';
import { KEYS, storage } from './storage';

/**
 * Vendor session, like the website's vendor_token / vendor_user keys.
 * GET /wedding/vendor/me returns the approval status and the plan, which gate
 * the workspace (website VendorProtectedRoute).
 */
export type Vendor = {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  category?: string;
  partnerApprovalStatus?: 'pending' | 'approved' | 'rejected' | string;
  profileImage?: string;
  hasActiveSubscription?: boolean;
  leadsRemaining?: number;
  subscriptionExpiryDate?: string;
  subscriptionPlanId?: any;
  [k: string]: any;
};

type AuthState = {
  ready: boolean;
  token: string | null;
  vendor: Vendor | null;
  /** Registered, but the application was never submitted: continue onboarding. */
  onboarding: boolean;
  signIn: (token: string, vendor: Vendor, onboarding?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<Vendor | null>;
  finishOnboarding: () => Promise<void>;
};

const Ctx = createContext<AuthState>(null as any);

export const approvalOf = (v?: Vendor | null) => String(v?.partnerApprovalStatus || 'pending').toLowerCase();
export const isApproved = (v?: Vendor | null) => approvalOf(v) === 'approved';
/** The live category is "Venues"; the website still checks for the older "Venue Manager". */
export const isVenueManager = (v?: Vendor | null) => ['venue manager', 'venues'].includes(String(v?.category || '').trim().toLowerCase());

/** An active plan that hasn't run out. */
export const hasPlan = (v?: Vendor | null) => {
  if (!v?.hasActiveSubscription) return false;
  return !v.subscriptionExpiryDate || new Date(v.subscriptionExpiryDate).getTime() > Date.now();
};

/**
 * Where a signed-in vendor belongs: onboarding until the application is sent,
 * the status page when rejected, the plans page when approved without a plan.
 * Pending vendors may use the workspace (with a "not live yet" banner).
 */
export const homeFor = (v: Vendor | null | undefined, onboarding = false) => {
  const status = approvalOf(v);
  if (status === 'rejected') return '/pending';
  if (status === 'approved') return hasPlan(v) ? '/(tabs)/dashboard' : '/subscribe';
  return onboarding ? '/onboarding' : '/pending';
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [onboarding, setOnboarding] = useState(false);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setVendor(null);
    setOnboarding(false);
    await Promise.all([KEYS.token, KEYS.user, KEYS.draft, KEYS.pendingOrder].map((k) => storage.remove(k))).catch(() => {});
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const user = (await req.get('/wedding/vendor/me'))?.user as Vendor | undefined;
      if (user) {
        setVendor((prev) => {
          const next = { ...(prev || {}), ...user };
          storage.setJSON(KEYS.user, next).catch(() => {});
          return next;
        });
        return user;
      }
    } catch {
      // keep the cached vendor when offline
    }
    return null;
  }, []);

  const signIn = useCallback(async (t: string, v: Vendor, needsOnboarding = false) => {
    setAuthToken(t);
    setToken(t);
    setVendor(v);
    setOnboarding(needsOnboarding);
    await Promise.all([storage.set(KEYS.token, t), storage.setJSON(KEYS.user, v)]);
    if (needsOnboarding) await storage.setJSON(KEYS.draft, {});
  }, []);

  const finishOnboarding = useCallback(async () => {
    setOnboarding(false);
    await storage.remove(KEYS.draft).catch(() => {});
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => {
      signOut();
    });
    (async () => {
      const [t, v, draft] = await Promise.all([storage.get(KEYS.token), storage.getJSON<Vendor>(KEYS.user), storage.get(KEYS.draft)]);
      if (t && v) {
        setAuthToken(t);
        setToken(t);
        setVendor(v);
        setOnboarding(!!draft);
      }
      setReady(true);
    })();
    return () => setSignedOutHandler(null);
  }, [signOut]);

  // Pick up an approval, rejection or plan change since the last launch.
  useEffect(() => {
    if (ready && token) refreshMe();
  }, [ready, token, refreshMe]);

  const value = useMemo(
    () => ({ ready, token, vendor, onboarding, signIn, signOut, refreshMe, finishOnboarding }),
    [ready, token, vendor, onboarding, signIn, signOut, refreshMe, finishOnboarding],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

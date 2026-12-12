import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { req, setAuthToken, setSignedOutHandler } from './api';
import { KEYS, storage } from './storage';

/**
 * Partner session, like the website's partner_token / partner_user keys.
 * The profile comes from GET /auth/me; `partnerApprovalStatus` gates the portal
 * (website PartnerProtectedRoute: anything but 'approved' → pending-approval).
 */
export type Partner = {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  partnerApprovalStatus?: 'pending' | 'approved' | 'rejected' | string;
  profileImage?: string;
  address?: any;
  aadhaarNumber?: string;
  aadhaarFront?: string;
  aadhaarBack?: string;
  panNumber?: string;
  panCardImage?: string;
  partnerSince?: string;
  createdAt?: string;
  [k: string]: any;
};

type AuthState = {
  ready: boolean;
  token: string | null;
  partner: Partner | null;
  approved: boolean;
  signIn: (token: string, partner: Partner) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<Partner | null>;
  setPartner: (p: Partner) => void;
};

const Ctx = createContext<AuthState>(null as any);

export const isApprovedPartner = (p?: Partner | null) => String(p?.partnerApprovalStatus || '').toLowerCase() === 'approved';

/** Where a signed-in partner lands. */
export const homeFor = (p?: Partner | null) => (isApprovedPartner(p) ? '/(tabs)/dashboard' : '/pending');

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [partner, setPartnerState] = useState<Partner | null>(null);

  const setPartner = useCallback((p: Partner) => {
    setPartnerState((prev) => {
      const next = { ...(prev || {}), ...p };
      storage.setJSON(KEYS.user, next).catch(() => {});
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setPartnerState(null);
    await Promise.all([storage.remove(KEYS.token), storage.remove(KEYS.user)]).catch(() => {});
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const res = await req.get('/auth/me');
      const user = res?.user;
      if (user) {
        setPartner(user);
        return user as Partner;
      }
    } catch {
      // keep the cached profile when offline
    }
    return null;
  }, [setPartner]);

  const signIn = useCallback(async (t: string, p: Partner) => {
    setAuthToken(t);
    setToken(t);
    setPartnerState(p);
    await Promise.all([storage.set(KEYS.token, t), storage.setJSON(KEYS.user, p)]);
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => {
      signOut();
    });
    (async () => {
      const [t, p] = await Promise.all([storage.get(KEYS.token), storage.getJSON<Partner>(KEYS.user)]);
      if (t && p && String(p.role || 'partner').toLowerCase() === 'partner') {
        setAuthToken(t);
        setToken(t);
        setPartnerState(p);
      }
      setReady(true);
    })();
    return () => setSignedOutHandler(null);
  }, [signOut]);

  // Pick up an approval/rejection that happened since the last launch.
  useEffect(() => {
    if (ready && token) refreshMe();
  }, [ready, token, refreshMe]);

  const value = useMemo(
    () => ({ ready, token, partner, approved: isApprovedPartner(partner), signIn, signOut, refreshMe, setPartner }),
    [ready, token, partner, signIn, signOut, refreshMe, setPartner],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

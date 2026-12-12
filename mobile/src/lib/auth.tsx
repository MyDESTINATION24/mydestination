import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setOnBlocked } from './api';
import { unregisterPush } from './push';
import { KEYS, storage } from './storage';

export type User = {
  _id: string;
  name?: string;
  phone?: string;
  email?: string;
  role?: string;
  profileImage?: string;
  avatar?: string;
  referralCode?: string;
  gender?: string;
  [key: string]: any;
};

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  signIn: (token: string, user: User | null) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  setUser: (user: User | null) => void;
};

const AuthContext = createContext<AuthState | null>(null);

const pickUser = (body: any): User | null => body?.user || body?.data?.user || body?.data || null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUserState] = useState<User | null>(null);

  const setUser = useCallback((next: User | null) => {
    setUserState(next);
    if (next) storage.setJSON(KEYS.user, next);
    else storage.remove(KEYS.user);
  }, []);

  const signOut = useCallback(async () => {
    // While the auth header is still set: stop this phone getting the account's pushes.
    await unregisterPush();
    setAuthToken(null);
    setToken(null);
    setUserState(null);
    await Promise.all([storage.remove(KEYS.token), storage.remove(KEYS.user)]);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const fresh = pickUser(res.data);
      if (fresh?._id) setUser(fresh);
      return fresh;
    } catch {
      return null;
    }
  }, [setUser]);

  const signIn = useCallback(
    async (nextToken: string, nextUser: User | null) => {
      setAuthToken(nextToken);
      await storage.set(KEYS.token, nextToken);
      setToken(nextToken);
      if (nextUser) setUser(nextUser);
      refreshUser();
    },
    [refreshUser, setUser],
  );

  useEffect(() => {
    setOnBlocked(() => {
      signOut();
    });
    (async () => {
      const [savedToken, savedUser] = await Promise.all([storage.get(KEYS.token), storage.getJSON<User>(KEYS.user)]);
      if (savedToken) {
        setAuthToken(savedToken);
        setToken(savedToken);
        setUserState(savedUser);
        refreshUser();
      }
      setReady(true);
    })();
    return () => setOnBlocked(null);
  }, [refreshUser, signOut]);

  const value = useMemo(
    () => ({ ready, token, user, signIn, signOut, refreshUser, setUser }),
    [ready, token, user, signIn, signOut, refreshUser, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

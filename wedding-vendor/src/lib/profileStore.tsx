import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from './api';
import { useAuth } from './auth';
import { fetchProfile, Profile, saveProfile } from './profile';

/**
 * One copy of the vendor's profile for the profile, portfolio, services and work
 * screens. It can be several MB (photos are stored inside it), so it is loaded
 * when a screen first needs it and shared from then on.
 */
type Store = {
  profile: Profile | null;
  loading: boolean;
  error: string;
  load: () => Promise<void>;
  save: (change: (current: Profile) => Partial<Profile>) => Promise<void>;
};

const Ctx = createContext<Store>(null as any);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const session = useRef(token);

  useEffect(() => {
    session.current = token;
    setProfile(null);
    setError('');
  }, [token]);

  const load = useCallback(async () => {
    const asked = session.current;
    setLoading(true);
    setError('');
    try {
      const p = await fetchProfile();
      if (session.current === asked) setProfile(p);
    } catch (e) {
      if (session.current === asked) setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // One save at a time: each reads the profile first, so two at once would undo each other.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const save = useCallback((change: (current: Profile) => Partial<Profile>) => {
    const run = queue.current.catch(() => {}).then(async () => setProfile(await saveProfile(change)));
    queue.current = run;
    return run;
  }, []);

  const value = useMemo(() => ({ profile, loading, error, load, save }), [profile, loading, error, load, save]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The shared profile; loads it if no screen has yet. */
export function useProfile() {
  const store = useContext(Ctx);
  const { profile, load } = store;
  const asked = useRef(false);
  useEffect(() => {
    if (!profile && !asked.current) {
      asked.current = true;
      load();
    }
  }, [profile, load]);
  return store;
}

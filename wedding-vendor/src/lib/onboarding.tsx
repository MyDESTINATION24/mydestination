import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { req } from './api';
import { useAuth } from './auth';
import { KEYS, storage } from './storage';

/** The website's VendorContext: one draft shared by every onboarding step. */
export type Draft = {
  basicInfo: { name: string; category: string; location: string; experience: string; phone: string; email: string };
  portfolio: string[];
  services: { name: string; description: string }[];
  pricing: { basePrice: string; premiumPrice: string; description: string };
  kyc: { aadhar: string | null; pan: string | null; photo: string | null };
};

const blank = (): Draft => ({
  basicInfo: { name: '', category: '', location: '', experience: '', phone: '', email: '' },
  portfolio: [],
  services: [{ name: '', description: '' }],
  pricing: { basePrice: '', premiumPrice: '', description: '' },
  kyc: { aadhar: null, pan: null, photo: null },
});

type DraftState = {
  draft: Draft;
  loaded: boolean;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  /** POST /wedding/vendor/apply with the whole draft, like the website's submitForm. */
  apply: () => Promise<any>;
};

const Ctx = createContext<DraftState>(null as any);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { vendor, onboarding } = useAuth();
  const [draft, setDraft] = useState<Draft>(blank);
  const [loaded, setLoaded] = useState(false);
  const account = useRef(vendor);

  useEffect(() => {
    (async () => {
      const saved = await storage.getJSON<Partial<Draft>>(KEYS.draft);
      const v = account.current;
      const b = blank();
      const info = { ...b.basicInfo, ...(saved?.basicInfo || {}) };
      setDraft({
        ...b,
        services: saved?.services?.length ? saved.services : b.services,
        pricing: { ...b.pricing, ...(saved?.pricing || {}) },
        basicInfo: {
          ...info,
          name: info.name || v?.name || '',
          email: info.email || v?.email || '',
          phone: info.phone || v?.phone || '',
          category: info.category || v?.category || '',
        },
      });
      setLoaded(true);
    })();
  }, []);

  // Text only: identity documents and photos are never written to the phone's storage.
  useEffect(() => {
    if (!loaded || !onboarding) return;
    const { basicInfo, services, pricing } = draft;
    const t = setTimeout(() => storage.setJSON(KEYS.draft, { basicInfo, services, pricing }).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [draft, loaded, onboarding]);

  const set = useCallback(<K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value })), []);
  const apply = useCallback(() => req.post('/wedding/vendor/apply', draft, { timeout: 180000 }), [draft]);

  const value = useMemo(() => ({ draft, loaded, set, apply }), [draft, loaded, set, apply]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useOnboarding = () => useContext(Ctx);

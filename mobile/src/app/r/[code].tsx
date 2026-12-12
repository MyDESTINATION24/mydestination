import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { KEYS, storage } from '@/lib/storage';

/** Referral link (mydestination.in/r/CODE): keep the code for signup. */
export default function ReferralLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { token } = useAuth();
  useEffect(() => {
    (async () => {
      const clean = String(code || '').trim().toUpperCase();
      if (clean) await storage.set(KEYS.referral, clean);
      router.replace(token ? '/(tabs)' : { pathname: '/signup', params: { ref: clean } });
    })();
  }, [code, token]);
  return <Loading label="Applying your invite…" />;
}

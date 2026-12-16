import React from 'react';
import { ErrorView, Loading } from './ui';
import { Profile } from '@/lib/profile';
import { useProfile } from '@/lib/profileStore';

/** Loading and error states around anything that needs the vendor profile. */
export default function ProfileGate({ children }: { children: (profile: Profile) => React.ReactNode }) {
  const { profile, loading, error, load } = useProfile();
  if (profile) return <>{children(profile)}</>;
  if (error && !loading) return <ErrorView message={error} onRetry={load} />;
  return <Loading label="Loading your profile…" />;
}

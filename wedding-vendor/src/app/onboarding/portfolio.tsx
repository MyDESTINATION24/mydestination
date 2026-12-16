import React from 'react';
import { router } from 'expo-router';
import { T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import { PhotoGrid, usePhotoPicker } from '@/components/PhotoBox';
import { space } from '@/theme';
import { useOnboarding } from '@/lib/onboarding';
import { MAX_PORTFOLIO } from '@/lib/profile';

/** Website Step2Portfolio (built there, but not linked), so it stays optional here. */
export default function Portfolio() {
  const { draft, set } = useOnboarding();
  const { busy, pick } = usePhotoPicker();
  const photos = draft.portfolio;
  const room = MAX_PORTFOLIO - photos.length;

  const add = async () => {
    const more = await pick(Math.min(room, 10));
    if (more.length) set('portfolio', [...photos, ...more]);
  };

  return (
    <OnboardingShell step={2} subtitle="Show your best work" nextTitle={photos.length ? 'Next' : 'Skip for now'} onNext={() => router.push('/onboarding/services')} busy={busy}>
      <T v="h3">Portfolio</T>
      <T v="small" style={{ marginTop: 4, marginBottom: space.lg }}>Add up to {MAX_PORTFOLIO} photos of your work. You can also do this later from your profile.</T>
      <PhotoGrid photos={photos} busy={busy} onAdd={room > 0 ? add : undefined} onRemove={(i) => set('portfolio', photos.filter((_, x) => x !== i))} />
      <T v="tiny" center style={{ marginTop: space.md }}>{photos.length} image{photos.length === 1 ? '' : 's'} selected</T>
    </OnboardingShell>
  );
}

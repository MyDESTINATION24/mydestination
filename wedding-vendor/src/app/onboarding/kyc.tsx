import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import { PhotoBox } from '@/components/PhotoBox';
import { colors, radius, space } from '@/theme';
import { Draft, useOnboarding } from '@/lib/onboarding';

/** Website Step5KYC: Aadhaar and vendor photo required, PAN optional. */
export default function Kyc() {
  const { draft, set } = useOnboarding();
  const [touched, setTouched] = useState(false);
  const k = draft.kyc;
  const update = (patch: Partial<Draft['kyc']>) => set('kyc', { ...k, ...patch });
  const next = () => {
    setTouched(true);
    if (k.aadhar && k.photo) router.push('/onboarding/review');
  };
  return (
    <OnboardingShell step={5} title="KYC Verification" subtitle="Verify your business identity" onNext={next}>
      <View style={{ flexDirection: 'row', gap: space.sm, backgroundColor: '#F8F3F4', borderRadius: radius.md, padding: space.md, marginBottom: space.lg }}>
        <ShieldCheck size={18} color={colors.maroon} />
        <T v="small" style={{ flex: 1 }}>Our team uses these only to verify your business.</T>
      </View>
      <PhotoBox label="Aadhaar card *" hint="Clear photo of the card" value={k.aadhar} onChange={(aadhar) => update({ aadhar })} error={touched && !k.aadhar ? 'Aadhaar card is required for verification' : ''} />
      <PhotoBox label="Vendor / business photo *" hint="Professional photo or logo" value={k.photo} onChange={(photo) => update({ photo })} error={touched && !k.photo ? 'Vendor photo is required' : ''} />
      <PhotoBox label="PAN card" optional hint="Clear photo of the card" value={k.pan} onChange={(pan) => update({ pan })} />
    </OnboardingShell>
  );
}

import React, { useState } from 'react';
import { router } from 'expo-router';
import { Field, T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import { colors, space } from '@/theme';
import { digits } from '@/lib/forms';
import { Draft, useOnboarding } from '@/lib/onboarding';

/** Website Step4Pricing: base price required, premium can't be lower. */
export default function Pricing() {
  const { draft, set } = useOnboarding();
  const p = draft.pricing;
  const [touched, setTouched] = useState(false);
  const update = (patch: Partial<Draft['pricing']>) => set('pricing', { ...p, ...patch });
  const baseError = touched && !Number(p.basePrice) ? 'Base price is required.' : '';
  const low = !!p.premiumPrice && Number(p.premiumPrice) < Number(p.basePrice);

  const next = () => {
    setTouched(true);
    if (!Number(p.basePrice) || low) return;
    router.push('/onboarding/kyc');
  };
  return (
    <OnboardingShell step={4} subtitle="Set your pricing" onNext={next}>
      <T v="h3">Pricing Details</T>
      <T v="small" style={{ marginTop: 4, marginBottom: space.lg }}>Help couples understand your pricing range.</T>
      <Field label="Base package price *" left={<T bold color={colors.textMuted}>₹</T>} value={p.basePrice} onChangeText={(v) => update({ basePrice: digits(v, 9) })} keyboardType="number-pad" placeholder="e.g. 150000" error={baseError} />
      <Field label="Premium package price" left={<T bold color={colors.textMuted}>₹</T>} value={p.premiumPrice} onChangeText={(v) => update({ premiumPrice: digits(v, 9) })} keyboardType="number-pad" placeholder="e.g. 350000" error={low ? 'Premium package price cannot be less than the Base package price.' : ''} />
      <Field label="Package description" value={p.description} onChangeText={(description) => update({ description })} multiline placeholder="Describe what's included in your packages…" />
    </OnboardingShell>
  );
}

import React, { useState } from 'react';
import { router } from 'expo-router';
import { Gift } from 'lucide-react-native';
import { Button, Field } from '@/components/ui';
import StepShell from '@/components/StepShell';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { getReg, saveReg } from '@/lib/regSession';

/** Website StepReferral: PATCH /drivers/onboarding/referral (empty code = skip). */
export default function StepReferral() {
  const s = getReg();
  const [code, setCode] = useState(String(s.referralCode || ''));
  const [loading, setLoading] = useState<'' | 'next' | 'skip'>('');
  const [error, setError] = useState('');

  const next = async (skip: boolean) => {
    setLoading(skip ? 'skip' : 'next');
    setError('');
    try {
      const referralCode = skip ? '' : code.trim().toUpperCase();
      const body = await req.patch('/drivers/onboarding/referral', { registrationId: s.registrationId, phone: s.phone, referralCode });
      saveReg({ referralCode, referralSession: body?.data?.session || null });
      router.push('/register/vehicle');
    } catch (e) {
      setError(errorMessage(e, 'Unable to save referral code'));
    } finally {
      setLoading('');
    }
  };

  return (
    <StepShell
      step={2}
      kicker="Rewards program"
      title="Got a code?"
      subtitle="Enter a referral code to unlock joining bonuses and rewards."
      error={error}
      footer={
        <>
          <Button title="Apply & Continue" loading={loading === 'next'} disabled={!code.trim()} onPress={() => next(false)} />
          <Button title="Skip for now" variant="ghost" loading={loading === 'skip'} onPress={() => next(true)} style={{ marginTop: space.xs }} />
        </>
      }
    >
      <Field
        label="Referral code"
        value={code}
        onChangeText={(v) => setCode(v.toUpperCase())}
        autoCapitalize="characters"
        placeholder="e.g. MD1234"
        left={<Gift size={18} color={colors.textMuted} style={{ marginRight: 8 }} />}
      />
    </StepShell>
  );
}

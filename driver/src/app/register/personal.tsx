import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Mail, Phone, User } from 'lucide-react-native';
import { Button, Chip, Field, T } from '@/components/ui';
import StepShell from '@/components/StepShell';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { getReg, saveReg } from '@/lib/regSession';

const NAME_REGEX = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Website StepPersonal: PATCH /drivers/onboarding/personal. */
export default function StepPersonal() {
  const s = getReg();
  const isOwner = s.role === 'owner';
  const [fullName, setFullName] = useState(s.fullName || '');
  const [email, setEmail] = useState(s.email || '');
  const [gender, setGender] = useState(s.gender || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const next = async () => {
    const name = fullName.trim();
    const mail = email.trim().toLowerCase();
    if (!name || !mail || !gender) return setError('Please fill all required details');
    if (!NAME_REGEX.test(name)) return setError(`${isOwner ? 'Owner' : 'Driver'} name should contain alphabets only`);
    if (!EMAIL_REGEX.test(mail)) return setError('Please enter a valid email address, example aa@gmail.com');
    setLoading(true);
    setError('');
    try {
      const body = await req.patch('/drivers/onboarding/personal', {
        registrationId: s.registrationId,
        phone: s.phone,
        fullName: name,
        email: mail,
        gender,
      });
      saveReg({ fullName: name, email: mail, gender, personalSession: body?.data?.session || null });
      router.push('/register/referral');
    } catch (e) {
      setError(errorMessage(e, 'Unable to save personal details'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <StepShell
      step={1}
      kicker="Profile setup"
      title="Tell us about you"
      subtitle="These details appear on your partner profile."
      error={error}
      footer={<Button title="Continue" loading={loading} onPress={next} />}
    >
      <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Enter your name" left={<User size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
      <Field label="Phone number" value={`+91 ${s.phone || ''}`} editable={false} left={<Phone size={18} color={colors.success} style={{ marginRight: 8 }} />} />
      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="name@gmail.com"
        keyboardType="email-address"
        autoCapitalize="none"
        left={<Mail size={18} color={colors.textMuted} style={{ marginRight: 8 }} />}
      />
      <T v="small" bold style={{ marginBottom: space.sm, color: colors.text }}>
        Gender
      </T>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {['Male', 'Female', 'Other'].map((g) => (
          <Chip key={g} label={g} active={gender === g} onPress={() => setGender(g)} style={{ flex: 1, alignItems: 'center' }} />
        ))}
      </View>
    </StepShell>
  );
}

import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Gift, Mail, Phone, User as UserIcon } from 'lucide-react-native';
import AuthShell from '@/components/AuthShell';
import OtpInput from '@/components/OtpInput';
import { Button, Field, Row, Spacer, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { authApi } from '@/lib/authApi';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { KEYS, storage } from '@/lib/storage';
import { colors } from '@/theme';

type RefState = { state: 'idle' | 'checking' | 'valid' | 'invalid'; message: string };

export default function Signup() {
  const params = useLocalSearchParams<{ phone?: string; ref?: string }>();
  const { signIn } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState({ name: '', phone: String(params.phone || ''), email: '', referralCode: String(params.ref || '') });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ref, setRef] = useState<RefState>({ state: 'idle', message: '' });
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (!form.referralCode) storage.get(KEYS.referral).then((c) => c && setForm((f) => ({ ...f, referralCode: c })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setTimeout(() => setTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [timer]);

  // Check the referral code as it is typed (debounced), like the website.
  useEffect(() => {
    const code = form.referralCode.trim();
    if (code.length < 4) {
      setRef({ state: 'idle', message: '' });
      return;
    }
    setRef({ state: 'checking', message: 'Checking code…' });
    const id = setTimeout(async () => {
      try {
        const res = await authApi.validateReferral(code);
        if (res?.valid === false || res?.success === false) setRef({ state: 'invalid', message: 'Invalid referral code' });
        else setRef({ state: 'valid', message: res?.message || 'Referral code applied' });
      } catch (e) {
        setRef({ state: 'invalid', message: errorMessage(e, 'Invalid referral code') });
      }
    }, 600);
    return () => clearTimeout(id);
  }, [form.referralCode]);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const e: Record<string, string> = {};
    const name = form.name.trim();
    if (!name) e.name = 'Name is required';
    else if (name.length < 3) e.name = 'Name must be at least 3 characters';
    else if (!/^[a-zA-Z\s]+$/.test(name)) e.name = 'Name can only contain letters';
    if (!/^[6-9]\d{9}$/.test(form.phone)) e.phone = 'Enter a valid 10-digit mobile number';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email';
    if (form.referralCode.trim()) {
      if (form.referralCode.trim().length < 4) e.referralCode = 'Referral code must be at least 4 characters';
      else if (ref.state === 'invalid') e.referralCode = ref.message;
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const sendOtp = async () => {
    setError('');
    if (!validate()) return;
    setLoading(true);
    try {
      await authApi.sendOtp(form.phone, 'register', form.email.trim());
      setStep(2);
      setOtp('');
      setTimer(120);
    } catch (e: any) {
      const msg = errorMessage(e, 'Failed to send OTP');
      if (/already|exist|registered/i.test(msg)) {
        toast('This number already has an account. Please log in.');
        router.replace({ pathname: '/login', params: { phone: form.phone } });
      } else setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (code = otp) => {
    setError('');
    if (code.length !== 6) return setError('Please enter the 6-digit OTP');
    setLoading(true);
    try {
      const res = await authApi.verifyOtp({
        phone: form.phone,
        otp: code,
        name: form.name.trim(),
        email: form.email.trim() || undefined,
        referralCode: form.referralCode.trim() || undefined,
      });
      if (!res?.token) throw { message: res?.message || 'Signup failed' };
      await storage.remove(KEYS.referral);
      await signIn(res.token, res.user || null);
      toast('Welcome to MY DESTINATION!', 'success');
      router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(e, 'Invalid OTP'));
    } finally {
      setLoading(false);
    }
  };

  if (step === 2) {
    return (
      <AuthShell title="Verify your number" subtitle={`Enter the 6-digit code sent to +91 ${form.phone}`}>
        <OtpInput
          value={otp}
          onChange={(v) => {
            setOtp(v);
            if (v.length === 6) verify(v);
          }}
        />
        {error ? (
          <T v="small" color={colors.danger} style={{ marginTop: 12 }}>
            {error}
          </T>
        ) : null}
        <Spacer h={24} />
        <Button title="Create account" onPress={() => verify()} loading={loading} />
        <Row style={{ justifyContent: 'space-between', marginTop: 20 }}>
          <Pressable onPress={() => setStep(1)}>
            <T v="small" color={colors.primary} bold>
              Edit details
            </T>
          </Pressable>
          {timer > 0 ? (
            <T v="small">Resend in {Math.floor(timer / 60)}:{String(timer % 60).padStart(2, '0')}</T>
          ) : (
            <Pressable onPress={sendOtp}>
              <T v="small" color={colors.primary} bold>
                Resend OTP
              </T>
            </Pressable>
          )}
        </Row>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute">
      <Field label="Full name" value={form.name} onChangeText={set('name')} placeholder="Your name" error={errors.name} left={<UserIcon size={18} color={colors.textMuted} />} autoCapitalize="words" />
      <Field
        label="Mobile number"
        value={form.phone}
        onChangeText={(v) => set('phone')(v.replace(/\D/g, '').slice(0, 10))}
        keyboardType="number-pad"
        placeholder="10-digit mobile number"
        error={errors.phone}
        left={
          <Row gap={6}>
            <Phone size={18} color={colors.textMuted} />
            <T bold>+91</T>
          </Row>
        }
      />
      <Field label="Email (optional)" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" error={errors.email} left={<Mail size={18} color={colors.textMuted} />} />
      <Field
        label="Referral code (optional)"
        value={form.referralCode}
        onChangeText={(v) => set('referralCode')(v.toUpperCase())}
        autoCapitalize="characters"
        placeholder="Have a code?"
        error={errors.referralCode}
        left={<Gift size={18} color={colors.textMuted} />}
      />
      {ref.state !== 'idle' && !errors.referralCode ? (
        <T v="tiny" color={ref.state === 'valid' ? colors.success : ref.state === 'invalid' ? colors.danger : colors.textMuted} style={{ marginTop: -6, marginBottom: 12 }}>
          {ref.message}
        </T>
      ) : null}
      {error ? (
        <T v="small" color={colors.danger} style={{ marginBottom: 12 }}>
          {error}
        </T>
      ) : null}
      <Button title="Get OTP" onPress={sendOtp} loading={loading} />
      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <Row gap={4}>
          <T v="small">Already have an account?</T>
          <Pressable onPress={() => router.replace({ pathname: '/login', params: { phone: form.phone } })}>
            <T v="small" color={colors.primary} bold>
              Log in
            </T>
          </Pressable>
        </Row>
      </View>
    </AuthShell>
  );
}

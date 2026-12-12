import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { Button, Field, T } from '@/components/ui';
import AuthShell from '@/components/AuthShell';
import OtpInput from '@/components/OtpInput';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { homeFor, useAuth } from '@/lib/auth';

/** Website HotelLoginPage: phone → 6-digit OTP (POST /auth/send-otp, /auth/verify-otp with role 'partner'). */
export default function Login() {
  const { token, partner, signIn } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(0);
  const phoneValid = /^[6-9]\d{9}$/.test(phone);

  useEffect(() => {
    if (step !== 2 || timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, timer]);

  if (token) return <Redirect href={homeFor(partner) as any} />;

  const sendOtp = async () => {
    setError('');
    if (!phoneValid) return setError('Enter a valid 10-digit mobile number starting with 6-9');
    setLoading(true);
    try {
      await req.post('/auth/send-otp', { phone, type: 'login', role: 'partner' });
      setOtp('');
      setTimer(120);
      setStep(2);
    } catch (e: any) {
      if (e?.data?.isBlocked || e?.status === 403) setError(errorMessage(e, 'Your account has been blocked.'));
      else if (e?.status === 404) setError('Account not found. Please register first.');
      else setError(errorMessage(e, 'Failed to send OTP'));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    setError('');
    if (otp.length !== 6) return setError('Please enter the complete 6-digit OTP');
    setLoading(true);
    try {
      const res = await req.post('/auth/verify-otp', { phone, otp, role: 'partner' });
      if (!res?.token || String(res?.user?.role || '').toLowerCase() !== 'partner') {
        throw new Error('This number is not a hotel partner account.');
      }
      await signIn(res.token, res.user);
      router.replace(homeFor(res.user) as any);
    } catch (e) {
      setError(errorMessage(e, 'Verification failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell hideBack={step === 1} onBack={() => setStep(1)}>
      <T v="h2">{step === 1 ? 'Partner Login' : 'Verify your number'}</T>
      <T v="small" style={{ marginTop: 4, marginBottom: space.xl }}>
        {step === 1 ? 'Manage your hotel property efficiently' : `Enter the 6-digit code sent to +91 ${phone}`}
      </T>

      {step === 1 ? (
        <>
          <Field
            label="Mobile number"
            value={phone}
            onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
            keyboardType="phone-pad"
            placeholder="00000 00000"
            maxLength={10}
            left={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Phone size={16} color={colors.textMuted} />
                <T bold>+91</T>
              </View>
            }
            onSubmitEditing={sendOtp}
          />
          {error ? <T v="small" color={colors.danger} style={{ marginBottom: space.md }}>{error}</T> : null}
          <Button title="Continue" onPress={sendOtp} loading={loading} disabled={!phoneValid} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xl }}>
            <T v="small">Don't have a partner account? </T>
            <T v="small" bold color={colors.primary} onPress={() => router.push('/register')}>
              Register now
            </T>
          </View>
        </>
      ) : (
        <>
          <OtpInput value={otp} onChange={setOtp} length={6} />
          {error ? <T v="small" color={colors.danger} style={{ marginTop: space.md }}>{error}</T> : null}
          <Button title="Login" onPress={verify} loading={loading} disabled={otp.length !== 6} style={{ marginTop: space.xl }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg }}>
            <Pressable onPress={() => { setStep(1); setOtp(''); setError(''); }} hitSlop={8}>
              <T v="small" bold color={colors.textMuted}>Change number</T>
            </Pressable>
            {timer > 0 ? (
              <T v="small">Resend in {Math.floor(timer / 60)}:{String(timer % 60).padStart(2, '0')}</T>
            ) : (
              <Pressable onPress={sendOtp} hitSlop={8} disabled={loading}>
                <T v="small" bold color={colors.primary}>Resend OTP</T>
              </Pressable>
            )}
          </View>
        </>
      )}
    </AuthShell>
  );
}

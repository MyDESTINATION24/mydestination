import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Phone } from 'lucide-react-native';
import { Button, Field, Row, T } from '@/components/ui';
import AuthShell from '@/components/AuthShell';
import OtpInput from '@/components/OtpInput';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { digits } from '@/lib/forms';
import { homeFor, useAuth } from '@/lib/auth';

/** Website VendorLogin: phone → 6-digit OTP (POST /wedding/vendor/send-otp, /wedding/vendor/login). */
export default function Login() {
  const { token, vendor, onboarding, signIn } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (step !== 2 || timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, timer]);

  if (token) return <Redirect href={homeFor(vendor, onboarding) as any} />;

  const sendOtp = async () => {
    setError('');
    if (phone.length !== 10) return setError('Please enter a valid 10-digit mobile number');
    setLoading(true);
    try {
      await req.post('/wedding/vendor/send-otp', { phone });
      setOtp('');
      setTimer(60);
      setStep(2);
    } catch (e) {
      // 404 = not registered, 403 = application pending or rejected: the server's message says which.
      setError(errorMessage(e, 'Failed to send OTP. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    setError('');
    if (otp.length !== 6) return setError('Please enter the complete 6-digit OTP');
    setLoading(true);
    try {
      const res = await req.post('/wedding/vendor/login', { phone, otp });
      if (!res?.token) throw new Error('Verification failed');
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
      <T v="h1" center>{step === 1 ? 'Welcome Back' : 'Verify your number'}</T>
      <T v="small" center style={{ marginTop: 6, marginBottom: space.xxl }}>
        {step === 1 ? 'Log in to your vendor account with your mobile number' : `Enter the 6-digit code sent to +91 ${phone}`}
      </T>

      {step === 1 ? (
        <>
          <Field
            label="Mobile number"
            value={phone}
            onChangeText={(v) => setPhone(digits(v))}
            keyboardType="phone-pad"
            placeholder="10-digit mobile number"
            maxLength={10}
            left={
              <Row gap={6}>
                <Phone size={16} color={colors.textMuted} />
                <T bold>+91</T>
              </Row>
            }
            onSubmitEditing={sendOtp}
          />
          {error ? <T v="small" color={colors.danger} style={{ marginBottom: space.md }}>{error}</T> : null}
          <Button title="Send OTP" variant="maroon" onPress={sendOtp} loading={loading} disabled={phone.length !== 10} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xl }}>
            <T v="small">Don&apos;t have an account? </T>
            <T v="small" bold color={colors.maroon} onPress={() => router.push('/register')}>Sign up</T>
          </View>
        </>
      ) : (
        <>
          <OtpInput value={otp} onChange={setOtp} length={6} />
          {error ? <T v="small" color={colors.danger} style={{ marginTop: space.md }}>{error}</T> : null}
          <Button title="Verify & Login" variant="maroon" onPress={verify} loading={loading} disabled={otp.length !== 6} style={{ marginTop: space.xl }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg }}>
            <Pressable onPress={() => { setStep(1); setOtp(''); setError(''); }} hitSlop={8}>
              <T v="small" bold>Change number</T>
            </Pressable>
            {timer > 0 ? (
              <T v="small">Resend in {timer}s</T>
            ) : (
              <Pressable onPress={sendOtp} hitSlop={8} disabled={loading}>
                <T v="small" bold color={colors.maroon}>Resend OTP</T>
              </Pressable>
            )}
          </View>
        </>
      )}
    </AuthShell>
  );
}

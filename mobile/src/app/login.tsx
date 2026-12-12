import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Phone } from 'lucide-react-native';
import AuthShell from '@/components/AuthShell';
import OtpInput from '@/components/OtpInput';
import { Button, Field, Row, Spacer, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { authApi } from '@/lib/authApi';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { KEYS, storage } from '@/lib/storage';
import { colors, radius, space } from '@/theme';

const RESEND_SECONDS = 120;

export default function Login() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const { signIn } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState(String(params.phone || ''));
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setTimeout(() => setTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [timer]);

  const sendOtp = async () => {
    setError('');
    if (!/^\d{10}$/.test(phone)) return setError('Please enter a valid 10-digit phone number');
    setLoading(true);
    try {
      await authApi.sendOtp(phone, 'login');
      setStep(2);
      setOtp('');
      setTimer(RESEND_SECONDS);
    } catch (e: any) {
      if (e?.data?.isBlocked || e?.status === 403) {
        setError(errorMessage(e, 'Your account has been blocked. Please contact support.'));
      } else if (e?.data?.requiresRegistration || e?.status === 404) {
        toast('No account with this number yet. Let’s create one.');
        router.replace({ pathname: '/signup', params: { phone } });
      } else {
        setError(errorMessage(e, 'Failed to send OTP'));
      }
    } finally {
      setLoading(false);
    }
  };

  const verify = async (code = otp) => {
    setError('');
    if (code.length !== 6) return setError('Please enter the 6-digit OTP');
    setLoading(true);
    try {
      const referralCode = (await storage.get(KEYS.referral)) || undefined;
      const res = await authApi.verifyOtp({ phone, otp: code, ...(referralCode ? { referralCode } : {}) });
      if (!res?.token) throw { message: res?.message || 'Login failed' };
      if (referralCode) await storage.remove(KEYS.referral);
      await signIn(res.token, res.user || null);
      router.replace('/(tabs)');
    } catch (e) {
      setError(errorMessage(e, 'Invalid OTP'));
    } finally {
      setLoading(false);
    }
  };

  if (step === 2) {
    return (
      <AuthShell title="Verify your number" subtitle={`Enter the 6-digit code sent to +91 ${phone}`}>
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
        <Button title="Verify & continue" onPress={() => verify()} loading={loading} />
        <Row style={{ justifyContent: 'space-between', marginTop: 20 }}>
          <Pressable onPress={() => setStep(1)}>
            <T v="small" color={colors.primary} bold>
              Change number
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
    <AuthShell title="Welcome back" subtitle="Log in with your mobile number">
      <Field
        label="Mobile number"
        value={phone}
        onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
        keyboardType="number-pad"
        autoComplete="tel-national"
        placeholder="10-digit mobile number"
        maxLength={10}
        left={
          <Row gap={5} style={styles.dialCode}>
            <Phone size={16} color={colors.primary} />
            <T v="small" bold color={colors.primary}>+91</T>
          </Row>
        }
        error={error}
        onSubmitEditing={sendOtp}
      />
      <Button title="Get OTP" onPress={sendOtp} loading={loading} />
      <View style={styles.account}>
        <Row gap={4} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
          <T v="small">New to MY DESTINATION?</T>
          <Pressable hitSlop={10} accessibilityRole="link" onPress={() => router.push({ pathname: '/signup', params: { phone } })}>
            <T v="small" color={colors.primary} bold>
              Create account
            </T>
          </Pressable>
        </Row>
      </View>
      <T v="tiny" center style={{ marginTop: space.lg }}>
        By continuing you agree to our Terms and Privacy Policy.
      </T>
      <Row style={{ justifyContent: 'center', marginTop: 6 }} gap={16}>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/legal/terms')}>
          <T v="tiny" color={colors.primary} bold>
            Terms
          </T>
        </Pressable>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/legal/privacy')}>
          <T v="tiny" color={colors.primary} bold>
            Privacy
          </T>
        </Pressable>
      </Row>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  dialCode: { backgroundColor: colors.primarySoft, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.sm },
  account: { alignItems: 'center', marginTop: space.lg, paddingVertical: space.md, paddingHorizontal: space.sm, borderRadius: radius.md, backgroundColor: colors.bg },
});

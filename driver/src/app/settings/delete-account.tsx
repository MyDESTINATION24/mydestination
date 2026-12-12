import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { Button, Card, Header, Screen, T } from '@/components/ui';
import OtpInput from '@/components/OtpInput';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const REASONS = ['Low earnings', 'Too many technical issues', 'Switching to another platform', 'Privacy concerns', 'Taking a break', 'Other'];
const CONSEQUENCES = [
  'Your driver account will be removed from the database',
  'You will be logged out on this device',
  'You cannot accept rides with this account after deletion',
  'Completed ride history may still keep trip records for receipts and reports',
];

/** Website DeleteAccount: reason → OTP to the registered phone → DELETE /drivers/me. */
export default function DeleteAccount() {
  const { driver, role, signOut } = useAuth();
  const phone = String(driver?.phone || '').replace(/\D/g, '').slice(-10);
  const pending = driver?.deletionRequest?.status === 'pending';
  const [reason, setReason] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const sendOtp = async () => {
    if (!phone) return setError('No phone number on this account');
    setBusy(true);
    setError('');
    try {
      await req.post('/drivers/auth/send-otp', { phone, role });
      setOtpSent(true);
    } catch (e) {
      setError(errorMessage(e, 'Unable to send OTP. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (otp.length !== 4) return setError('Enter the 4-digit OTP');
    setBusy(true);
    setError('');
    try {
      await req.post('/drivers/auth/verify-otp', { phone, otp, role });
      await req.delete('/drivers/me', { data: { reason } });
      Alert.alert('Account deleted', 'Your driver account has been deleted.');
      await signOut();
      router.replace('/welcome');
    } catch (e) {
      setError(errorMessage(e, 'Unable to delete account'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Delete account" />
      <Screen
        contentStyle={{ padding: space.lg, gap: space.lg }}
        footer={
          otpSent ? (
            <Button title="Verify & delete account" variant="danger" loading={busy} disabled={otp.length !== 4} onPress={confirm} />
          ) : (
            <Button title={pending ? 'Deletion request pending' : 'Send OTP to continue'} variant="danger" loading={busy} disabled={!reason || pending} onPress={sendOtp} />
          )
        }
      >
        <Card style={{ backgroundColor: colors.dangerSoft, gap: space.sm }}>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <AlertTriangle size={20} color={colors.danger} />
            <T bold color={colors.danger}>
              {"This can't be undone"}
            </T>
          </View>
          {CONSEQUENCES.map((c) => (
            <T key={c} v="small" color={colors.text}>
              • {c}
            </T>
          ))}
        </Card>

        {!otpSent ? (
          <Card padded={false}>
            <T v="tiny" bold style={{ padding: space.lg, paddingBottom: space.sm }}>
              WHY ARE YOU LEAVING?
            </T>
            {REASONS.map((r) => {
              const on = reason === r;
              return (
                <Pressable key={r} onPress={() => setReason(r)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.danger : colors.border, backgroundColor: on ? colors.danger : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white }} /> : null}
                  </View>
                  <T bold color={on ? colors.danger : colors.text}>
                    {r}
                  </T>
                </Pressable>
              );
            })}
          </Card>
        ) : (
          <Card style={{ gap: space.md }}>
            <T bold>Enter the OTP sent to +91 {phone}</T>
            <OtpInput value={otp} onChange={setOtp} length={4} />
            <T v="small" color={colors.primary} onPress={busy ? undefined : sendOtp}>
              Resend OTP
            </T>
          </Card>
        )}
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

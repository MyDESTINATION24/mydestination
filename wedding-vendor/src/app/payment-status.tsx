import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Clock, XCircle } from 'lucide-react-native';
import { Button, Card, Screen, T } from '@/components/ui';
import { colors, rupees, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { checkOrder, PayState } from '@/lib/payments';
import { KEYS, storage } from '@/lib/storage';

/**
 * Website PaymentStatusPage. Unlike the site, an order that is still pending or
 * can't be checked is shown as such, never as paid or failed.
 */
export default function PaymentStatus() {
  const { orderId, kind } = useLocalSearchParams<{ orderId?: string; kind?: string }>();
  const { refreshMe } = useAuth();
  const [result, setResult] = useState<PayState | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(true);

  const verify = useCallback(async () => {
    setBusy(true);
    setProblem('');
    try {
      if (!orderId) throw new Error('There is no payment to check.');
      // PhonePe can take a few seconds to settle.
      let r = await checkOrder(orderId);
      for (let i = 0; i < 3 && r.state === 'PENDING'; i++) {
        await new Promise((done) => setTimeout(done, 2500));
        r = await checkOrder(orderId);
      }
      setResult(r);
      if (r.state !== 'PENDING') await storage.remove(KEYS.pendingOrder).catch(() => {});
      if (r.state === 'COMPLETED') await refreshMe();
    } catch (e) {
      setProblem(errorMessage(e, 'Could not check the payment.'));
    } finally {
      setBusy(false);
    }
  }, [orderId, refreshMe]);

  useEffect(() => {
    verify();
  }, [verify]);

  const wallet = kind === 'wallet';
  const leave = () => (wallet ? router.replace('/(tabs)/wallet') : router.replace('/'));
  const state = busy ? 'CHECKING' : result?.state || 'PENDING';
  const view = {
    CHECKING: { icon: <ActivityIndicator size="large" color={colors.primary} />, title: 'Verifying Payment', text: 'Please wait while we confirm your payment with PhonePe.' },
    COMPLETED: {
      icon: <CheckCircle2 size={56} color={colors.success} />,
      title: 'Payment Successful!',
      text: `${result?.amount ? `${rupees(result.amount)} received. ` : ''}${wallet ? 'The amount is now in your wallet.' : 'Your plan is active.'}`,
    },
    FAILED: { icon: <XCircle size={56} color={colors.danger} />, title: 'Payment Failed', text: 'The payment did not go through. If money left your account, your bank will return it.' },
    PENDING: {
      icon: <Clock size={56} color={colors.warning} />,
      title: 'Payment Not Confirmed Yet',
      text: problem || 'PhonePe has not confirmed this payment. If you paid, check again in a minute. Please do not pay twice.',
    },
  }[state];

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <Card style={{ alignItems: 'center', paddingVertical: 40 }}>
        <View style={styles.icon}>{view.icon}</View>
        <T v="h2" center>{view.title}</T>
        <T v="small" center style={{ marginTop: space.sm, lineHeight: 19 }}>{view.text}</T>
        {orderId ? <T v="tiny" center style={{ marginTop: space.md }}>Order {orderId}</T> : null}
        {busy ? null : (
          <View style={{ alignSelf: 'stretch', gap: space.md, marginTop: space.xl }}>
            {state === 'PENDING' && orderId ? <Button title="Check again" variant="maroon" onPress={verify} /> : null}
            <Button title={wallet ? 'Go to Wallet' : state === 'COMPLETED' ? 'Go to Dashboard' : 'Back to Plans'} variant={state === 'PENDING' ? 'outline' : 'maroon'} onPress={leave} />
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ icon: { height: 70, justifyContent: 'center', marginBottom: space.md } });

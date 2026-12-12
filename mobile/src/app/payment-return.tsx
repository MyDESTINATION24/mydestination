import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Clock, XCircle } from 'lucide-react-native';
import { Button, Loading, Screen, Spacer, T } from '@/components/ui';
import { clearPending, PaymentResult, readPending, verifyPayment } from '@/lib/payments';
import { colors, space } from '@/theme';

/** mydestination://payment-return?to=<return page> — PhonePe sent the customer back. */
export default function PaymentReturn() {
  const { to, state, title, message, route } = useLocalSearchParams<{ to?: string; state?: string; title?: string; message?: string; route?: string }>();
  const [result, setResult] = useState<PaymentResult | null>(null);

  useEffect(() => {
    // Already checked by the caller (customer closed the tab): just show it.
    if (state) {
      setResult({ ok: state === 'ok', pending: state === 'pending', title: String(title || ''), message: String(message || ''), route: route ? String(route) : undefined });
      return;
    }
    (async () => {
      const pending = await readPending();
      if (!pending) {
        setResult({ ok: false, title: 'Payment finished', message: 'Check your wallet or bookings for the latest status.', route: '/(tabs)/bookings' });
        return;
      }
      const outcome = await verifyPayment(pending, to ? String(to) : null);
      if (outcome.ok || !outcome.pending) await clearPending();
      setResult(outcome);
    })();
  }, [to, state, title, message, route]);

  if (!result) return <Loading label="Confirming your payment…" />;

  const Icon = result.ok ? CheckCircle2 : result.pending ? Clock : XCircle;
  const tint = result.ok ? colors.success : result.pending ? colors.warning : colors.danger;
  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.xxl }}>
      <Icon size={72} color={tint} />
      <Spacer h={16} />
      <T v="h1" center>
        {result.title}
      </T>
      <T center color={colors.textMuted} style={{ marginTop: 8 }}>
        {result.message}
      </T>
      <View style={{ alignSelf: 'stretch', marginTop: 32, gap: 10 }}>
        {result.route ? <Button title={result.ok ? 'Continue' : 'View details'} onPress={() => router.replace(result.route as any)} /> : null}
        <Button title="Go home" variant="outline" onPress={() => router.replace('/(tabs)')} />
      </View>
    </Screen>
  );
}

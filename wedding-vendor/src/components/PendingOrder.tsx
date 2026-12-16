import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { Card, T } from './ui';
import { colors, space } from '@/theme';
import { KEYS, storage } from '@/lib/storage';

/** Shown while a PhonePe order of this kind is unconfirmed (app closed during payment). */
export default function PendingOrder({ kind }: { kind: 'subscription' | 'wallet' }) {
  const [orderId, setOrderId] = useState('');
  useFocusEffect(
    useCallback(() => {
      storage.getJSON<{ orderId: string; kind: string }>(KEYS.pendingOrder).then((o) => setOrderId(o?.kind === kind ? o.orderId : ''));
    }, [kind]),
  );
  if (!orderId) return null;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.warningSoft, marginBottom: space.lg }} onPress={() => router.push({ pathname: '/payment-status', params: { orderId, kind } })}>
      <Clock size={20} color={colors.warning} />
      <T v="small" bold color={colors.warning} style={{ flex: 1 }}>Your last payment is not confirmed yet. Tap to check it.</T>
    </Card>
  );
}

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownLeft, ArrowUpRight, Plus, Wallet as WalletIcon } from 'lucide-react-native';
import { Button, Card, Empty, ErrorView, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import AmountSheet from '@/components/AmountSheet';
import PendingOrder from '@/components/PendingOrder';
import TopBar from '@/components/TopBar';
import { useToast } from '@/components/toast';
import { colors, dateTime, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { topUpWallet } from '@/lib/payments';
import { useApi } from '@/lib/useApi';
import { useFocusRefetch } from '@/lib/useFocusRefetch';

/** Website VendorWallet, with its real PhonePe top-up (the site only simulates one). */
export default function Wallet() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const w = (await req.get('/wedding/vendor/wallet'))?.data || {};
    const transactions = [...((w.transactions || []) as any[])].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
    return { balance: Number(w.balance || 0), transactions };
  });
  useFocusRefetch(refresh);

  const add = async (amount: number) => {
    setBusy(true);
    try {
      await topUpWallet(amount);
      setOpen(false);
    } catch (e) {
      toast(errorMessage(e, 'Failed to add money'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Wallet" />
      {loading && !data ? (
        <Loading label="Loading wallet…" />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
          <PendingOrder kind="wallet" />
          <LinearGradient colors={[colors.maroon, colors.maroonDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balance}>
            <Row><WalletIcon size={16} color={colors.white} /><T v="label" color="rgba(255,255,255,0.8)">Available balance</T></Row>
            <T style={styles.amount}>{rupees(data?.balance, { decimals: true })}</T>
            <T v="small" color="rgba(255,255,255,0.8)">Platform commission on bookings is paid from this wallet.</T>
            <Button title="Add Money" icon={<Plus size={16} color={colors.maroon} />} textColor={colors.maroon} onPress={() => setOpen(true)} style={styles.add} />
          </LinearGradient>
          <SectionTitle title="Transactions" />
          {data?.transactions.length ? (
            <Card padded={false}>
              {data.transactions.map((t, i) => {
                const credit = String(t.type).toLowerCase() === 'credit';
                const Icon = credit ? ArrowDownLeft : ArrowUpRight;
                return (
                  <Row key={t._id || i} gap={space.md} style={[styles.txn, i > 0 && styles.border]}>
                    <View style={[styles.icon, { backgroundColor: credit ? colors.successSoft : colors.dangerSoft }]}><Icon size={18} color={credit ? colors.success : colors.danger} /></View>
                    <View style={{ flex: 1 }}>
                      <T bold lines={2}>{t.description || (credit ? 'Money added' : 'Deduction')}</T>
                      <T v="tiny">{dateTime(t.date || t.createdAt)}</T>
                    </View>
                    <T bold color={credit ? colors.success : colors.danger}>{credit ? '+' : '-'}{rupees(Math.abs(Number(t.amount || 0)), { decimals: !Number.isInteger(Number(t.amount || 0)) })}</T>
                  </Row>
                );
              })}
            </Card>
          ) : (
            <Empty title="No transactions yet" message="Top-ups and deductions will appear here." icon={<WalletIcon size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
      <AmountSheet
        open={open}
        title="Add Money"
        note="Pay securely with PhonePe. The amount is added to your vendor wallet."
        action="Proceed to pay"
        loading={busy}
        error={(n) => (n < 100 ? 'Minimum amount is ₹100' : n > 100000 ? 'Maximum top-up is ₹1,00,000' : undefined)}
        onSubmit={add}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  balance: { borderRadius: radius.xl, padding: space.xl },
  amount: { fontFamily: 'Inter_900Black', fontSize: 34, color: colors.white, marginVertical: 6 },
  add: { backgroundColor: colors.white, borderColor: colors.white, marginTop: space.lg },
  txn: { padding: space.lg },
  border: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

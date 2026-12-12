import React, { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Plus, Wallet as WalletIcon, X } from 'lucide-react-native';
import { Badge, Button, Empty, Field, InfoRow, Loading, Row, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { payWithPhonePe, showPaymentOutcome } from '@/lib/payments';
import { WalletTxn, walletApi } from '@/lib/walletApi';
import { colors, radius, rupees, shadow, space } from '@/theme';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const QUICK = [500, 1000, 2000];

export default function WalletTab() {
  const toast = useToast();
  const [balance, setBalance] = useState(0);
  const [stats, setStats] = useState<any>({});
  const [txns, setTxns] = useState<WalletTxn[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [amount, setAmount] = useState('');
  const [processing, setProcessing] = useState(false);
  const [selected, setSelected] = useState<WalletTxn | null>(null);

  const load = useCallback(async (mode: 'load' | 'refresh' = 'load') => {
    mode === 'refresh' ? setRefreshing(true) : setLoading(true);
    try {
      const [s, t] = await Promise.all([walletApi.stats('user').catch(() => ({})), walletApi.transactions('user').catch(() => [])]);
      setStats(s);
      setBalance(Number((s as any)?.currentBalance || 0));
      setTxns(t);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh whenever the tab comes back into view (e.g. after a payment).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const addMoney = async () => {
    const value = Number(amount);
    if (!value || value < 10) return toast('Minimum amount is ₹10', 'error');
    if (value > 100000) return toast('Maximum top-up is ₹1,00,000', 'error');
    setProcessing(true);
    try {
      const res = await walletApi.addMoney(value);
      if (!res?.success || !res.url) throw { message: 'Could not start the payment' };
      setSheet(false);
      const outcome = await payWithPhonePe(res.url, { kind: 'wallet', orderId: res.orderId, amount: value, successRoute: '/(tabs)/wallet' });
      showPaymentOutcome(outcome);
      setAmount('');
      load('refresh');
    } catch (e) {
      toast(errorMessage(e, 'Failed to initiate payment'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (loading && !txns.length) return <Loading />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={txns}
        keyExtractor={(t) => t._id}
        refreshing={refreshing}
        onRefresh={() => load('refresh')}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <>
            <LinearGradient colors={[colors.primaryDark, colors.primary]} style={styles.hero}>
              <SafeAreaView edges={['top']}>
                <Row gap={10} style={{ marginBottom: space.lg }}>
                  <Pressable onPress={() => router.navigate('/(tabs)/profile')} hitSlop={12} accessibilityLabel="Back">
                    <ArrowLeft size={22} color={colors.white} />
                  </Pressable>
                  <T v="h3" color={colors.white}>
                    My wallet
                  </T>
                </Row>
                <Row gap={8}>
                  <WalletIcon size={18} color={colors.primarySoft} />
                  <T v="small" color={colors.primarySoft}>
                    Wallet balance
                  </T>
                </Row>
                <T style={{ fontSize: 38, fontWeight: '800', color: colors.white, marginTop: 6 }}>{rupees(balance, { decimals: true })}</T>
                <Row style={{ marginTop: space.lg }} gap={space.lg}>
                  <View>
                    <T v="tiny" color={colors.primarySoft}>
                      Total added
                    </T>
                    <T bold color={colors.white}>
                      {rupees(stats?.totalCredits || stats?.totalEarnings || 0)}
                    </T>
                  </View>
                  <View>
                    <T v="tiny" color={colors.primarySoft}>
                      Total spent
                    </T>
                    <T bold color={colors.white}>
                      {rupees(stats?.totalDebits || stats?.totalSpent || 0)}
                    </T>
                  </View>
                </Row>
                <Button title="Add money" variant="secondary" icon={<Plus size={18} color={colors.primary} />} style={{ marginTop: space.lg }} onPress={() => setSheet(true)} />
              </SafeAreaView>
            </LinearGradient>
            <T v="h3" style={{ marginHorizontal: space.lg, marginTop: space.xl, marginBottom: space.sm }}>
              Transactions
            </T>
          </>
        }
        renderItem={({ item }) => {
          const credit = item.type === 'credit';
          return (
            <Pressable onPress={() => setSelected(item)} style={styles.txn}>
              <View style={[styles.txnIcon, { backgroundColor: credit ? colors.successSoft : colors.bg }]}>
                {credit ? <ArrowDownLeft size={18} color={colors.success} /> : <ArrowUpRight size={18} color={colors.textMuted} />}
              </View>
              <View style={{ flex: 1 }}>
                <T bold lines={1}>
                  {item.description || (credit ? 'Money added' : 'Payment')}
                </T>
                <T v="tiny">
                  {new Date(item.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </T>
              </View>
              <T bold color={credit ? colors.success : colors.text}>
                {credit ? '+' : '-'}
                {rupees(item.amount)}
              </T>
            </Pressable>
          );
        }}
        ListEmptyComponent={<Empty title="No transactions yet" message="Money you add or spend shows up here." />}
      />

      {/* Add money */}
      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={styles.backdrop}>
            <SafeAreaView edges={['bottom']} style={styles.sheet}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
                <T v="h2">Add money</T>
                <Pressable onPress={() => setSheet(false)} hitSlop={10}>
                  <X size={22} color={colors.text} />
                </Pressable>
              </Row>
              <Field
                label="Amount"
                value={amount}
                onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                placeholder="Enter amount"
                left={<T v="h3">₹</T>}
                autoFocus
              />
              <Row style={{ marginBottom: space.lg }}>
                {QUICK.map((q) => (
                  <Pressable key={q} style={[styles.quick, amount === String(q) && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]} onPress={() => setAmount(String(q))}>
                    <T bold color={colors.primary}>
                      +{rupees(q)}
                    </T>
                  </Pressable>
                ))}
              </Row>
              <Button title={`Add ${amount ? rupees(Number(amount)) : 'money'}`} loading={processing} disabled={!amount} onPress={addMoney} />
              <T v="tiny" center style={{ marginTop: 10 }}>
                Minimum ₹10 · Paid securely with PhonePe (UPI, cards, net banking)
              </T>
            </SafeAreaView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Transaction detail */}
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <Pressable style={[styles.backdrop, { justifyContent: 'center', padding: space.xl }]} onPress={() => setSelected(null)}>
          {selected ? (
            <Pressable style={[styles.sheet, { borderRadius: radius.xl }]} onPress={() => {}}>
              <View style={{ alignItems: 'center', gap: 6, marginBottom: space.lg }}>
                <View style={[styles.txnIcon, { width: 56, height: 56, borderRadius: 18, backgroundColor: selected.type === 'credit' ? colors.successSoft : colors.bg }]}>
                  {selected.type === 'credit' ? <ArrowDownLeft size={26} color={colors.success} /> : <ArrowUpRight size={26} color={colors.textMuted} />}
                </View>
                <T v="h1">
                  {selected.type === 'credit' ? '+' : '-'}
                  {rupees(selected.amount)}
                </T>
                <Badge label={selected.status || 'success'} tone={statusTone(selected.status || 'success')} />
              </View>
              <InfoRow label="Description" value={selected.description || '—'} />
              <InfoRow label="Date" value={new Date(selected.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} />
              <InfoRow label="Transaction ID" value={`#${selected._id.slice(-8).toUpperCase()}`} />
              {selected.reference ? <InfoRow label="Reference" value={selected.reference} /> : null}
              {(selected as any).bookingId ? <InfoRow label="Booking" value={`#${(selected as any).bookingId}`} /> : null}
              <Button title="Close" variant="secondary" style={{ marginTop: space.lg }} onPress={() => setSelected(null)} />
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: space.xl, paddingTop: space.lg, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  txn: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, marginHorizontal: space.lg, marginBottom: space.sm, padding: space.md, borderRadius: radius.md, ...shadow },
  txnIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl },
  quick: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
});

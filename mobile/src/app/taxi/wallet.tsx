import React, { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Gift, Plus, Send, X } from 'lucide-react-native';
import { Button, Chip, Empty, Field, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { payWithPhonePe, showPaymentOutcome } from '@/lib/payments';
import { taxi } from '@/lib/taxi/api';
import { colors, radius, rupees, shadow, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const QUICK = [100, 200, 500, 1000];

export default function TaxiWallet() {
  const toast = useToast();
  const [balance, setBalance] = useState(0);
  const [txns, setTxns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<'add' | 'send' | null>(null);
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [toDriver, setToDriver] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (mode: 'load' | 'refresh' = 'load') => {
    mode === 'refresh' ? setRefreshing(true) : setLoading(true);
    try {
      const w = await taxi.wallet();
      const data = w?.wallet || w || {};
      setBalance(Number(data.balance || 0));
      setTxns(Array.isArray(data.recentTransactions) ? data.recentTransactions : []);
    } catch {
      // keep last values
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const addMoney = async () => {
    const value = Number(amount);
    if (!value || value < 1) return toast('Enter an amount', 'error');
    setBusy(true);
    try {
      const gw = await taxi.paymentGateway().catch(() => null);
      const active = gw?.activeGateway || {};
      if (active.supportsWalletTopUp === false) throw { message: `${active.label || 'The payment gateway'} does not support wallet top-up yet.` };
      const session = await taxi.walletTopupOrder(value);
      if (!session?.checkoutUrl) throw { message: 'Unable to start PhonePe payment' };
      setSheet(null);
      const outcome = await payWithPhonePe(session.checkoutUrl, { kind: 'taxi_wallet', orderId: session.merchantTransactionId || session.orderId, amount: value, successRoute: '/taxi/wallet' });
      showPaymentOutcome(outcome);
      setAmount('');
      load('refresh');
    } catch (e) {
      toast(errorMessage(e, 'Failed to start payment'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const value = Number(amount);
    if (!/^[6-9]\d{9}$/.test(phone)) return toast('Enter a valid 10-digit mobile number', 'error');
    if (!value || value < 1) return toast('Enter an amount', 'error');
    if (value > balance) return toast('Not enough balance', 'error');
    setBusy(true);
    try {
      await (toDriver ? taxi.walletTransferToDriver(phone, value) : taxi.walletTransfer(phone, value));
      toast(`${rupees(value)} sent to ${phone}`, 'success');
      setSheet(null);
      setAmount('');
      setPhone('');
      load('refresh');
    } catch (e) {
      toast(errorMessage(e, 'Transfer failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={txns}
        keyExtractor={(t, i) => String(t.id || t._id || i)}
        refreshing={refreshing}
        onRefresh={() => load('refresh')}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={
          <>
            <LinearGradient colors={['#0F172A', '#1E293B']} style={styles.hero}>
              <SafeAreaView edges={['top']}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Pressable onPress={() => router.back()} hitSlop={10}>
                    <ArrowLeft size={22} color={colors.white} />
                  </Pressable>
                  <T bold color={colors.white}>
                    Cab wallet
                  </T>
                  <View style={{ width: 22 }} />
                </Row>
                <T v="small" color="#94A3B8" style={{ marginTop: space.xl }}>
                  Available balance
                </T>
                <T style={{ fontSize: 38, fontWeight: '800', color: colors.white }}>{rupees(balance, { decimals: true })}</T>
                <Row style={{ marginTop: space.lg }}>
                  <Button title="Add money" small variant="secondary" style={{ flex: 1 }} icon={<Plus size={15} color={colors.primary} />} onPress={() => setSheet('add')} />
                  <Button title="Send" small variant="secondary" style={{ flex: 1 }} icon={<Send size={15} color={colors.primary} />} onPress={() => setSheet('send')} />
                </Row>
              </SafeAreaView>
            </LinearGradient>
            <Pressable onPress={() => router.push('/refer')} style={styles.refer}>
              <Gift size={20} color={colors.accent} />
              <T bold style={{ flex: 1 }}>
                Refer friends and earn wallet rewards
              </T>
            </Pressable>
            <T v="h3" style={{ marginHorizontal: space.lg, marginTop: space.lg, marginBottom: space.sm }}>
              Recent transactions
            </T>
          </>
        }
        renderItem={({ item }) => {
          const credit = Number(item.amount) >= 0 && !/debit|paid|ride|transfer_out/i.test(String(item.kind || ''));
          return (
            <View style={styles.txn}>
              <View style={[styles.icon, { backgroundColor: credit ? colors.successSoft : colors.bg }]}>
                {credit ? <ArrowDownLeft size={18} color={colors.success} /> : <ArrowUpRight size={18} color={colors.textMuted} />}
              </View>
              <View style={{ flex: 1 }}>
                <T bold lines={1}>
                  {item.title || String(item.kind || 'Transaction').replace(/_/g, ' ')}
                </T>
                <T v="tiny">{item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</T>
              </View>
              <T bold color={credit ? colors.success : colors.text}>
                {credit ? '+' : '-'}
                {rupees(Math.abs(Number(item.amount || 0)))}
              </T>
            </View>
          );
        }}
        ListEmptyComponent={<Empty title="No transactions yet" message="Top up to pay for rides in one tap." />}
      />

      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={styles.backdrop}>
            <SafeAreaView edges={['bottom']} style={styles.sheet}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
                <T v="h2">{sheet === 'add' ? 'Add money' : 'Send money'}</T>
                <Pressable onPress={() => setSheet(null)} hitSlop={10}>
                  <X size={22} color={colors.text} />
                </Pressable>
              </Row>
              {sheet === 'send' ? (
                <>
                  <Row style={{ marginBottom: space.md }}>
                    <Chip label="To a rider" active={!toDriver} onPress={() => setToDriver(false)} />
                    <Chip label="To a driver" active={toDriver} onPress={() => setToDriver(true)} />
                  </Row>
                  <Field label="Mobile number" keyboardType="number-pad" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))} left={<T bold>+91</T>} />
                </>
              ) : null}
              <Field label="Amount" keyboardType="number-pad" value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 6))} left={<T v="h3">₹</T>} />
              {sheet === 'add' ? (
                <Row style={{ marginBottom: space.lg }}>
                  {QUICK.map((q) => (
                    <Pressable key={q} onPress={() => setAmount(String(q))} style={[styles.quick, amount === String(q) && { borderColor: colors.primary }]}>
                      <T bold color={colors.primary}>
                        +{q}
                      </T>
                    </Pressable>
                  ))}
                </Row>
              ) : (
                <T v="small" style={{ marginBottom: space.lg }}>
                  Balance {rupees(balance)}
                </T>
              )}
              <Button title={sheet === 'add' ? 'Pay with PhonePe' : 'Send'} loading={busy} onPress={sheet === 'add' ? addMoney : send} />
            </SafeAreaView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <TaxiTabBar active={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: space.xl, paddingTop: space.md, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  refer: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: space.lg, marginBottom: 0, padding: space.md, backgroundColor: '#FFFBEB', borderRadius: radius.md, borderWidth: 1, borderColor: '#FDE68A' },
  txn: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, marginHorizontal: space.lg, marginBottom: space.sm, padding: space.md, borderRadius: radius.md, ...shadow },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl },
  quick: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
});

import React, { useMemo, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { ArrowDownLeft, ArrowUpRight, Banknote, Plus, X } from 'lucide-react-native';
import { Badge, Button, Card, Chip, ErrorView, Field, Loading, Screen, T } from '@/components/ui';
import RazorpayCheckout, { RazorpayOrder } from '@/components/RazorpayCheckout';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useAuth } from '@/lib/auth';
import { isOwnerManaged } from '@/lib/jobs';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'ride_earning', label: 'Online rides' },
  { id: 'commission_deduction', label: 'Cash commission' },
  { id: 'top_up', label: 'Top-ups' },
  { id: 'adjustment', label: 'Adjustments' },
];
const num = (v: any, f = 0) => (Number.isFinite(Number(v)) ? Number(v) : f);
const enabled = (v: any, f = true) => (v === undefined || v === null || v === '' ? f : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()) || v === true || v === 1);
const when = (v: any) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) : 'Just now';
};

/** Website DriverWallet: balance, top-up (Razorpay / PhonePe), withdrawal requests, transactions. */
export default function DriverWallet() {
  const { driver } = useAuth();
  const [filter, setFilter] = useState('all');
  const [sheet, setSheet] = useState<'' | 'topup' | 'withdraw'>('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [order, setOrder] = useState<RazorpayOrder | null>(null);

  const { data, loading, error, reload, refresh, refreshing } = useApi(async () => {
    const [w, g] = await Promise.all([req.get('/drivers/wallet'), req.get('/common/payment-gateway').catch(() => null)]);
    const d = w?.data || w || {};
    return {
      wallet: d.wallet || {},
      transactions: Array.isArray(d.transactions) ? d.transactions : [],
      withdrawals: Array.isArray(d.withdrawalRequests) ? d.withdrawalRequests : [],
      settings: d.settings || {},
      gateway: g?.data?.activeGateway || g?.activeGateway || g?.data?.data?.activeGateway || null,
    };
  }, []);

  const wallet = data?.wallet || {};
  const s = data?.settings || {};
  const rules = useMemo(() => {
    const minimumBalance = num(wallet.minimumBalanceForOrders, num(s.driver_wallet_minimum_amount_to_get_an_order, 0));
    return {
      minimumBalance,
      availableForOrders: num(wallet.availableForOrders, num(wallet.balance) - minimumBalance),
      minimumTopUp: num(wallet.minimumTopUpAmount, num(s.minimum_amount_added_to_wallet, 0)),
      minimumTransfer: num(wallet.minimumTransferAmount, num(s.minimum_wallet_amount_for_transfer, 0)),
      walletEnabled: wallet.isWalletEnabled ?? enabled(s.show_wallet_feature_for_driver, true),
      transferEnabled: wallet.isTransferEnabled ?? enabled(s.enable_wallet_transfer_driver, true),
    };
  }, [wallet, s]);
  const gateway = data?.gateway;
  const mode = gateway?.walletTopUpMode || '';
  const canTopUp = gateway?.supportsWalletTopUp === true && ['razorpay_checkout', 'phonepe_redirect'].includes(mode) && !isOwnerManaged(driver);
  const quick = [Math.max(rules.minimumTopUp, 100), Math.max(rules.minimumTopUp, 100) * 2, Math.max(rules.minimumTopUp, 100) * 5].map((a) => String(Math.round(a)));

  const tx = (data?.transactions || []).filter((t: any) => filter === 'all' || t.type === filter).slice(0, 20);
  const summary = useMemo(() => {
    const list = data?.transactions || [];
    return {
      online: list.filter((t: any) => t.type === 'ride_earning').reduce((a: number, t: any) => a + Math.max(num(t.amount), 0), 0),
      commission: list.filter((t: any) => t.type === 'commission_deduction').reduce((a: number, t: any) => a + Math.abs(num(t.amount)), 0),
    };
  }, [data?.transactions]);

  const openSheet = (k: 'topup' | 'withdraw') => {
    setMsg('');
    setAmount(k === 'topup' ? quick[1] : '');
    setSheet(k);
  };

  const topUp = async () => {
    const a = Number(amount);
    if (!rules.walletEnabled) return setMsg('Wallet is disabled by admin.');
    if (!Number.isFinite(a) || a <= 0) return setMsg('Enter a valid top-up amount.');
    if (rules.minimumTopUp > 0 && a < rules.minimumTopUp) return setMsg(`Minimum top-up amount is ${rupees(rules.minimumTopUp)}.`);
    if (!gateway) return setMsg('No payment gateway is enabled by admin right now.');
    if (!canTopUp) return setMsg(`${gateway?.label || 'This gateway'} does not support driver wallet top-up yet.`);
    setBusy(true);
    setMsg('');
    try {
      if (mode === 'phonepe_redirect') {
        // Sent as a web request so PhonePe returns to the website wallet page inside the browser tab.
        const sess = unwrap(await req.post('/drivers/wallet/top-up/phonepe/order', { amount: a }, { headers: { 'X-App-Client': 'web' } }));
        if (!sess?.checkoutUrl) throw new Error('Could not start PhonePe payment. Please try again.');
        await WebBrowser.openBrowserAsync(sess.checkoutUrl);
        if (sess.merchantTransactionId) await req.get(`/drivers/wallet/top-up/phonepe/status/${sess.merchantTransactionId}`).catch(() => null);
        setSheet('');
        reload();
        return;
      }
      const o = unwrap(await req.post('/drivers/wallet/top-up/razorpay/order', { amount: a }));
      if (!o?.orderId || !o?.keyId) throw new Error('Could not start payment. Please try again.');
      setOrder({ keyId: o.keyId, orderId: o.orderId, amount: o.amount, currency: o.currency, description: 'Wallet Top-up', prefill: { name: driver?.name, contact: driver?.phone } });
    } catch (e) {
      setMsg(errorMessage(e, 'Top-up request failed.'));
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    const a = Number(amount);
    if (!rules.transferEnabled) return setMsg('Withdrawals are disabled by admin.');
    if (!Number.isFinite(a) || a <= 0) return setMsg('Enter a valid withdrawal amount.');
    if (rules.minimumTransfer > 0 && a < rules.minimumTransfer) return setMsg(`Minimum withdrawal amount is ${rupees(rules.minimumTransfer)}.`);
    if (a > num(wallet.balance)) return setMsg('Withdrawal amount cannot exceed current balance.');
    setBusy(true);
    setMsg('');
    try {
      await req.post('/drivers/wallet/withdrawals', { amount: a, payment_method: 'bank_transfer' });
      setSheet('');
      reload();
    } catch (e) {
      setMsg(errorMessage(e, 'Could not send withdrawal request.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen refreshing={refreshing} onRefresh={refresh} edges={[]} contentStyle={{ padding: space.lg, gap: space.md }}>
        <T v="h1">Wallet</T>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: 6 }}>
          <T v="tiny" bold color={colors.textFaint}>
            CURRENT BALANCE
          </T>
          <T style={{ fontSize: 34, fontFamily: 'Inter_900Black', color: num(wallet.balance) < 0 ? '#FCA5A5' : colors.white }}>{rupees(wallet.balance, { decimals: true })}</T>
          <T v="small" color="#CBD5E1">
            Available for orders: {rupees(rules.availableForOrders, { decimals: true })} · Minimum {rupees(rules.minimumBalance)}
          </T>
          {wallet.cashLimit ? (
            <T v="small" color="#CBD5E1">
              Cash limit: {rupees(wallet.cashLimit)}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
            {rules.walletEnabled ? (
              <Button title="Top up" small icon={<Plus size={16} color={colors.primary} />} textColor={colors.primary} style={{ flex: 1, backgroundColor: colors.accent, borderColor: colors.accent }} onPress={() => openSheet('topup')} />
            ) : null}
            {rules.transferEnabled ? <Button title="Withdraw" small variant="outline" textColor={colors.white} style={{ flex: 1, borderColor: colors.white }} onPress={() => openSheet('withdraw')} /> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Card style={{ flex: 1 }}>
            <T v="tiny">Online ride earnings</T>
            <T bold color={colors.success}>{rupees(summary.online)}</T>
          </Card>
          <Card style={{ flex: 1 }}>
            <T v="tiny">Cash commission</T>
            <T bold color={colors.warning}>{rupees(summary.commission)}</T>
          </Card>
        </View>

        {(data?.withdrawals || []).length ? (
          <Card style={{ gap: space.sm }}>
            <T v="h3">Withdrawal requests</T>
            {(data?.withdrawals || []).slice(0, 5).map((w: any) => (
              <View key={w._id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <T bold>{rupees(w.amount)}</T>
                  <T v="tiny">{when(w.createdAt)}</T>
                </View>
                <Badge label={String(w.status || 'pending')} tone={/approv|paid|complet/i.test(w.status) ? 'success' : /reject|declin/i.test(w.status) ? 'danger' : 'warning'} />
              </View>
            ))}
          </Card>
        ) : null}

        <T v="h3">Recent transactions</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {FILTERS.map((f) => (
            <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </View>
        {tx.length === 0 ? (
          <T v="small" center style={{ padding: space.xl }}>
            No transactions yet
          </T>
        ) : (
          tx.map((t: any) => {
            const a = num(t.amount);
            return (
              <Card key={t._id || t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: a >= 0 ? colors.successSoft : colors.dangerSoft }}>
                  {a >= 0 ? <ArrowDownLeft size={18} color={colors.success} /> : <ArrowUpRight size={18} color={colors.danger} />}
                </View>
                <View style={{ flex: 1 }}>
                  <T bold lines={1}>
                    {String(t.description || t.title || t.type || 'Wallet activity').replace(/_/g, ' ')}
                  </T>
                  <T v="tiny">{when(t.createdAt)}</T>
                </View>
                <T bold color={a >= 0 ? colors.success : colors.danger}>
                  {a >= 0 ? '+' : '-'}
                  {rupees(Math.abs(a), { decimals: true })}
                </T>
              </Card>
            );
          })
        )}
      </Screen>

      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet('')}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T v="h2" style={{ flex: 1 }}>
                {sheet === 'topup' ? 'Top up wallet' : 'Withdraw to bank'}
              </T>
              <Pressable onPress={() => setSheet('')} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </View>
            <Field label="Amount (₹)" value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" left={<Banknote size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
            {sheet === 'topup' ? (
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                {quick.map((q) => (
                  <Chip key={q} label={`₹${q}`} active={amount === q} onPress={() => setAmount(q)} />
                ))}
              </View>
            ) : (
              <T v="small">Admin reviews withdrawal requests. Minimum {rupees(rules.minimumTransfer)}.</T>
            )}
            {msg ? (
              <T v="small" color={colors.danger}>
                {msg}
              </T>
            ) : null}
            <Button title={sheet === 'topup' ? `Pay with ${gateway?.label || 'gateway'}` : 'Request withdrawal'} loading={busy} onPress={sheet === 'topup' ? topUp : withdraw} />
          </SafeAreaView>
        </View>
      </Modal>

      <RazorpayCheckout
        order={order}
        onDismiss={() => setOrder(null)}
        onFailure={(m) => {
          setOrder(null);
          setMsg(m);
        }}
        onSuccess={async (r) => {
          setOrder(null);
          setBusy(true);
          try {
            await req.post('/drivers/wallet/top-up/razorpay/verify', r);
            setSheet('');
            reload();
          } catch (e) {
            setMsg(errorMessage(e, 'Payment verification failed.'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </SafeAreaView>
  );
}

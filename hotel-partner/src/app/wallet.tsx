import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ArrowDownToLine, Landmark, Plus } from 'lucide-react-native';
import { Button, Card, ErrorView, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import AmountSheet from '@/components/AmountSheet';
import BankForm from '@/components/BankForm';
import TxnRow from '@/components/TxnRow';
import { useToast } from '@/components/toast';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { maskAccount } from '@/lib/bank';

/**
 * Website PartnerWallet: balance, stats, recent transactions, withdraw (min ₹500,
 * bank details first) and add money through PhonePe (opened in the in-app
 * browser, then verified with POST /wallet/verify-add-money).
 */
const VIEW = { viewAs: 'partner' };

export default function WalletScreen() {
  const toast = useToast();
  const [modal, setModal] = useState<'withdraw' | 'add' | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const [w, s, t] = await Promise.all([
      req.get('/wallet', { params: VIEW }),
      req.get('/wallet/stats', { params: VIEW }).catch(() => null),
      req.get('/wallet/transactions', { params: { ...VIEW, limit: 10 } }).catch(() => null),
    ]);
    return { wallet: w?.wallet || {}, stats: s?.stats || {}, txns: (t?.transactions || []) as any[] };
  });

  const wallet = data?.wallet || {};
  const balance = Number(wallet.balance || 0);
  const hasBank = !!wallet.bankDetails?.accountNumber;

  const saveBank = async (b: any) => {
    setBusy(true);
    try {
      await req.put('/wallet/bank-details', b);
      toast('Bank details saved!', 'success');
      await reload();
    } catch (e) {
      toast(errorMessage(e, 'Could not save bank details'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (amount: number) => {
    setBusy(true);
    try {
      await req.post('/wallet/withdraw', { amount });
      toast('Withdrawal request submitted successfully', 'success');
      setModal(null);
      reload();
    } catch (e) {
      toast(errorMessage(e, 'Withdrawal failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addMoney = async (amount: number) => {
    setBusy(true);
    try {
      const res = await req.post('/wallet/add-money', { amount, viewAs: 'partner' });
      if (!res?.url) throw new Error('Failed to initiate payment');
      setModal(null);
      await WebBrowser.openBrowserAsync(res.url);
      // Back from PhonePe: ask the server whether it was paid.
      try {
        await req.post('/wallet/verify-add-money', { phonepe_txn_id: res.orderId, amount, viewAs: 'partner' });
        toast('Wallet recharged successfully!', 'success');
      } catch (e) {
        toast(errorMessage(e, 'Payment not confirmed yet. Check your transactions in a moment.'), 'error');
      }
      reload();
    } catch (e) {
      toast(errorMessage(e, 'Transaction failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;
  const s = data?.stats || {};

  return (
    <>
      <Header title="Wallet" subtitle="Earnings & payouts" />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <View style={styles.balance}>
          <T v="tiny" bold color="rgba(255,255,255,0.75)">AVAILABLE BALANCE</T>
          <T style={styles.amount}>{rupees(balance, { decimals: true })}</T>
          <T v="tiny" color="rgba(255,255,255,0.75)">{hasBank ? `Payouts to ${wallet.bankDetails.bankName} ${maskAccount(wallet.bankDetails.accountNumber)}` : 'Add bank details to withdraw'}</T>
          <Row style={{ marginTop: space.lg }}>
            <Button title="Withdraw" small icon={<ArrowDownToLine size={16} color={colors.maroon} />} onPress={() => setModal('withdraw')} style={[styles.whiteBtn, { flex: 1 }]} textColor={colors.maroon} />
            <Button title="Add Money" small icon={<Plus size={16} color={colors.maroon} />} onPress={() => setModal('add')} style={[styles.yellowBtn, { flex: 1 }]} textColor={colors.maroon} />
          </Row>
        </View>

        <View style={styles.stats}>
          <Stat label="Total earnings" value={rupees(s.totalEarnings)} />
          <Stat label="This month" value={rupees(s.thisMonthEarnings)} />
          <Stat label="Withdrawn" value={rupees(s.totalWithdrawals)} />
          <Stat label="Pending clearance" value={rupees(s.pendingClearance)} />
        </View>

        <Card onPress={() => router.push('/bank-details')} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Landmark size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <T bold>Bank details</T>
            <T v="tiny">{hasBank ? `${wallet.bankDetails.accountHolderName} · ${maskAccount(wallet.bankDetails.accountNumber)}` : 'Not added yet'}</T>
          </View>
          <T v="small" bold color={colors.primary}>{hasBank ? 'Manage' : 'Add'}</T>
        </Card>

        <SectionTitle title="Recent transactions" action="View all" onAction={() => router.push('/transactions')} />
        <Card padded={false}>
          {data?.txns.length ? data.txns.map((t, i) => <TxnRow key={t._id || i} t={t} first={i === 0} />) : <T v="small" style={{ padding: space.lg }}>No transactions yet.</T>}
        </Card>
      </Screen>

      {modal === 'withdraw' && !hasBank ? (
        <AmountSheet open title="Add Bank Details" note="Add the account where we send your payouts." action="" onSubmit={() => {}} onClose={() => setModal(null)}>
          <BankForm onSave={saveBank} saving={busy} action="Save & continue" />
        </AmountSheet>
      ) : (
        <AmountSheet
          open={modal === 'withdraw'}
          title="Withdraw Funds"
          note="Funds will be transferred to your bank account within 24-48 hours after admin approval."
          action="Request withdrawal"
          loading={busy}
          hint={() => `Min. withdrawal ₹500 · Available ${rupees(balance)}`}
          error={(n) => (n < 500 ? 'Minimum withdrawal is ₹500' : n > balance ? 'Insufficient balance' : undefined)}
          onSubmit={withdraw}
          onClose={() => setModal(null)}
        />
      )}
      <AmountSheet
        open={modal === 'add'}
        title="Add Money"
        note="Pay securely with PhonePe. The amount is added to your partner wallet."
        action="Proceed to pay"
        loading={busy}
        error={(n) => (n < 10 ? 'Minimum amount is ₹10' : n > 100000 ? 'Maximum top-up is ₹1,00,000' : undefined)}
        onSubmit={addMoney}
        onClose={() => setModal(null)}
      />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.stat}>
      <T v="tiny" bold>{label.toUpperCase()}</T>
      <T v="h3" lines={1}>{value}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  balance: { backgroundColor: colors.maroon, borderRadius: radius.xl, padding: space.xl },
  amount: { fontFamily: 'Inter_900Black', fontSize: 34, color: colors.white, marginVertical: 4 },
  whiteBtn: { backgroundColor: colors.white, borderColor: colors.white },
  yellowBtn: { backgroundColor: colors.brandYellow, borderColor: colors.brandYellow },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md },
  stat: { width: '47.5%', flexGrow: 1, padding: space.md },
});

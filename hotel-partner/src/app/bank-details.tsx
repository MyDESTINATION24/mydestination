import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Landmark, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Header, InfoRow, Loading, Row, Screen, T } from '@/components/ui';
import BankForm from '@/components/BankForm';
import { useToast } from '@/components/toast';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { maskAccount } from '@/lib/bank';
import { fetchWallet } from '@/lib/partner';

/** Website PartnerBankDetails: view, edit or remove the payout account (PUT / DELETE /wallet/bank-details). */
export default function BankDetails() {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: wallet, loading, error, reload } = useApi(fetchWallet);
  const bank = wallet?.bankDetails?.accountNumber ? wallet.bankDetails : null;

  const save = async (b: any) => {
    setBusy(true);
    try {
      await req.put('/wallet/bank-details', b);
      toast('Bank details saved', 'success');
      setEditing(false);
      reload();
    } catch (e) {
      toast(errorMessage(e, 'Could not save bank details'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert('Remove bank account?', 'You will need to add it again before your next withdrawal.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await req.delete('/wallet/bank-details');
            toast('Bank details removed', 'success');
            reload();
          } catch (e) {
            toast(errorMessage(e, 'Could not remove bank details'), 'error');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  if (loading && !wallet) return <Loading />;
  if (error && !wallet) return <ErrorView message={error} onRetry={reload} />;

  return (
    <>
      <Header title="Bank Details" subtitle="Where your payouts go" />
      <Screen>
        {bank && !editing ? (
          <>
            <Card>
              <Row style={{ marginBottom: space.md }}>
                <Landmark size={22} color={colors.primary} />
                <T v="h3" style={{ flex: 1 }}>{bank.bankName}</T>
                <Badge label={bank.verified ? 'verified' : 'unverified'} tone={bank.verified ? 'success' : 'warning'} />
              </Row>
              <InfoRow label="Account holder" value={bank.accountHolderName} />
              <InfoRow label="Account number" value={maskAccount(bank.accountNumber)} />
              <InfoRow label="IFSC" value={bank.ifscCode} />
            </Card>
            <Button title="Edit details" variant="outline" onPress={() => setEditing(true)} style={{ marginTop: space.lg }} />
            <Button title="Remove account" variant="ghost" textColor={colors.danger} icon={<Trash2 size={16} color={colors.danger} />} loading={busy} onPress={remove} style={{ marginTop: space.sm }} />
          </>
        ) : (
          <>
            <Row style={{ marginBottom: space.lg }}>
              <ShieldCheck size={18} color={colors.success} />
              <T v="small" style={{ flex: 1 }}>Your details are used only to send your earnings.</T>
            </Row>
            <BankForm initial={bank || undefined} onSave={save} saving={busy} />
            {editing ? <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} style={{ marginTop: space.sm }} /> : null}
          </>
        )}
        <View style={{ height: space.xl }} />
      </Screen>
    </>
  );
}

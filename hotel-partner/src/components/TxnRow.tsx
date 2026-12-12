import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { Badge, Row, statusTone, T } from './ui';
import { colors, dateTime, rupees, space } from '@/theme';

const CATEGORY: Record<string, string> = {
  booking_payment: 'Booking earning',
  withdrawal: 'Withdrawal',
  topup: 'Wallet top-up',
  add_money: 'Wallet top-up',
  commission: 'Commission',
  refund: 'Refund',
  adjustment: 'Adjustment',
};

/** One wallet transaction (website PartnerWallet / PartnerTransactions row). */
export default function TxnRow({ t, first }: { t: any; first?: boolean }) {
  const credit = t.type === 'credit';
  const label = t.description || CATEGORY[t.category] || String(t.category || 'Transaction').replace(/_/g, ' ');
  return (
    <Row style={[styles.row, !first && styles.border]} gap={space.md}>
      <View style={[styles.icon, { backgroundColor: credit ? colors.successSoft : colors.dangerSoft }]}>
        {credit ? <ArrowDownLeft size={18} color={colors.success} /> : <ArrowUpRight size={18} color={colors.danger} />}
      </View>
      <View style={{ flex: 1 }}>
        <T bold lines={2}>{label}</T>
        <T v="tiny">{dateTime(t.createdAt)}</T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <T bold color={credit ? colors.success : colors.danger}>
          {credit ? '+' : '-'}
          {rupees(t.amount, { decimals: true })}
        </T>
        {t.status && t.status !== 'completed' ? <Badge label={t.status} tone={statusTone(t.status)} /> : null}
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { padding: space.lg },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

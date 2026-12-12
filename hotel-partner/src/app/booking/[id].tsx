import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CalendarDays, CreditCard, LogIn, LogOut, Mail, Phone, User, UserX, Wallet } from 'lucide-react-native';
import { Badge, Button, Card, Divider, ErrorView, Header, InfoRow, Loading, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, radius, rupees, shortDate, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { bookingStatus, formatBookingId, propertyName, toCollect } from '@/lib/partner';

/** Website PartnerBookingDetail: guest, stay, payout breakdown and the desk actions. */
export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { data: b, loading, error, reload, refresh, refreshing } = useApi(() => req.get(`/bookings/${id}/partner-detail`), [id]);

  const confirm = (title: string, message: string) =>
    new Promise<boolean>((resolve) =>
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Confirm', onPress: () => resolve(true) },
      ]),
    );

  const act = async (key: string, title: string, message: string, url: string, done: string) => {
    if (!(await confirm(title, message))) return;
    setBusy(key);
    try {
      await req.put(url);
      toast(done, 'success');
      reload();
    } catch (e) {
      const msg = errorMessage(e, 'Action failed');
      if (key === 'checkout' && (await confirm('Check-out blocked', `${msg}\n\nDo you want to FORCE check-out anyway?`))) {
        try {
          await req.put(`/bookings/${id}/check-out?force=true`);
          toast('Checked out (forced)', 'success');
          reload();
        } catch (e2) {
          toast(errorMessage(e2, 'Force check-out failed'), 'error');
        }
      } else {
        toast(msg, 'error');
      }
    } finally {
      setBusy(null);
    }
  };

  if (loading && !b) return <Loading />;
  if (error || !b) return <ErrorView message={error || 'Booking not found'} onRetry={reload} />;

  const user = b.userId || {};
  const room = b.roomTypeId || {};
  const st = bookingStatus(b);
  const status = b.bookingStatus;
  const collect = toCollect(b);
  const unpaid = b.paymentStatus !== 'paid';
  const canMarkPaid = unpaid && ['confirmed', 'checked_in'].includes(status);
  const canNoShow = status === 'confirmed';
  const canCheckIn = status === 'confirmed';
  const canCheckOut = status === 'checked_in';
  const units = Math.round(Number(b.baseAmount) / (Number(b.pricePerNight) * Number(b.totalNights))) || 1;
  const unitName = b.bookingUnit === 'entire' ? 'Unit' : b.bookingUnit === 'bed' ? 'Bed' : 'Room';
  const paidOnline = Number(b.amountPaid) > 0 ? Number(b.amountPaid) : b.paymentStatus === 'paid' ? Number(b.totalAmount) : 0;

  return (
    <>
      <Header title={formatBookingId(b)} subtitle={propertyName(b)} right={<Badge label={st.label} tone={st.tone} />} />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <Card>
          <Row gap={space.sm} style={{ marginBottom: space.md }}>
            <User size={16} color={colors.textMuted} />
            <T bold>Guest Details</T>
          </Row>
          <Row gap={space.md}>
            <View style={styles.avatar}>
              <T bold color={colors.primary}>{String(user.name || 'G')[0].toUpperCase()}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T bold>{user.name || b.guestName || 'Guest'}</T>
              <T v="tiny">
                {Number(b.guests?.adults || 1)} adult{Number(b.guests?.adults || 1) !== 1 ? 's' : ''}
                {Number(b.guests?.children) > 0 ? `, ${b.guests.children} child${b.guests.children !== 1 ? 'ren' : ''}` : ''}
              </T>
            </View>
          </Row>
          <Row gap={space.sm} style={{ marginTop: space.md }}>
            <Pressable style={styles.contact} onPress={() => user.phone && Linking.openURL(`tel:${user.phone}`)}>
              <Phone size={14} color={colors.primary} />
              <T v="small" bold color={colors.text} lines={1}>{user.phone || 'N/A'}</T>
            </Pressable>
            <Pressable style={styles.contact} onPress={() => user.email && Linking.openURL(`mailto:${user.email}`)}>
              <Mail size={14} color={colors.primary} />
              <T v="small" bold color={colors.text} lines={1} style={{ flex: 1 }}>{user.email || 'N/A'}</T>
            </Pressable>
          </Row>
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Row gap={space.sm} style={{ marginBottom: space.sm }}>
            <CalendarDays size={16} color={colors.textMuted} />
            <T bold>Stay Details</T>
          </Row>
          <InfoRow label="Check-in" value={shortDate(b.checkInDate)} />
          <InfoRow label="Check-out" value={shortDate(b.checkOutDate)} />
          <InfoRow label="Room type" value={room.name || 'Standard Room'} />
          <InfoRow label="Units" value={`${units} ${unitName}${units > 1 ? 's' : ''} · ${b.totalNights || 1} night${Number(b.totalNights) > 1 ? 's' : ''}`} />
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Row gap={space.sm} style={{ marginBottom: space.sm }}>
            <CreditCard size={16} color={colors.info} />
            <T bold>Payment & Payout Breakdown</T>
          </Row>
          <InfoRow label="Gross room price" value={rupees(Number(b.baseAmount || 0) + Number(b.extraCharges || 0))} />
          {Number(b.discount) > 0 ? <InfoRow label={`Coupon discount${b.couponCode ? ` (${b.couponCode})` : ''}`} value={<T bold color={colors.danger}>- {rupees(b.discount)}</T>} /> : null}
          {Number(b.prepaidDiscount) > 0 ? <InfoRow label="Prepaid offer" value={<T bold color={colors.danger}>- {rupees(b.prepaidDiscount)}</T>} /> : null}
          <InfoRow label="GST / taxes" value={`+ ${rupees(b.taxes)}`} />
          <Divider style={{ marginVertical: space.sm }} />
          <InfoRow label="Total guest price" value={rupees(b.totalAmount)} bold />
          <InfoRow label="Platform commission" value={`- ${rupees(b.adminCommission)}`} />
          <InfoRow label="Your net earnings (payout)" value={rupees(b.partnerPayout)} bold />
          <View style={[styles.collect, { backgroundColor: collect > 0 ? colors.dangerSoft : colors.successSoft }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="tiny" bold>{Number(b.remainingAmount) === 0 && b.paymentStatus === 'paid' ? 'TOTAL PAID ONLINE' : 'ALREADY PAID ONLINE'}</T>
              <T v="small" bold color={colors.text}>{rupees(paidOnline)}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <T bold color={collect > 0 ? colors.danger : colors.success}>{collect > 0 ? 'COLLECT AT HOTEL' : 'BALANCED / PAID'}</T>
              <T v="h2" color={collect > 0 ? colors.danger : colors.success}>{rupees(collect)}</T>
            </Row>
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
            <T v="small">Payment</T>
            <Badge
              label={b.paymentStatus === 'partial' ? 'Partial paid' : b.paymentStatus === 'paid' ? 'Fully paid' : 'Pay at hotel'}
              tone={b.paymentStatus === 'paid' ? 'success' : b.paymentStatus === 'partial' ? 'info' : 'warning'}
            />
          </Row>
        </Card>

        {canCheckIn || canCheckOut || canMarkPaid || canNoShow ? (
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            {canCheckIn ? (
              <Button title="Check-in guest" icon={<LogIn size={16} color={colors.white} />} loading={busy === 'checkin'} onPress={() => act('checkin', 'Check in guest?', 'Confirm the guest has arrived.', `/bookings/${id}/check-in`, 'Checked in successfully')} />
            ) : null}
            {canCheckOut ? (
              <Button title="Check-out guest" icon={<LogOut size={16} color={colors.white} />} loading={busy === 'checkout'} onPress={() => act('checkout', 'Check out guest?', 'Confirm the guest is leaving.', `/bookings/${id}/check-out`, 'Checked out successfully')} />
            ) : null}
            {canMarkPaid ? (
              <Button title="Mark as paid" variant="outline" icon={<Wallet size={16} color={colors.primary} />} loading={busy === 'paid'} onPress={() => act('paid', 'Mark as paid?', 'Confirm: guest has paid the full amount at the hotel.', `/bookings/${id}/mark-paid`, 'Marked as paid')} />
            ) : null}
            {canNoShow ? (
              <Button title="Mark no-show" variant="ghost" icon={<UserX size={16} color={colors.danger} />} textColor={colors.danger} loading={busy === 'noshow'} onPress={() => act('noshow', 'Mark as no-show?', 'Guest did NOT arrive. This cancels the booking and releases inventory.', `/bookings/${id}/no-show`, 'Marked as no-show')} />
            ) : null}
          </View>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  contact: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md },
  collect: { borderRadius: radius.md, padding: space.md, marginTop: space.md },
});

import React, { useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Archive, Calendar, Check, CheckCircle, IndianRupee, Mail, MapPin, MessageCircle, Phone, Users } from 'lucide-react-native';
import { Button, Card, ErrorView, Header, Loading, Row, Screen, T } from '@/components/ui';
import LeadStatus from '@/components/LeadStatus';
import { useToast } from '@/components/toast';
import { colors, radius, shortDate, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { fetchLead, FLOW, leadAmount } from '@/lib/leads';
import { useApi } from '@/lib/useApi';

const DONE: Record<string, string> = {
  Contacted: 'Marked as Contacted!',
  Accepted: 'Deal accepted. The couple can now pay to book.',
  Booked: 'Marked as Booked!',
  Completed: 'Event marked as completed!',
  Lost: 'Request rejected',
};

/** Website LeadsInbox detail card plus the LeadDetails booking flow. */
export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const { data: lead, setData, loading, error, refreshing, refresh, reload } = useApi(() => fetchLead(id), [id]);

  if (loading && !lead) return <><Header title="Lead" /><Loading /></>;
  if (!lead) return <><Header title="Lead" /><ErrorView message={error || 'Lead not found'} onRetry={reload} /></>;

  const setStatus = async (status: string) => {
    setBusy(status);
    try {
      await req.patch(`/wedding/vendor/leads/${id}/status`, { status });
      setData((l) => (l ? { ...l, status } : l));
      toast(DONE[status] || 'Status updated', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to update status'), 'error');
    } finally {
      setBusy('');
    }
  };

  const received = async () => {
    setBusy('payment');
    try {
      await req.patch(`/wedding/vendor/leads/${id}/payment-status`);
      setData((l) => (l ? { ...l, vendorPaymentStatus: 'Received' } : l));
      toast('Payment marked as received!', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to update payment status'), 'error');
    } finally {
      setBusy('');
    }
  };

  /** The couple is notified about every change, so confirm the ones that are hard to take back. */
  const confirm = (title: string, message: string, label: string, run: () => void, destructive = false) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: label, style: destructive ? 'destructive' : 'default', onPress: run },
    ]);
  const open = (url: string) => Linking.openURL(url).catch(() => toast('No app on this phone can open that.', 'error'));

  const phone = String(lead.phone || '').replace(/\D/g, '').slice(-10);
  const s = lead.status;
  const step = FLOW.indexOf(s);
  const amount = leadAmount(lead);
  const paid = lead.vendorPaymentStatus === 'Received';
  const reject = () => confirm('Reject this lead?', 'The couple will be told that the enquiry is closed.', 'Reject', () => setStatus('Lost'), true);
  const book = () => confirm('Mark as booked?', 'The couple will be told that the booking is confirmed.', 'Mark booked', () => setStatus('Booked'));

  return (
    <>
      <Header title={lead.name} subtitle={`Received ${shortDate(lead.createdAt)}`} right={<LeadStatus status={s} />} />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <Card>
          <T v="label" style={{ marginBottom: space.md }}>Booking progress</T>
          <View style={{ flexDirection: 'row' }}>
            {FLOW.map((name, i) => {
              const on = step >= i;
              return (
                <View key={name} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  {i > 0 ? <View style={[styles.line, on && { backgroundColor: colors.primary }]} /> : null}
                  <View style={[styles.dot, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                    {on ? <Check size={14} color={colors.white} /> : <T v="tiny" bold>{i + 1}</T>}
                  </View>
                  <T style={{ fontSize: 9.5 }} bold color={i === step ? colors.primary : colors.textMuted}>{name}</T>
                </View>
              );
            })}
          </View>
        </Card>

        <Card style={styles.gap}>
          <Info Icon={Calendar} label="Event date" value={lead.weddingDate ? shortDate(lead.weddingDate) : 'TBD'} />
          <Info Icon={MapPin} label="Destination" value={lead.destination || 'General'} />
          <Info Icon={IndianRupee} label={amount?.label || 'Budget'} value={amount?.value || 'Not specified'} />
          <Info Icon={Users} label="Guests" value={lead.guestCount ? String(lead.guestCount) : 'Not specified'} last />
        </Card>

        {lead.message ? (
          <Card style={styles.gap}>
            <T v="label" style={{ marginBottom: space.sm }}>Message</T>
            <T style={{ lineHeight: 22 }}>“{lead.message}”</T>
          </Card>
        ) : null}

        <Card style={styles.gap}>
          <T v="label" style={{ marginBottom: space.sm }}>Contact</T>
          {lead.phone ? (
            <Pressable onPress={() => open(`tel:${lead.phone}`)} accessibilityRole="link">
              <Info Icon={Phone} label="Mobile number" value={lead.phone} last={!lead.email} />
            </Pressable>
          ) : null}
          {lead.email ? (
            <Pressable onPress={() => open(`mailto:${lead.email}`)} accessibilityRole="link">
              <Info Icon={Mail} label="Email address" value={lead.email} last />
            </Pressable>
          ) : null}
          {phone.length === 10 ? (
            <Button
              title="Contact on WhatsApp"
              icon={<MessageCircle size={17} color={colors.white} />}
              onPress={() => open(`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${lead.name}, thank you for your wedding enquiry on My Destination.`)}`)}
              style={{ backgroundColor: '#16A34A', borderColor: '#16A34A', marginTop: space.md }}
            />
          ) : null}
        </Card>

        <Card style={styles.gap}>
          <T v="label" style={{ marginBottom: space.md }}>Update status</T>
          <View style={{ gap: space.md }}>
            {s === 'New' ? <Button title="Mark as Contacted" onPress={() => setStatus('Contacted')} loading={busy === 'Contacted'} disabled={!!busy} /> : null}
            {s === 'Contacted' ? (
              <Button title="Accept Deal" onPress={() => confirm('Accept this deal?', 'The couple will be asked to pay and complete the booking.', 'Accept', () => setStatus('Accepted'))} loading={busy === 'Accepted'} disabled={!!busy} />
            ) : null}
            {s === 'New' || s === 'Contacted' ? (
              <Row gap={space.md}>
                <Button title="Reject" variant="outline" onPress={reject} loading={busy === 'Lost'} disabled={!!busy} textColor={colors.danger} style={{ flex: 1, borderColor: colors.danger }} />
                <Button title="Booked" variant="secondary" onPress={book} loading={busy === 'Booked'} disabled={!!busy} style={{ flex: 1 }} />
              </Row>
            ) : null}
            {s === 'Accepted' ? <Note text="Deal accepted. Waiting for the couple to pay." tone="warning" /> : null}
            {s === 'Booked' ? (
              <>
                {paid ? (
                  <Note text="Payment received" tone="success" />
                ) : (
                  <Button title="Mark Payment Received" onPress={() => confirm('Payment received?', "Mark the couple's payment as received. This can't be undone.", 'Mark received', received)} loading={busy === 'payment'} disabled={!!busy} />
                )}
                <Button title="Mark Event Completed" variant="secondary" onPress={() => confirm('Event completed?', 'The couple will be asked to leave a review.', 'Mark completed', () => setStatus('Completed'))} loading={busy === 'Completed'} disabled={!!busy} />
              </>
            ) : null}
            {s === 'Completed' ? <Note text="Event successfully completed" tone="success" /> : null}
            {s === 'Lost' ? <Note text="This lead is marked as lost" tone="danger" /> : null}
            {s === 'Accepted' || s === 'Booked' ? (
              <Button title="Archive lead" variant="ghost" small icon={<Archive size={15} color={colors.danger} />} textColor={colors.danger} disabled={!!busy} loading={busy === 'Lost'} onPress={() => confirm('Archive this lead?', 'It is marked as lost, and the couple will be told that the enquiry is closed.', 'Archive', () => setStatus('Lost'), true)} />
            ) : null}
          </View>
        </Card>
        {Platform.OS === 'web' ? null : <T v="tiny" center style={{ marginTop: space.md }}>The couple gets a notification when the status changes.</T>}
      </Screen>
    </>
  );
}

function Info({ Icon, label, value, last }: { Icon: any; label: string; value: string; last?: boolean }) {
  return (
    <Row gap={space.md} style={[styles.info, last && { borderBottomWidth: 0 }]}>
      <View style={styles.infoIcon}><Icon size={16} color={colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <T v="label">{label}</T>
        <T bold>{value}</T>
      </View>
    </Row>
  );
}

function Note({ text, tone }: { text: string; tone: 'success' | 'warning' | 'danger' }) {
  const [bg, fg] = { success: [colors.successSoft, colors.success], warning: [colors.warningSoft, colors.warning], danger: [colors.dangerSoft, colors.danger] }[tone];
  return (
    <Row style={{ backgroundColor: bg, borderRadius: radius.md, padding: space.md }}>
      <CheckCircle size={16} color={fg} />
      <T v="small" bold color={fg} style={{ flex: 1 }}>{text}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: space.md },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 13, left: '-50%', right: '50%', marginHorizontal: 14, height: 2, backgroundColor: colors.border },
  info: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  infoIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

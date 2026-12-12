import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Calendar, CheckSquare, Mail, MapPin, MessageSquare, Phone, Sparkles, Square } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Field, Header, InfoRow, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { SignInPrompt, W, WButton } from '@/components/wedding/kit';
import { Sheet } from '@/components/wedding/forms';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { prettyDate } from '@/lib/hotelPricing';
import { payWithPhonePe, showPaymentOutcome } from '@/lib/payments';
import { platformFeeFor, wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

const STATUS_NOTE: Record<string, { text: string; bg: string; fg: string }> = {
  New: { text: '⏳ Your enquiry has been received — waiting for the vendor to contact you...', bg: '#FFFBEB', fg: '#D97706' },
  Contacted: { text: '📞 Vendor has contacted you — waiting for deal confirmation...', bg: '#EFF6FF', fg: '#2563EB' },
  Accepted: { text: '🤝 Vendor has accepted your deal! Pay the platform fee to confirm your booking.', bg: '#ECFDF5', fg: '#059669' },
  Booked: { text: '✅ Booking confirmed! Your wedding is all planned.', bg: '#F5F3FF', fg: '#7C3AED' },
  Completed: { text: '🎉 Event successfully completed!', bg: '#F0FDFA', fg: '#0D9488' },
  Lost: { text: '❌ This enquiry was not taken forward.', bg: '#FFF1F2', fg: '#E11D48' },
};
const tone = (s?: string) => (s === 'Booked' || s === 'Completed' || s === 'Accepted' ? 'success' : s === 'Contacted' ? 'info' : s === 'Lost' ? 'danger' : 'warning');

export default function MyEnquiries() {
  const { token } = useAuth();
  const enquiries = useApi(() => wedding.myEnquiries(), [token], { enabled: !!token });
  const settings = useApi(() => wedding.financialSettings().then((d: any) => d?.data || d).catch(() => null), [token], { enabled: !!token });
  const [paying, setPaying] = useState<any>(null);

  useFocusEffect(
    useCallback(() => {
      if (token) enquiries.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="My enquiries" subtitle="Your conversations with planners and vendors" />
      {!token ? (
        <SignInPrompt what="your enquiries" />
      ) : enquiries.loading ? (
        <Loading label="Fetching your enquiries..." />
      ) : enquiries.error ? (
        <ErrorView message={enquiries.error} onRetry={enquiries.reload} />
      ) : (
        <FlatList
          data={enquiries.data || []}
          keyExtractor={(e) => String(e._id)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={enquiries.refreshing}
          onRefresh={enquiries.refresh}
          renderItem={({ item: e }) => {
            const note = STATUS_NOTE[e.status || 'New'];
            const canPay = e.status === 'Accepted' && e.paymentStatus !== 'Paid';
            return (
              <Card>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, paddingRight: space.sm }}>
                    <Row gap={4}>
                      <MapPin size={12} color={W.primary} />
                      <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                        {e.destination || 'Multiple'} destination
                      </T>
                    </Row>
                    <T v="h3">Enquiry for {prettyDate(e.weddingDate) || e.weddingDate || 'TBD'}</T>
                    {e.targetId?.name ? <T v="small">{e.targetId.name}</T> : null}
                    <T v="tiny">Submitted on {prettyDate(e.createdAt)}</T>
                  </View>
                  <Badge label={e.status || 'New'} tone={tone(e.status)} />
                </Row>
                <View style={{ gap: 6, marginTop: space.md }}>
                  <Row gap={8}>
                    <Calendar size={14} color={colors.textFaint} />
                    <T v="small">Date: {prettyDate(e.weddingDate) || e.weddingDate || 'Not specified'}</T>
                  </Row>
                  {e.email ? (
                    <Row gap={8}>
                      <Mail size={14} color={colors.textFaint} />
                      <T v="small">{e.email}</T>
                    </Row>
                  ) : null}
                  {e.phone ? (
                    <Row gap={8}>
                      <Phone size={14} color={colors.textFaint} />
                      <T v="small">{e.phone}</T>
                    </Row>
                  ) : null}
                </View>
                {Array.isArray(e.services) && e.services.length ? (
                  <Row gap={6} style={{ flexWrap: 'wrap', marginTop: space.sm }}>
                    {e.services.map((s: string) => (
                      <View key={s} style={styles.svc}>
                        <T v="tiny" bold color={W.primary}>
                          {s}
                        </T>
                      </View>
                    ))}
                  </Row>
                ) : null}
                <View style={styles.msg}>
                  <Row gap={6} style={{ marginBottom: 4 }}>
                    <MessageSquare size={13} color={W.primary} />
                    <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase' }}>
                      Message
                    </T>
                  </Row>
                  <T v="small" style={{ fontStyle: 'italic' }}>
                    “{e.message || 'No additional notes provided.'}”
                  </T>
                </View>
                {note ? (
                  <View style={[styles.note, { backgroundColor: note.bg }]}>
                    <T v="small" bold color={note.fg}>
                      {note.text}
                    </T>
                  </View>
                ) : null}
                {canPay ? <WButton title="Confirm & pay platform fee" style={{ marginTop: space.md }} onPress={() => setPaying(e)} /> : null}
              </Card>
            );
          }}
          ListEmptyComponent={
            <Empty
              title="No enquiries sent yet"
              message="Start planning your dream wedding today!"
              icon={<Sparkles size={28} color={W.primary} />}
              action="Send your first enquiry"
              onAction={() => router.push('/wedding/enquiry')}
            />
          }
        />
      )}
      <PaySheet enquiry={paying} settings={settings.data} onClose={() => setPaying(null)} onDone={enquiries.refresh} />
    </View>
  );
}

function PaySheet({ enquiry, settings, onClose, onDone }: { enquiry: any; settings: any; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [agreed, setAgreed] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const percent = settings?.platformFeeType === 'percentage';
  const fee = platformFeeFor(settings, Number(amount), enquiry?.platformFee || 499);

  const close = () => {
    if (busy) return;
    setAgreed(false);
    setAmount('');
    onClose();
  };

  const pay = async () => {
    if (!agreed || !enquiry) return;
    if (percent && !(Number(amount) > 0)) return toast('Please enter a valid total booking amount.', 'error');
    setBusy(true);
    try {
      if (percent) await wedding.confirmBooking(enquiry._id, Number(amount));
      const res = await wedding.payBooking(enquiry._id);
      if (!res?.url) throw new Error(res?.message || 'Invalid payment URL received.');
      const outcome = await payWithPhonePe(res.url, { kind: 'wedding_booking', orderId: res.orderId, bookingId: enquiry._id, amount: fee, successRoute: `/wedding/bookings/${enquiry._id}` });
      setBusy(false);
      setAgreed(false);
      setAmount('');
      onClose();
      onDone();
      showPaymentOutcome(outcome);
    } catch (e) {
      toast(errorMessage(e, 'Failed to initiate payment.'), 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet visible={!!enquiry} onClose={close} title="Complete booking">
      <View style={styles.summary}>
        <T v="tiny" bold style={{ textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
          Booking summary
        </T>
        <InfoRow label="Vendor / venue" value={enquiry?.targetId?.name || 'Selected vendor'} bold />
        <InfoRow label="Event date" value={prettyDate(enquiry?.weddingDate) || 'TBD'} bold />
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.sm }} />
        {percent ? (
          <Field label="Total booking deal amount (₹)" placeholder="Enter final agreed amount" keyboardType="number-pad" value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, ''))} />
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T bold>Platform fee {percent ? `(${settings.platformFee}%)` : ''}</T>
          <T v="h3" color={W.primary}>
            {rupees(fee)}
          </T>
        </Row>
      </View>
      <Pressable onPress={() => !busy && setAgreed(!agreed)} style={{ flexDirection: 'row', gap: 10, marginVertical: space.lg }}>
        {agreed ? <CheckSquare size={22} color={W.primary} /> : <Square size={22} color={colors.textFaint} />}
        <T v="small" style={{ flex: 1 }}>
          I agree to the{' '}
          <T v="small" bold color={W.primary} style={{ textDecorationLine: 'underline' }} >
            Terms & Conditions
          </T>
          . I understand that this platform fee is non-refundable and will finalise my booking with the vendor.
        </T>
      </Pressable>
      <Row gap={space.md}>
        <Button title="Cancel" variant="outline" style={{ flex: 1, borderColor: colors.border }} onPress={close} disabled={busy} />
        <WButton title="Proceed to pay" style={{ flex: 1 }} onPress={pay} loading={busy} disabled={!agreed} />
      </Row>
      <Pressable onPress={() => router.push('/legal/terms')} style={{ marginTop: space.md, alignSelf: 'center' }}>
        <T v="tiny" color={W.primary}>
          Read terms
        </T>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  svc: { backgroundColor: W.soft, borderWidth: 1, borderColor: W.blush, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  msg: { backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  note: { borderRadius: radius.md, padding: space.md, marginTop: space.md },
  summary: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: space.lg },
});

import React, { useState } from 'react';
import { Alert, Linking, Modal, Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BedDouble, CalendarDays, CheckCircle2, Clock, CreditCard, MapPin, Navigation, Phone, Share2, Users, X, XCircle } from 'lucide-react-native';
import { bookingStatusOf } from '@/components/HotelBookingCard';
import { Badge, Button, Card, Chip, Divider, ErrorView, Field, Header, Img, InfoRow, Loading, Row, Screen, SectionTitle, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { hotelApi, titleCase } from '@/lib/hotelApi';
import { prettyDate } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const REASONS = ['Change of plans', 'Found a better price', 'Booked by mistake', 'Travel dates changed', 'Other'];

/** Hours until check-in (check-in time from the property, default 12:00 PM). */
const hoursToCheckIn = (checkInDate: string, checkInTime = '12:00 PM') => {
  const t = checkInTime.trim().toUpperCase();
  const m = t.match(/(\d+):(\d+)/);
  let h = 12;
  let min = 0;
  if (m) {
    h = parseInt(m[1], 10);
    min = parseInt(m[2], 10);
    if (t.includes('PM') && h !== 12) h += 12;
    else if (t.includes('AM') && h === 12) h = 0;
  }
  const d = new Date(checkInDate);
  d.setHours(h, min, 0, 0);
  return (d.getTime() - Date.now()) / 3600000;
};

export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const q = useApi(() => hotelApi.booking(String(id)), [id]);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState('');
  const [cancelling, setCancelling] = useState(false);

  if (q.loading) return <Loading />;
  if (q.error || !q.data)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Booking" />
        <ErrorView message={q.error || 'Booking not found'} onRetry={q.reload} />
      </View>
    );

  const b = q.data;
  const p = b.propertyId && typeof b.propertyId === 'object' ? b.propertyId : b.property || {};
  const roomType = b.roomTypeId && typeof b.roomTypeId === 'object' ? b.roomTypeId : b.roomType || {};
  const status = bookingStatusOf(b);
  const cancelled = ['cancelled', 'no_show', 'rejected'].includes(status);
  const active = ['confirmed', 'pending'].includes(status);
  const hours = hoursToCheckIn(b.checkInDate, p.checkInTime);
  const canCancel = active && hours >= 24;
  const nights = b.totalNights || Math.max(1, Math.round((+new Date(b.checkOutDate) - +new Date(b.checkInDate)) / 86400000));
  const payLabel = b.paymentStatus === 'paid' ? 'Paid completely' : b.paymentStatus === 'partial' ? 'Partially paid (prepaid)' : b.paymentStatus === 'refunded' ? 'Refunded' : 'Pay at hotel';

  const doCancel = async () => {
    setCancelling(true);
    try {
      const res = await hotelApi.cancelBooking(b._id, reason === 'Other' ? other.trim() || 'Other' : reason);
      let msg = 'Booking cancelled';
      if (res?.refundProcessed && res?.refundAmount > 0) msg += `. Refund of ${rupees(res.refundAmount)} will be processed.`;
      else if (res?.refundAmount > 0) msg += `. ${rupees(res.refundAmount)} credited to your wallet.`;
      toast(msg, 'success');
      setCancelOpen(false);
      q.reload();
    } catch (e) {
      toast(errorMessage(e, 'Failed to cancel booking'), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const coords = p.location?.coordinates;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Booking details"
        subtitle={`#${b.bookingId || String(b._id).slice(-8).toUpperCase()}`}
        right={
          <Pressable
            hitSlop={10}
            onPress={() =>
              Share.share({
                message: `My stay at ${p.propertyName || 'My Destination'}: ${prettyDate(b.checkInDate)} – ${prettyDate(b.checkOutDate)}. Booking #${b.bookingId || b._id}`,
              })
            }
          >
            <Share2 size={20} color={colors.text} />
          </Pressable>
        }
      />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <Card style={{ alignItems: 'center', gap: 6, backgroundColor: cancelled ? colors.dangerSoft : colors.primarySoft }}>
          {cancelled ? <XCircle size={40} color={colors.danger} /> : <CheckCircle2 size={40} color={colors.success} />}
          <T v="h2" center>
            {cancelled ? 'Booking cancelled' : status === 'completed' || status === 'checked_out' ? 'Stay completed' : 'Booking confirmed'}
          </T>
          <Badge label={status.replace(/_/g, ' ')} tone={statusTone(status)} />
          {b.cancellationReason ? <T v="small" center>Reason: {b.cancellationReason}</T> : null}
        </Card>

        <Card padded={false} style={{ marginTop: space.lg, overflow: 'hidden' }} onPress={() => p._id && router.push(`/hotels/${p._id}`)}>
          <Img uri={p.coverImage || p.propertyImages?.[0]} style={{ height: 150 }} />
          <View style={{ padding: space.md, gap: 4 }}>
            <T v="tiny" bold color={colors.primary}>
              {titleCase(p.propertyType)}
            </T>
            <T v="h3">{p.propertyName || 'Your stay'}</T>
            <Row gap={4}>
              <MapPin size={13} color={colors.textMuted} />
              <T v="small" style={{ flex: 1 }}>
                {[p.address?.fullAddress, p.address?.city, p.address?.state].filter(Boolean).join(', ')}
              </T>
            </Row>
          </View>
        </Card>

        <Row style={{ marginTop: space.md }}>
          {p.contactNumber ? (
            <Button title="Call" variant="secondary" small icon={<Phone size={15} color={colors.primary} />} style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${p.contactNumber}`)} />
          ) : null}
          {coords?.length === 2 ? (
            <Button
              title="Directions"
              variant="secondary"
              small
              icon={<Navigation size={15} color={colors.primary} />}
              style={{ flex: 1 }}
              onPress={() => {
                const [a, c] = coords;
                const lat = Math.abs(a) <= 90 ? a : c;
                const lng = lat === a ? c : a;
                Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
              }}
            />
          ) : null}
        </Row>

        <SectionTitle title="Stay" />
        <Card>
          <Row gap={10}>
            <CalendarDays size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <InfoRow label="Check-in" value={`${prettyDate(b.checkInDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`} />
              <InfoRow label="Check-out" value={`${prettyDate(b.checkOutDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`} />
              <InfoRow label="Nights" value={String(nights)} />
            </View>
          </Row>
          <Divider />
          <Row gap={10}>
            <Clock size={18} color={colors.primary} />
            <T v="small">
              Check-in from {p.checkInTime || '12:00 PM'} · Check-out by {p.checkOutTime || '11:00 AM'}
            </T>
          </Row>
          <Divider />
          <Row gap={10}>
            <BedDouble size={18} color={colors.primary} />
            <T>
              {roomType.name || b.roomTypeName || 'Room'} · {b.guests?.rooms || 1} {b.bookingUnit === 'bed' ? 'bed' : 'unit'}
              {(b.guests?.rooms || 1) > 1 ? 's' : ''}
            </T>
          </Row>
          <Divider />
          <Row gap={10}>
            <Users size={18} color={colors.primary} />
            <T>
              {b.guests?.adults || 1} adult{(b.guests?.adults || 1) > 1 ? 's' : ''}
              {b.guests?.children ? ` · ${b.guests.children} child${b.guests.children > 1 ? 'ren' : ''}` : ''}
            </T>
          </Row>
        </Card>

        <SectionTitle title="Payment" />
        <Card>
          {b.baseAmount ? <InfoRow label="Room charges" value={rupees(b.baseAmount)} /> : null}
          {b.extraCharges ? <InfoRow label="Extra guests" value={rupees(b.extraCharges)} /> : null}
          {b.discount ? <InfoRow label={`Discount${b.couponCode ? ` (${b.couponCode})` : ''}`} value={<T bold color={colors.success}>- {rupees(b.discount)}</T>} /> : null}
          {b.taxes ? <InfoRow label="Taxes & fees" value={rupees(b.taxes)} /> : null}
          {b.walletDeduction ? <InfoRow label="Paid from wallet" value={rupees(b.walletDeduction)} /> : null}
          <Divider />
          <InfoRow label="Total" value={<T v="h3">{rupees(b.totalAmount)}</T>} />
          {b.paymentMethod === 'prepaid' && b.remainingAmount > 0 ? (
            <>
              <InfoRow label="Paid now" value={rupees(b.amountPaid)} bold />
              <InfoRow label="Pay at hotel" value={rupees(b.remainingAmount)} />
            </>
          ) : null}
          <Row gap={10} style={{ marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: b.paymentStatus === 'paid' ? colors.successSoft : colors.warningSoft }}>
            <CreditCard size={18} color={b.paymentStatus === 'paid' ? colors.success : colors.warning} />
            <T bold color={b.paymentStatus === 'paid' ? colors.success : colors.warning}>
              {payLabel}
            </T>
          </Row>
        </Card>

        {active ? (
          <View style={{ marginTop: space.xl }}>
            {canCancel ? (
              <Button title="Cancel booking" variant="outline" style={{ borderColor: colors.danger }} onPress={() => setCancelOpen(true)} />
            ) : (
              <T v="small" center>
                Cancellation unavailable: bookings can be cancelled up to 24 hours before check-in (check-in is in {Math.max(0, Math.ceil(hours))} hours).
              </T>
            )}
          </View>
        ) : null}
      </Screen>

      <Modal visible={cancelOpen} transparent animationType="slide" onRequestClose={() => setCancelOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
                <T v="h2">Cancel booking?</T>
                <Pressable onPress={() => setCancelOpen(false)} hitSlop={10}>
                  <X size={22} color={colors.text} />
                </Pressable>
              </Row>
              <T v="small" style={{ marginBottom: space.md }}>
                This can't be undone. Any refund follows the property's cancellation policy.
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.md }}>
                {REASONS.map((r) => (
                  <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />
                ))}
              </View>
              {reason === 'Other' ? <Field placeholder="Tell us why" value={other} onChangeText={setOther} /> : null}
              <Button
                title="Yes, cancel booking"
                variant="danger"
                loading={cancelling}
                onPress={() =>
                  Alert.alert('Cancel this booking?', 'This action cannot be undone.', [
                    { text: 'Keep booking', style: 'cancel' },
                    { text: 'Cancel booking', style: 'destructive', onPress: doCancel },
                  ])
                }
              />
            </SafeAreaView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

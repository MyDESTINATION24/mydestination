import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Share, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Circle, Phone, Share2, Star } from 'lucide-react-native';
import { Badge, Button, Card, Divider, ErrorView, Header, InfoRow, Loading, Row, Screen, SectionTitle, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { formatStatus } from '@/lib/taxi/activity';
import { taxi } from '@/lib/taxi/api';
import { prettyDate } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

/** Refund preview for the seats being cancelled (website's computeSelectionQuote). */
const quote = (b: any, count: number) => {
  const per = Number(b?.perSeatAmount || 0);
  const subtotal = Math.round(per * count * 100) / 100;
  const rule = b?.cancellation || {};
  if (count <= 0 || !rule.allowed) return { subtotal: 0, refund: 0, charge: 0 };
  let refund = 0;
  if (rule.refundType === 'percentage') refund = Math.round(((subtotal * Math.min(100, Number(rule.refundValue || 0))) / 100) * 100) / 100;
  else if (rule.refundType === 'fixed') refund = Math.min(subtotal, Math.round(Number(rule.refundValue || 0) * 100) / 100);
  if (Number(b?.seatSummary?.total || 0) <= 0) refund = 0;
  return { subtotal, refund, charge: Math.max(0, Math.round((subtotal - refund) * 100) / 100) };
};

export default function BusBookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const q = useApi(() => taxi.busBooking(String(id)), [id]);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const b = q.data;

  useEffect(() => {
    if (!b) return;
    setSel([]);
    setRating(Number(b.review?.userRating || 0));
    setComment(b.review?.userComment || '');
  }, [b]);

  if (q.loading) return <Loading />;
  if (q.error || !b)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Bus ticket" />
        <ErrorView message={q.error || 'Booking not found'} onRetry={q.reload} />
      </View>
    );

  const active: string[] = b.activeSeatIds || [];
  const labels: string[] = b.activeSeatLabels || active;
  const canCancel = Boolean(b.cancellation?.allowed) && b.status === 'confirmed' && active.length > 0;
  const canRate = Boolean(b.review?.canRate);
  const qt = quote(b, sel.length);

  const cancel = () =>
    Alert.alert(`Cancel ${sel.length} seat${sel.length > 1 ? 's' : ''}?`, `Refund ${rupees(qt.refund)} · charge ${rupees(qt.charge)}`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel seats',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            const updated = await taxi.cancelBusBooking(b.id, { seatIds: sel, travelDate: String(b.travelDate || '').slice(0, 10) });
            toast('Selected seats cancelled', 'success');
            q.setData(updated || b);
            if (!updated) q.reload();
          } catch (e) {
            toast(errorMessage(e, 'Unable to cancel selected seats'), 'error');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const review = async () => {
    if (!rating) return toast('Please select a rating', 'error');
    setBusy(true);
    try {
      await taxi.reviewBusBooking(b.id, { rating, comment });
      toast('Thanks for your review!', 'success');
      q.reload();
    } catch (e) {
      toast(errorMessage(e, 'Could not submit review'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={`${b.bus?.fromCity} → ${b.bus?.toCity}`}
        subtitle={`#${b.bookingCode}`}
        right={
          <Pressable hitSlop={10} onPress={() => Share.share({ message: `Bus ticket #${b.bookingCode}\n${b.bus?.fromCity} → ${b.bus?.toCity}\n${prettyDate(b.travelDate)} · ${b.bus?.departure}\nSeats ${labels.join(', ')}` })}>
            <Share2 size={20} color={colors.text} />
          </Pressable>
        }
      />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold>{b.bus?.operator}</T>
            <Badge label={formatStatus(b.status)} tone={statusTone(b.status)} />
          </Row>
          <T v="small">{[b.bus?.type, b.bus?.registrationNumber].filter(Boolean).join(' · ')}</T>
          <Divider />
          <InfoRow label="Date" value={prettyDate(b.travelDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
          <InfoRow label="Departure" value={`${b.bus?.departure || '—'}${b.bus?.duration ? ` · ${b.bus.duration}` : ''}`} />
          {b.bus?.pickupLocation ? <InfoRow label="Boarding" value={b.bus.pickupLocation} /> : null}
          {b.bus?.dropLocation ? <InfoRow label="Drop" value={b.bus.dropLocation} /> : null}
          <InfoRow label="Passenger" value={`${b.passenger?.name || '—'}${b.passenger?.age ? ` · ${b.passenger.age}` : ''}`} />
          <InfoRow label="Amount" value={rupees(b.amount)} bold />
          {b.cancelledSeats?.length ? <InfoRow label="Cancelled seats" value={b.cancelledSeats.map((s: any) => s.label || s.seatId || s).join(', ')} /> : null}
          {b.bus?.driverPhone ? <Button title="Call driver" variant="secondary" small icon={<Phone size={14} color={colors.primary} />} style={{ marginTop: space.md }} onPress={() => Linking.openURL(`tel:${b.bus.driverPhone}`)} /> : null}
        </Card>

        {canCancel ? (
          <>
            <SectionTitle title="Cancel seats" />
            <Card>
              {active.map((sid, i) => {
                const on = sel.includes(sid);
                return (
                  <Pressable key={sid} onPress={() => setSel((s) => (on ? s.filter((x) => x !== sid) : [...s, sid]))}>
                    <Row style={{ paddingVertical: 8 }}>
                      {on ? <CheckCircle2 size={20} color={colors.danger} /> : <Circle size={20} color={colors.border} />}
                      <T>Seat {labels[i] || sid}</T>
                    </Row>
                  </Pressable>
                );
              })}
              {sel.length ? (
                <>
                  <Divider />
                  <InfoRow label="Seat value" value={rupees(qt.subtotal)} />
                  <InfoRow label="Refund" value={<T bold color={colors.success}>{rupees(qt.refund)}</T>} />
                  <InfoRow label="Cancellation charge" value={rupees(qt.charge)} />
                </>
              ) : null}
              <Button title="Cancel selected seats" variant="outline" disabled={!sel.length} loading={busy} style={{ marginTop: space.md, borderColor: colors.danger }} onPress={cancel} />
            </Card>
          </>
        ) : null}

        {(b.cancellationPolicy?.rules || []).length ? (
          <>
            <SectionTitle title="Cancellation policy" />
            <Card>
              {b.cancellationPolicy.rules.map((r: any, i: number) => (
                <T key={i} v="small" style={{ marginBottom: 4 }}>
                  • {typeof r === 'string' ? r : r.label || r.description || JSON.stringify(r)}
                </T>
              ))}
            </Card>
          </>
        ) : null}

        {canRate || b.review?.userRating ? (
          <>
            <SectionTitle title="Rate your trip" />
            <Card>
              <Row style={{ justifyContent: 'center', gap: 10 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} disabled={!canRate} onPress={() => setRating(n)}>
                    <Star size={32} color={colors.accent} fill={n <= rating ? colors.accent : 'transparent'} />
                  </Pressable>
                ))}
              </Row>
              <TextInput
                value={comment}
                onChangeText={setComment}
                editable={canRate}
                placeholder="How was the journey?"
                placeholderTextColor={colors.textFaint}
                multiline
                style={{ marginTop: space.md, minHeight: 70, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 10, textAlignVertical: 'top', color: colors.text }}
              />
              {canRate ? <Button title="Submit review" loading={busy} style={{ marginTop: space.md }} onPress={review} /> : null}
            </Card>
          </>
        ) : null}
      </Screen>
    </View>
  );
}

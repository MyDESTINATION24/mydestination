import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, KeyRound, Navigation } from 'lucide-react-native';
import { Badge, Button, Card, Empty, Header, InfoRow, Loading, Screen, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { formatStatus } from '@/lib/taxi/activity';
import { listOf, taxi } from '@/lib/taxi/api';
import { getRental } from '@/lib/taxi/rentalStore';
import { colors, rupees, space } from '@/theme';

const at = (s?: string) => (s ? new Date(s).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

/** Rental booking: just booked (from the deposit screen) or opened from trips/home. */
export default function RentalConfirmed() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const flow = getRental();
  const [booking, setBooking] = useState<any>(flow.bookingRequest || null);
  const [active, setActive] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);

  const load = useCallback(async () => {
    const [mine, act] = await Promise.all([taxi.myRentalBookings({ limit: 50, page: 1 }).catch(() => null), taxi.activeRental().catch(() => null)]);
    const list = listOf(mine, 'results', 'bookings');
    const found = id ? list.find((b: any) => String(b.id || b._id) === String(id)) : null;
    if (found) setBooking(found);
    const a = act?.booking || act?.rental || (act?._id || act?.rideId ? act : null);
    setActive(a && (!id || String(a.id || a._id || a.bookingId) === String(id) || !found) ? a : null);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !booking) return <Loading />;
  const b = booking || active;
  if (!b)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Rental" />
        <Empty title="Rental not found" icon={<KeyRound size={28} color={colors.primary} />} action="Browse rentals" onAction={() => router.replace('/taxi/rental')} />
      </View>
    );

  const status = formatStatus(active?.status || b.status || flow.paymentStatus || 'pending');
  const hub = b.serviceLocation || flow.serviceLocation;
  const justBooked = !!flow.bookingRequest && (!id || String(flow.bookingRequest?.id || flow.bookingRequest?._id) === String(id));
  const canEnd = Boolean(active?.rideId) && !['end_requested', 'completed', 'ended', 'cancelled'].includes(String(active?.status || '').toLowerCase());

  const end = () =>
    Alert.alert('End your rental?', 'Return the vehicle at the hub. Final charges are worked out from your usage.', [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'End rental',
        style: 'destructive',
        onPress: async () => {
          setEnding(true);
          try {
            await taxi.endRental(active.rideId);
            toast('End requested. The hub will confirm the final charge.', 'success');
            load();
          } catch (e) {
            toast(errorMessage(e, 'Could not end the rental'), 'error');
          } finally {
            setEnding(false);
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={justBooked ? 'Rental booked' : 'Rental details'} subtitle={b.bookingReference ? `#${b.bookingReference}` : undefined} />
      <Screen refreshing={loading} onRefresh={load}>
        {justBooked ? (
          <View style={{ alignItems: 'center', gap: 6, marginBottom: space.lg }}>
            <CheckCircle2 size={56} color={colors.success} />
            <T v="h2" center>
              Request sent
            </T>
            <T v="small" center>
              The hub will assign your vehicle. Carry your original driving licence at pickup.
            </T>
          </View>
        ) : null}
        <Card>
          <InfoRow label="Status" value={<Badge label={status} tone={statusTone(status)} />} />
          <InfoRow label="Vehicle" value={b.assignedVehicle?.name || b.vehicleName || flow.vehicle?.name || '—'} />
          {b.assignedVehicle?.vehicleNumber ? <InfoRow label="Number" value={b.assignedVehicle.vehicleNumber} /> : null}
          <InfoRow label="Package" value={b.selectedPackage?.label || flow.selectedPackage?.label || '—'} />
          <InfoRow label="Pickup" value={at(b.pickupDateTime || flow.pickup)} />
          <InfoRow label="Return" value={at(b.returnDateTime || flow.returnTime)} />
          <InfoRow label="Hub" value={hub?.name || '—'} />
          <InfoRow label="Rental total" value={rupees(b.totalCost ?? flow.totalCost)} />
          <InfoRow label="Paid now" value={rupees(b.payableNow ?? flow.deposit ?? 0)} />
          {active?.finalCharge ? <InfoRow label="Final charge" value={<T v="h3">{rupees(active.finalCharge)}</T>} /> : null}
          {active?.finalElapsedMinutes ? <InfoRow label="Used" value={`${Math.round(active.finalElapsedMinutes / 60)} hr ${active.finalElapsedMinutes % 60} min`} /> : null}
        </Card>
        {hub?.latitude && hub?.longitude ? (
          <Button
            title="Directions to hub"
            variant="secondary"
            icon={<Navigation size={16} color={colors.primary} />}
            style={{ marginTop: space.md }}
            onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${hub.latitude},${hub.longitude}`)}
          />
        ) : null}
        {canEnd ? <Button title="End rental" variant="danger" loading={ending} style={{ marginTop: space.md }} onPress={end} /> : null}
        <Button title="My trips" variant="ghost" style={{ marginTop: space.md }} onPress={() => router.replace('/taxi/activity')} />
      </Screen>
    </View>
  );
}

import React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Badge, Button, Card, Empty, Header, InfoRow, Loading, Screen, statusTone, T } from '@/components/ui';
import { prettyDate } from '@/lib/hotelPricing';
import { formatStatus } from '@/lib/taxi/activity';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

/** One cab-share booking (looked up from my bookings; there is no single-booking endpoint). */
export default function PoolingBooking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(() => taxi.myPoolingBookings().then((d) => listOf(d, 'bookings', 'results').find((b: any) => String(b._id || b.bookingId) === String(id)) || null), [id]);
  const b = q.data;
  if (q.loading) return <Loading />;
  if (!b)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Cab share" />
        <Empty title="Booking not found" action="My trips" onAction={() => router.replace('/taxi/activity')} />
      </View>
    );
  const status = formatStatus(b.bookingStatus || 'confirmed');
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Cab share booking" subtitle={b.bookingId ? `#${b.bookingId}` : undefined} />
      <Screen>
        <Card>
          <InfoRow label="Route" value={b.route?.routeName || `${b.route?.originLabel || b.pickupLabel} → ${b.route?.destinationLabel || b.dropLabel}`} />
          <InfoRow label="Pickup" value={b.pickupLabel || b.route?.originLabel || '—'} />
          <InfoRow label="Drop" value={b.dropLabel || b.route?.destinationLabel || '—'} />
          <InfoRow label="Date" value={prettyDate(b.travelDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
          {b.scheduleId ? <InfoRow label="Schedule" value={String(b.scheduleId)} /> : null}
          <InfoRow label="Seats" value={(b.selectedSeats || []).join(', ') || '—'} />
          {b.vehicle?.vehicleNumber ? <InfoRow label="Vehicle" value={`${b.vehicle.name || ''} ${b.vehicle.vehicleNumber}`} /> : null}
          <InfoRow label="Fare" value={rupees(b.fare)} bold />
          <InfoRow label="Status" value={<Badge label={status} tone={statusTone(status)} />} />
        </Card>
        <Button title="Need help?" variant="outline" style={{ marginTop: space.xl }} onPress={() => router.push('/taxi/support')} />
        <T v="tiny" center style={{ marginTop: space.md }}>
          Be at the pickup point 10 minutes before departure.
        </T>
      </Screen>
    </View>
  );
}

import React from 'react';
import { Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Header, InfoRow, Loading, Screen, statusTone, T } from '@/components/ui';
import { prettyDate } from '@/lib/hotelPricing';
import { formatStatus } from '@/lib/taxi/activity';
import { taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

export default function AirwaysConfirmation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(() => taxi.airwayBooking(String(id)), [id]);
  const b = q.data;
  if (q.loading) return <Loading />;
  if (q.error || !b)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Booking" />
        <ErrorView message={q.error || 'Booking not found'} onRetry={q.reload} />
      </View>
    );
  const status = formatStatus(b.bookingStatus || b.paymentStatus || 'confirmed');
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', gap: 6, marginVertical: space.xl }}>
        <CheckCircle2 size={64} color={colors.success} />
        <T v="h1" center>
          Helicopter booked
        </T>
        <T center color={colors.textMuted}>
          Carry a government ID for every passenger. Reach the helipad 60 minutes early.
        </T>
      </View>
      <Card>
        {b.bookingCode || b.bookingReference ? <InfoRow label="Booking" value={<T v="h3">#{b.bookingCode || b.bookingReference}</T>} /> : null}
        <InfoRow label="Route" value={b.routeName || '—'} />
        {b.airwayName ? <InfoRow label="Operator" value={b.airwayName} /> : null}
        {b.flightNumber ? <InfoRow label="Flight" value={b.flightNumber} /> : null}
        <InfoRow label="Date" value={prettyDate(b.travelDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
        <InfoRow label="Seats" value={String(b.seatCount || 1)} />
        {b.passengerNames?.length ? <InfoRow label="Passengers" value={b.passengerNames.join(', ')} /> : null}
        <InfoRow label="Total" value={rupees(b.totalFare)} bold />
        <InfoRow label="Status" value={<Badge label={status} tone={statusTone(status)} />} />
      </Card>
      <View style={{ gap: 10, marginTop: space.xl }}>
        <Button title="Share" variant="outline" onPress={() => Share.share({ message: `Helicopter booking ${b.bookingCode ? `#${b.bookingCode}` : ''}: ${b.routeName} on ${prettyDate(b.travelDate)} · ${b.seatCount} seat(s)` })} />
        <Button title="My trips" onPress={() => router.replace('/taxi/activity')} />
        <Button title="Back to cabs" variant="ghost" onPress={() => router.replace('/taxi')} />
      </View>
    </Screen>
  );
}

import React from 'react';
import { Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Header, InfoRow, Loading, Screen, T } from '@/components/ui';
import { prettyDate } from '@/lib/hotelPricing';
import { taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

export default function TourConfirmation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(() => taxi.tourBooking(String(id)), [id]);
  const b = q.data;
  if (q.loading) return <Loading />;
  if (q.error || !b)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Booking" />
        <ErrorView message={q.error || 'Booking not found'} onRetry={q.reload} />
      </View>
    );
  const paid = String(b.paymentStatus || '').toLowerCase() === 'paid';
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', gap: 6, marginVertical: space.xl }}>
        <CheckCircle2 size={64} color={colors.success} />
        <T v="h1" center>
          {paid ? 'Booked & paid' : 'Reservation confirmed'}
        </T>
        <T center color={colors.textMuted}>
          {paid ? 'See you on the trip!' : 'Our team will contact you to settle the payment before departure.'}
        </T>
      </View>
      <Card>
        {b.bookingCode ? <InfoRow label="Booking code" value={<T v="h3">#{b.bookingCode}</T>} /> : null}
        <InfoRow label="Package" value={b.tourName || b.tourId?.name || '—'} />
        <InfoRow label="Travel date" value={prettyDate(b.travelDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
        <InfoRow label="Contact" value={b.customerName || '—'} />
        <InfoRow label="Travellers" value={String(b.numberOfPassengers || b.passengerNames?.length || 1)} />
        {b.passengerNames?.length ? <InfoRow label="Names" value={b.passengerNames.join(', ')} /> : null}
        <InfoRow label="Total" value={rupees(b.totalFare)} bold />
        <InfoRow label="Payment" value={<Badge label={paid ? 'Paid' : 'Pay later'} tone={paid ? 'success' : 'warning'} />} />
      </Card>
      <View style={{ gap: 10, marginTop: space.xl }}>
        <Button title="Share" variant="outline" onPress={() => Share.share({ message: `My ${b.tourName} booking #${b.bookingCode} on ${prettyDate(b.travelDate)} (${b.numberOfPassengers} traveller(s)).` })} />
        <Button title="My trips" onPress={() => router.replace('/taxi/activity')} />
        <Button title="Back to cabs" variant="ghost" onPress={() => router.replace('/taxi')} />
      </View>
    </Screen>
  );
}

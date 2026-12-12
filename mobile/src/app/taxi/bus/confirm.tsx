import React from 'react';
import { Share, View } from 'react-native';
import { router } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Button, Card, InfoRow, Screen, T } from '@/components/ui';
import { getBusFlow } from '@/lib/taxi/busStore';
import { prettyDate } from '@/lib/hotelPricing';
import { colors, rupees, space } from '@/theme';

export default function BusConfirm() {
  const flow = getBusFlow();
  const b = flow.booking || {};
  const bus = b.bus || flow.bus || {};
  const seats = (b.seatLabels || b.seatIds || flow.selectedSeats?.map((s) => s.label) || []).join(', ');
  const ticket = `Bus ticket ${b.bookingCode ? `#${b.bookingCode}` : ''}\n${bus.fromCity || flow.fromCity} → ${bus.toCity || flow.toCity}\n${prettyDate(b.travelDate || flow.date)} · ${bus.departure || ''}\nSeats: ${seats}\nOperator: ${bus.operator || ''}`;
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', gap: 6, marginVertical: space.xl }}>
        <CheckCircle2 size={64} color={colors.success} />
        <T v="h1" center>
          Ticket booked!
        </T>
        <T center color={colors.textMuted}>
          Your seats are confirmed. Show this ticket while boarding.
        </T>
      </View>
      <Card>
        {b.bookingCode ? <InfoRow label="Booking code" value={<T v="h3">#{b.bookingCode}</T>} /> : null}
        <InfoRow label="Route" value={`${bus.fromCity || flow.fromCity} → ${bus.toCity || flow.toCity}`} />
        <InfoRow label="Date" value={prettyDate(b.travelDate || flow.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} />
        <InfoRow label="Departure" value={bus.departure || '—'} />
        {bus.pickupLocation ? <InfoRow label="Boarding" value={bus.pickupLocation} /> : null}
        {bus.dropLocation ? <InfoRow label="Drop" value={bus.dropLocation} /> : null}
        <InfoRow label="Seats" value={seats || '—'} />
        {b.passenger?.name ? <InfoRow label="Passenger" value={`${b.passenger.name}${b.passenger.age ? ` · ${b.passenger.age}` : ''}${b.passenger.gender ? ` · ${b.passenger.gender}` : ''}`} /> : null}
        {bus.registrationNumber ? <InfoRow label="Bus number" value={bus.registrationNumber} /> : null}
        {bus.driverName ? <InfoRow label="Driver" value={`${bus.driverName}${bus.driverPhone ? ` · ${bus.driverPhone}` : ''}`} /> : null}
        <InfoRow label="Paid" value={<T v="h3">{rupees(b.amount || flow.totalFare)}</T>} />
      </Card>
      <View style={{ gap: 10, marginTop: space.xl }}>
        <Button title="Share ticket" variant="outline" onPress={() => Share.share({ message: ticket })} />
        {b.id ? <Button title="View booking" onPress={() => router.replace(`/taxi/bus/bookings/${b.id}`)} /> : null}
        <Button title="Back to cabs" variant="ghost" onPress={() => router.replace('/taxi')} />
      </View>
    </Screen>
  );
}

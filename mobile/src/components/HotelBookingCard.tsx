import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, MapPin } from 'lucide-react-native';
import { Badge, Card, Img, Row, statusTone, T } from './ui';
import { prettyDate } from '@/lib/hotelPricing';
import { colors, rupees, space } from '@/theme';

export const bookingStatusOf = (b: any) => String(b?.bookingStatus || b?.status || 'pending').toLowerCase();

export default function HotelBookingCard({ booking }: { booking: any }) {
  const p = booking.propertyId && typeof booking.propertyId === 'object' ? booking.propertyId : booking.property || {};
  const status = bookingStatusOf(booking);
  return (
    <Card padded={false} onPress={() => router.push(`/bookings/${booking._id}`)} style={{ overflow: 'hidden' }}>
      <Row gap={0} style={{ alignItems: 'stretch' }}>
        <Img uri={p.coverImage || p.propertyImages?.[0]} style={{ width: 96, minHeight: 110 }} />
        <View style={{ flex: 1, padding: space.md, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="tiny" bold color={colors.textMuted}>
              #{booking.bookingId || String(booking._id).slice(-8).toUpperCase()}
            </T>
            <Badge label={status.replace(/_/g, ' ')} tone={statusTone(status)} />
          </Row>
          <T bold lines={1}>
            {p.propertyName || booking.propertyName || 'Stay'}
          </T>
          {p.address?.city ? (
            <Row gap={4}>
              <MapPin size={12} color={colors.textMuted} />
              <T v="tiny" lines={1}>
                {[p.address.city, p.address.state].filter(Boolean).join(', ')}
              </T>
            </Row>
          ) : null}
          <Row gap={4}>
            <CalendarDays size={12} color={colors.textMuted} />
            <T v="tiny">
              {prettyDate(booking.checkInDate, { day: 'numeric', month: 'short' })} – {prettyDate(booking.checkOutDate, { day: 'numeric', month: 'short', year: 'numeric' })}
            </T>
          </Row>
          <T bold color={colors.primary}>
            {rupees(booking.totalAmount)}
          </T>
        </View>
      </Row>
    </Card>
  );
}

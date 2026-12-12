import React from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BadgeCheck, Calendar, Clock, MapPin, Phone, AlertCircle, Users } from 'lucide-react-native';
import { Card, Empty, ErrorView, Header, Img, InfoRow, Loading, Row, Screen, T } from '@/components/ui';
import { SignInPrompt, W, WButton, bookingTone, bookingView } from '@/components/wedding/kit';
import { useAuth } from '@/lib/auth';
import { prettyDate } from '@/lib/hotelPricing';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

const PALETTE = {
  success: { bg: '#ECFDF5', fg: '#059669', Icon: BadgeCheck },
  warning: { bg: '#FFFBEB', fg: '#D97706', Icon: Clock },
  danger: { bg: '#FFF1F2', fg: '#E11D48', Icon: AlertCircle },
};

export default function WeddingBookingDetail() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { token } = useAuth();
  const data = useApi(() => wedding.myEnquiries().then((l) => l.find((b) => String(b._id) === String(bookingId)) || null), [bookingId, token], { enabled: !!token });

  const b = data.data;
  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Booking details" subtitle={b ? `ID: ${String(b._id).slice(-8).toUpperCase()}` : undefined} onBack={() => (router.canGoBack() ? router.back() : router.replace('/wedding/bookings'))} />
      {!token ? (
        <SignInPrompt what="this booking" />
      ) : data.loading ? (
        <Loading />
      ) : data.error ? (
        <ErrorView message={data.error} onRetry={data.reload} />
      ) : !b ? (
        <Empty title="Booking not found" action="Back to bookings" onAction={() => router.replace('/wedding/bookings')} />
      ) : (
        <Detail b={b} refreshing={data.refreshing} onRefresh={data.refresh} />
      )}
    </View>
  );
}

function Detail({ b, refreshing, onRefresh }: { b: any; refreshing: boolean; onRefresh: () => void }) {
  const v = bookingView(b);
  const p = PALETTE[bookingTone(b.status)];
  const phone = v.target?.phone ? String(v.target.phone).replace(/[^\d+]/g, '') : '';
  const canPay = b.status === 'Accepted' && b.paymentStatus !== 'Paid';
  return (
    <Screen style={{ backgroundColor: W.soft }} refreshing={refreshing} onRefresh={onRefresh}>
      <Row gap={12} style={{ backgroundColor: p.bg, borderRadius: radius.lg, padding: space.lg }}>
        <View style={{ backgroundColor: colors.white, borderRadius: radius.md, padding: 10 }}>
          <p.Icon size={22} color={p.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <T bold color={p.fg} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            {b.status || 'Pending'}
          </T>
          <T v="small">Enquiry submitted {prettyDate(b.createdAt)}</T>
        </View>
      </Row>

      <Card style={{ marginTop: space.lg }}>
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <Img uri={v.image} style={{ width: 88, height: 88, borderRadius: radius.md }} />
          <View style={{ flex: 1, gap: 4 }}>
            {b.destination ? (
              <Row gap={4}>
                <MapPin size={12} color={W.primary} />
                <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase' }}>
                  {b.destination}
                </T>
              </Row>
            ) : null}
            <T v="h3">{v.title}</T>
            <Row gap={6}>
              <Calendar size={13} color={colors.textFaint} />
              <T v="small">{prettyDate(b.weddingDate) || b.weddingDate || 'Date flexible'}</T>
            </Row>
            {b.guestCount ? (
              <Row gap={6}>
                <Users size={13} color={colors.textFaint} />
                <T v="small">{b.guestCount} guests</T>
              </Row>
            ) : null}
          </View>
        </Row>
      </Card>

      {b.message ? (
        <Card style={{ marginTop: space.lg }}>
          <T v="tiny" bold style={{ textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
            Your requirements
          </T>
          <T v="small" style={{ lineHeight: 20 }}>
            {b.message}
          </T>
        </Card>
      ) : null}

      <Card style={{ marginTop: space.lg }}>
        <T v="tiny" bold style={{ textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
          Booking summary
        </T>
        <InfoRow label="Budget" value={String(v.amount)} bold />
        <InfoRow label="Contact" value={v.contact} bold />
        <InfoRow label="Payment" value={b.paymentStatus || 'Pending'} bold />
        {phone ? <WButton title="Call" variant="secondary" style={{ marginTop: space.md }} icon={<Phone size={16} color={colors.primary} />} onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
        {canPay ? <WButton title="Pay platform fee" style={{ marginTop: space.md }} onPress={() => router.push('/wedding/my-enquiries')} /> : null}
      </Card>
    </Screen>
  );
}

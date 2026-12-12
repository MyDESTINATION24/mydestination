import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { BedDouble, Briefcase, CalendarDays, Clock, Users } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Header, Loading, Row, Screen, T } from '@/components/ui';
import { colors, rupees, shortDate, space } from '@/theme';
import { useApi } from '@/lib/useApi';
import { bookingStatus, checkIn, checkOut, fetchPartnerBookings, formatBookingId, guestName, nights, propertyName, toCollect } from '@/lib/partner';

/** Website PartnerBookings: server-filtered tabs (upcoming · in-house · history · cancelled). */
const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'in_house', label: 'In-House' },
  { id: 'completed', label: 'History' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function Bookings() {
  const [tab, setTab] = useState('upcoming');
  const { data, loading, error, refreshing, refresh, reload } = useApi(() => fetchPartnerBookings(tab), [tab]);

  return (
    <>
      <Header title="Bookings" subtitle="Guests at your properties" back={false} />
      <View style={styles.tabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
          {TABS.map((t) => (
            <Chip key={t.id} label={t.label} active={tab === t.id} onPress={() => setTab(t.id)} />
          ))}
        </ScrollView>
      </View>
      {loading && !refreshing ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen refreshing={refreshing} onRefresh={refresh}>
          {!data?.length ? (
            <Empty title="No bookings found" message={`No ${TABS.find((t) => t.id === tab)?.label.toLowerCase()} bookings right now.`} icon={<Briefcase size={28} color={colors.primary} />} />
          ) : (
            <View style={{ gap: space.md }}>
              {data.map((b) => (
                <BookingCard key={b._id} b={b} />
              ))}
            </View>
          )}
        </Screen>
      )}
    </>
  );
}

function BookingCard({ b }: { b: any }) {
  const st = bookingStatus(b);
  const collect = toCollect(b);
  const guests = Number(b.guests?.adults || 1) + Number(b.guests?.children || 0);
  return (
    <Card onPress={() => router.push(`/booking/${b._id}`)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="tiny" bold>ID: {formatBookingId(b)}</T>
        <Badge label={st.label} tone={st.tone} />
      </Row>
      <T v="h3" style={{ marginTop: space.sm }}>{guestName(b)}</T>
      <T v="small">{propertyName(b)}</T>
      <View style={styles.grid}>
        <Row gap={6} style={styles.cell}><CalendarDays size={14} color={colors.primary} /><T v="small" color={colors.text}>{shortDate(checkIn(b))}</T></Row>
        <Row gap={6} style={styles.cell}><Clock size={14} color={colors.primary} /><T v="small" color={colors.text}>{nights(b)} night{nights(b) > 1 ? 's' : ''}</T></Row>
        <Row gap={6} style={styles.cell}><Users size={14} color={colors.primary} /><T v="small" color={colors.text}>{guests} guest{guests > 1 ? 's' : ''}</T></Row>
        <Row gap={6} style={styles.cell}><BedDouble size={14} color={colors.primary} /><T v="small" color={colors.text} lines={1}>{b.roomTypeId?.name || 'Room'}</T></Row>
      </View>
      <View style={styles.money}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="tiny" bold>EXPECTED EARNINGS</T>
          <T v="small" bold>{rupees(b.partnerPayout)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="tiny" bold color={collect > 0 ? colors.danger : colors.textMuted}>{collect > 0 ? 'COLLECT AT HOTEL' : 'PAID ONLINE'}</T>
          <T bold color={collect > 0 ? colors.danger : colors.success}>{rupees(collect > 0 ? collect : b.totalAmount)}</T>
        </Row>
      </View>
      <T v="tiny" style={{ marginTop: 6 }}>Check-out {shortDate(checkOut(b))}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingVertical: space.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.md, rowGap: space.sm },
  cell: { width: '50%' },
  money: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border, borderStyle: 'dashed', gap: 2 },
});

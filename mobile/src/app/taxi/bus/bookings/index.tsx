import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { Bus } from 'lucide-react-native';
import SegmentTabs from '@/components/SegmentTabs';
import { Badge, Card, Empty, ErrorView, Header, Loading, Row, statusTone, T } from '@/components/ui';
import { formatStatus } from '@/lib/taxi/activity';
import { listOf, taxi } from '@/lib/taxi/api';
import { prettyDate } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

type Tab = 'upcoming' | 'completed' | 'cancelled';

export default function BusBookings() {
  const [tab, setTab] = useState<Tab>('upcoming');
  const q = useApi(
    () => taxi.myBusBookings({ page: 1, limit: 50, ...(tab === 'cancelled' ? { status: 'cancelled' } : { tripState: tab }) }).then((d) => listOf(d, 'results', 'bookings')),
    [tab],
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="My bus tickets" />
      <SegmentTabs<Tab> tabs={[{ id: 'upcoming', label: 'Upcoming' }, { id: 'completed', label: 'Completed' }, { id: 'cancelled', label: 'Cancelled' }]} value={tab} onChange={setTab} />
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={(q.data || []) as any[]}
          keyExtractor={(b, i) => String(b.id || b._id || i)}
          contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item: b }) => (
            <Card onPress={() => router.push(`/taxi/bus/bookings/${b.id || b._id}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T bold>
                  {b.bus?.fromCity} → {b.bus?.toCity}
                </T>
                <Badge label={formatStatus(b.status)} tone={statusTone(b.status)} />
              </Row>
              <T v="small">
                {prettyDate(b.travelDate, { weekday: 'short', day: 'numeric', month: 'short' })} · {b.bus?.departure} · {b.bus?.operator}
              </T>
              <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <T v="tiny">
                  #{b.bookingCode} · Seats {(b.activeSeatLabels || b.seatLabels || []).join(', ')}
                </T>
                <T bold>{rupees(b.amount)}</T>
              </Row>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No bus tickets" icon={<Bus size={28} color={colors.primary} />} action="Book a bus" onAction={() => router.replace('/taxi/bus')} />}
        />
      )}
    </View>
  );
}

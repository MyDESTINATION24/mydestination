import React, { useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, Clock, Plane, Search } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import { Badge, Button, Card, Empty, ErrorView, Header, Img, Loading, Row, T } from '@/components/ui';
import { prettyDate, ymd } from '@/lib/hotelPricing';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const tomorrow = () => ymd(new Date(Date.now() + 86400000));
const airwaysOf = (r: any) => (Array.isArray(r?.airways) && r.airways.length ? r.airways : r?.airway ? [r.airway] : []);

export default function AirwaysHome() {
  const [form, setForm] = useState({ origin: '', destination: '', travelDate: tomorrow() });
  const [filters, setFilters] = useState({ origin: '', destination: '', travelDate: '' });
  const [dateOpen, setDateOpen] = useState(false);
  const q = useApi(() => taxi.airwaySearch(filters).then((d) => listOf(d, 'results', 'routes')), [filters.origin, filters.destination, filters.travelDate]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Helicopter booking" subtitle="Fly to the shrines" />
      <FlatList
        data={(q.data || []) as any[]}
        keyExtractor={(r, i) => String(r.id || i)}
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
        refreshing={q.refreshing}
        onRefresh={q.refresh}
        ListHeaderComponent={
          <Card style={{ marginBottom: space.sm }}>
            <TextInput value={form.origin} onChangeText={(v) => setForm((f) => ({ ...f, origin: v }))} placeholder="From (helipad / city)" placeholderTextColor={colors.textFaint} style={inputStyle} />
            <TextInput value={form.destination} onChangeText={(v) => setForm((f) => ({ ...f, destination: v }))} placeholder="To (shrine / city)" placeholderTextColor={colors.textFaint} style={[inputStyle, { marginTop: 8 }]} />
            <Pressable onPress={() => setDateOpen(true)} style={[inputStyle, { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <CalendarDays size={16} color={colors.primary} />
              <T>{prettyDate(form.travelDate, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
            </Pressable>
            <Row style={{ marginTop: space.md }}>
              <Button title="Search flights" icon={<Search size={16} color={colors.white} />} style={{ flex: 1 }} onPress={() => setFilters(form)} />
              {filters.origin || filters.destination ? <Button title="Clear" variant="outline" onPress={() => setFilters({ origin: '', destination: '', travelDate: '' })} /> : null}
            </Row>
          </Card>
        }
        renderItem={({ item: r }) => {
          const ways = airwaysOf(r);
          const first = ways[0] || {};
          return (
            <Card padded={false} style={{ overflow: 'hidden' }} onPress={() => router.push({ pathname: '/taxi/airways/routes/[routeId]', params: { routeId: r.id, travelDate: filters.travelDate || form.travelDate, airwayId: first.id || '' } })}>
              <Img uri={r.image || first.image} style={{ height: 150 }} />
              <View style={{ padding: space.md, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h3" style={{ flex: 1 }}>
                    {r.routeName || `${r.originAirport} → ${r.destinationAirport}`}
                  </T>
                  {r.isFeatured ? <Badge label="Featured" tone="warning" /> : null}
                </Row>
                <T v="small">
                  {r.originAirport} → {r.destinationAirport}
                </T>
                <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                  <Row gap={4}>
                    <Plane size={13} color={colors.textMuted} />
                    <T v="tiny">{ways.length ? `${ways.length} operator${ways.length > 1 ? 's' : ''}` : 'Helicopter'}</T>
                    {r.durationMinutes ? (
                      <>
                        <Clock size={13} color={colors.textMuted} />
                        <T v="tiny">{r.durationMinutes} min</T>
                      </>
                    ) : null}
                  </Row>
                  <T bold color={colors.primary}>
                    from {rupees(first.basePrice || r.totalFare || r.baseFare)}
                  </T>
                </Row>
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={q.loading ? <Loading full={false} /> : q.error ? <ErrorView message={q.error} onRetry={q.reload} /> : <Empty title="No helicopter routes found" icon={<Plane size={28} color={colors.primary} />} />}
      />
      <DateRangePicker visible={dateOpen} mode="single" months={6} title="Travel date" initialStart={form.travelDate} onClose={() => setDateOpen(false)} onConfirm={(d) => setForm((f) => ({ ...f, travelDate: d }))} />
      <TaxiTabBar active={null} />
    </View>
  );
}

const inputStyle = { backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text } as const;

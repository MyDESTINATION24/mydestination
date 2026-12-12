import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Armchair, Clock, Star } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Header, Loading, Row, T } from '@/components/ui';
import { listOf, taxi } from '@/lib/taxi/api';
import { getBusFlow, setBusFlow } from '@/lib/taxi/busStore';
import { prettyDate } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'price-asc', label: 'Cheapest' },
  { id: 'departure-asc', label: 'Early departure' },
  { id: 'rating-desc', label: 'Top rated' },
];
const toMinutes = (t?: string) => {
  const m = String(t || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 9999;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  return h * 60 + Number(m[2]);
};
const rating = (b: any) => Number(b?.rating ?? b?.averageRating ?? b?.reviewSummary?.averageRating ?? 0);

export default function BusList() {
  const flow = getBusFlow();
  const [sort, setSort] = useState('recommended');
  const [operator, setOperator] = useState('');
  const q = useApi(() => taxi.busSearch(flow.fromCity, flow.toCity, flow.date).then((d) => listOf(d, 'results', 'buses')), [flow.fromCity, flow.toCity, flow.date]);

  const operators = useMemo(() => [...new Set(((q.data || []) as any[]).map((b) => b.operator || b.busName).filter(Boolean))], [q.data]);
  const buses = useMemo(() => {
    let list = [...((q.data || []) as any[])];
    if (operator) list = list.filter((b) => (b.operator || b.busName) === operator);
    if (sort === 'price-asc') list.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === 'departure-asc') list.sort((a, b) => toMinutes(a.departure) - toMinutes(b.departure));
    else if (sort === 'rating-desc') list.sort((a, b) => rating(b) - rating(a));
    return list;
  }, [q.data, sort, operator]);

  if (!flow.fromCity) {
    router.replace('/taxi/bus');
    return null;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={`${flow.fromCity} → ${flow.toCity}`} subtitle={prettyDate(flow.date, { weekday: 'short', day: 'numeric', month: 'short' })} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: space.md }}>
          {SORTS.map((s) => (
            <Chip key={s.id} label={s.label} active={sort === s.id} onPress={() => setSort(s.id)} />
          ))}
          {operators.length > 1
            ? operators.map((o) => <Chip key={o} label={o} active={operator === o} onPress={() => setOperator(operator === o ? '' : o)} />)
            : null}
        </ScrollView>
      </View>
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={buses}
          keyExtractor={(b, i) => String(b.id || `${b.busServiceId}-${b.scheduleId}-${i}`)}
          contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          ListHeaderComponent={<T v="small">{buses.length} bus{buses.length === 1 ? '' : 'es'} found</T>}
          renderItem={({ item: b }) => (
            <Card
              onPress={() => {
                setBusFlow({ bus: b, selectedSeats: [] });
                router.push('/taxi/bus/preview');
              }}
            >
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <T bold>{b.operator || b.busName}</T>
                  <T v="tiny">{[b.type, b.busName && b.operator ? b.busName : ''].filter(Boolean).join(' · ')}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="h3">{rupees(b.price)}</T>
                  <T v="tiny">onwards</T>
                </View>
              </Row>
              <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
                <View>
                  <T bold>{b.departure}</T>
                  <T v="tiny">{flow.fromCity}</T>
                </View>
                <Row gap={4}>
                  <Clock size={13} color={colors.textMuted} />
                  <T v="tiny">{b.duration || '—'}</T>
                </Row>
                <View style={{ alignItems: 'flex-end' }}>
                  <T bold>{b.arrival}</T>
                  <T v="tiny">{flow.toCity}</T>
                </View>
              </Row>
              <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
                <Row gap={4}>
                  <Armchair size={14} color={Number(b.availableSeats) > 5 ? colors.success : colors.danger} />
                  <T v="small" color={Number(b.availableSeats) > 5 ? colors.success : colors.danger}>
                    {b.availableSeats ?? '—'} seats left
                  </T>
                </Row>
                {rating(b) ? (
                  <Row gap={3}>
                    <Star size={13} color={colors.accent} fill={colors.accent} />
                    <T v="small">{rating(b).toFixed(1)}</T>
                  </Row>
                ) : null}
                {Array.isArray(b.tags) && b.tags[0] ? <Badge label={String(b.tags[0])} tone="info" /> : null}
              </Row>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No buses on this date" message="Try another date or route." action="Change search" onAction={() => router.back()} />}
        />
      )}
    </View>
  );
}

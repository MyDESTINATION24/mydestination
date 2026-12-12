import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Gauge, KeyRound, Search } from 'lucide-react-native';
import SegmentTabs from '@/components/SegmentTabs';
import { Badge, Card, Empty, ErrorView, Header, Img, Loading, Row, T } from '@/components/ui';
import { listOf, taxi } from '@/lib/taxi/api';
import { Duration, normalizeRentalVehicle, resetRental } from '@/lib/taxi/rentalStore';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

export default function RentalHome() {
  const [duration, setDuration] = useState<Duration>('Hourly');
  const [query, setQuery] = useState('');
  const q = useApi(() => taxi.rentalVehicles().then((d) => listOf(d, 'results', 'vehicles').filter((v: any) => v.active !== false).map(normalizeRentalVehicle)));
  const list = useMemo(() => {
    const s = query.trim().toLowerCase();
    return ((q.data || []) as any[]).filter((v) => !s || v.name.toLowerCase().includes(s) || v.category.toLowerCase().includes(s));
  }, [q.data, query]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Rentals" subtitle="Self-drive bikes & cars by the hour" />
      <SegmentTabs<Duration>
        tabs={[
          { id: 'Hourly', label: 'Hourly' },
          { id: 'Half-Day', label: 'Half day' },
          { id: 'Daily', label: 'Daily' },
        ]}
        value={duration}
        onChange={setDuration}
      />
      <View style={[styles.search, { marginHorizontal: space.lg }]}>
        <Search size={17} color={colors.textMuted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search bikes, scooters, cars" placeholderTextColor={colors.textFaint} style={{ flex: 1, fontSize: 15, paddingVertical: 10, color: colors.text }} />
      </View>
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(v) => v.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item: v }) => (
            <Card
              padded={false}
              style={{ overflow: 'hidden' }}
              onPress={() => {
                resetRental({ vehicle: v, duration });
                router.push('/taxi/rental/vehicle');
              }}
            >
              <Img uri={v.image} style={{ height: 160, backgroundColor: '#F8FAFC' }} fit="contain" />
              <View style={{ padding: space.md, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="h3">{v.name}</T>
                  <Badge label={v.category} tone="brand" />
                </Row>
                <T v="small">{v.fuel}</T>
                <T v="tiny" lines={1}>
                  {v.features.join(' · ')}
                </T>
                <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                  <T v="h3" color={colors.primary}>
                    {rupees(v.prices[duration])}
                    <T v="tiny"> / {duration === 'Hourly' ? 'block' : duration === 'Half-Day' ? 'half day' : 'day'}</T>
                  </T>
                  {v.kmLimit[duration] ? (
                    <Row gap={4}>
                      <Gauge size={13} color={colors.textMuted} />
                      <T v="tiny">{v.kmLimit[duration]} km incl.</T>
                    </Row>
                  ) : null}
                </Row>
              </View>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No rental vehicles" icon={<KeyRound size={28} color={colors.primary} />} />}
        />
      )}
      <TaxiTabBar active={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
});

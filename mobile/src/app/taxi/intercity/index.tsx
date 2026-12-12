import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Car, ChevronRight, MapPin, Route, Search } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Header, Loading, Row, T } from '@/components/ui';
import { listOf, taxi } from '@/lib/taxi/api';
import { setTrip } from '@/lib/taxi/store';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const norm = (s: any) => String(s || '').trim().toLowerCase();

export default function IntercityHome() {
  const q = useApi(() => taxi.intercityPackages().then((d) => listOf(d, 'results', 'packages')));
  const [query, setQuery] = useState('');
  const [tripType, setTripType] = useState<'One Way' | 'Round Trip'>('One Way');

  const packages = useMemo(() => {
    const list = ((q.data || []) as any[]).filter((p) => p.availability !== 'unavailable');
    const s = norm(query);
    return s ? list.filter((p) => norm(p.destination).includes(s) || norm(p.packageTypeName).includes(s) || norm(p.serviceLocationName).includes(s)) : list;
  }, [q.data, query]);

  const choose = (pkg: any) => {
    setTrip({ intercityPackage: pkg, intercityTripType: tripType });
    router.push('/taxi/intercity/book');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Outstation" subtitle="City to city, one way or round trip" />
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={packages}
          keyExtractor={(p, i) => String(p.id || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          ListHeaderComponent={
            <View style={{ gap: space.md }}>
              <View style={styles.search}>
                <Search size={17} color={colors.textMuted} />
                <TextInput value={query} onChangeText={setQuery} placeholder="Search destination or city" placeholderTextColor={colors.textFaint} style={{ flex: 1, fontSize: 15, paddingVertical: 11, color: colors.text }} />
              </View>
              <Row>
                {(['One Way', 'Round Trip'] as const).map((t) => (
                  <Chip key={t} label={t} active={tripType === t} onPress={() => setTripType(t)} icon={<Route size={14} color={tripType === t ? colors.white : colors.primary} />} />
                ))}
              </Row>
            </View>
          }
          renderItem={({ item: p }) => {
            const cheapest = Math.min(...(p.vehicles || []).map((v: any) => Number(v.basePrice || 0)).filter((n: number) => n > 0));
            return (
              <Card onPress={() => choose(p)}>
                <Row>
                  <MapPin size={20} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <T bold>
                      {p.serviceLocationName || 'Your city'} → {p.destination}
                    </T>
                    <Row gap={6} style={{ marginTop: 2 }}>
                      <Badge label={p.packageTypeName || 'Intercity'} tone="brand" />
                      <Row gap={3}>
                        <Car size={12} color={colors.textMuted} />
                        <T v="tiny">{(p.vehicles || []).length} vehicle option{(p.vehicles || []).length === 1 ? '' : 's'}</T>
                      </Row>
                    </Row>
                  </View>
                  {Number.isFinite(cheapest) ? (
                    <T bold color={colors.primary}>
                      from {rupees(tripType === 'Round Trip' ? Math.round(cheapest * 1.8) : cheapest)}
                    </T>
                  ) : null}
                  <ChevronRight size={18} color={colors.textFaint} />
                </Row>
              </Card>
            );
          }}
          ListEmptyComponent={<Empty title="No outstation packages" message={query ? 'Try another destination.' : 'Packages will appear here when available.'} />}
        />
      )}
      <TaxiTabBar active={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
});

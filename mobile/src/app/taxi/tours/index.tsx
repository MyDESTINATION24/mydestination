import React, { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Clock, MapPin, Mountain } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Header, Img, Loading, Row, T } from '@/components/ui';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'yatra', label: 'Yatras' },
  { id: 'trek', label: 'Treks' },
];
const DURATIONS = [
  { id: 'any', label: 'Any duration', match: () => true },
  { id: 'short', label: 'Up to 3 days', match: (t: any) => t.durationDays > 0 && t.durationDays <= 3 },
  { id: 'mid', label: '4–6 days', match: (t: any) => t.durationDays >= 4 && t.durationDays <= 6 },
  { id: 'long', label: '7+ days', match: (t: any) => t.durationDays >= 7 },
];

export default function ToursHome() {
  const params = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState(params.category === 'trek' || params.category === 'yatra' ? params.category : 'all');
  const [duration, setDuration] = useState('any');
  const tours = useApi(() => taxi.tours(category === 'all' ? '' : category).then((d) => listOf(d, 'results', 'tours')), [category]);
  const banner = useApi(() => taxi.tourBanner(category === 'all' ? 'yatra' : category).catch(() => null), [category]);
  const match = DURATIONS.find((d) => d.id === duration)!.match;
  const list = ((tours.data || []) as any[]).filter(match);
  const b = banner.data;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={category === 'trek' ? 'Treks' : category === 'yatra' ? 'Yatras' : 'Tours & treks'} />
      {tours.loading ? (
        <Loading />
      ) : tours.error ? (
        <ErrorView message={tours.error} onRetry={tours.reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(t, i) => String(t.id || t._id || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }}
          refreshing={tours.refreshing}
          onRefresh={tours.refresh}
          ListHeaderComponent={
            <View style={{ gap: space.md }}>
              {b?.image ? (
                <View style={styles.banner}>
                  <Img uri={b.image} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={StyleSheet.absoluteFill} />
                  <View style={{ position: 'absolute', left: 16, right: 16, bottom: 14 }}>
                    {b.title ? <T v="h2" color={colors.white}>{b.title}</T> : null}
                    {b.subtitle ? <T v="small" color="#E2E8F0">{b.subtitle}</T> : null}
                  </View>
                </View>
              ) : null}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {CATEGORIES.map((c) => (
                  <Chip key={c.id} label={c.label} active={category === c.id} onPress={() => setCategory(c.id)} />
                ))}
                {DURATIONS.map((d) => (
                  <Chip key={d.id} label={d.label} active={duration === d.id} onPress={() => setDuration(d.id)} />
                ))}
              </ScrollView>
            </View>
          }
          renderItem={({ item: t }) => (
            <Card padded={false} style={{ overflow: 'hidden' }} onPress={() => router.push(`/taxi/tours/${t.id || t._id}`)}>
              <Img uri={t.image} style={{ height: 170 }} />
              <View style={{ padding: space.md, gap: 4 }}>
                <Row gap={6}>
                  <Badge label={t.category === 'trek' ? 'Trek' : 'Yatra'} tone={t.category === 'trek' ? 'success' : 'warning'} />
                  {t.difficulty ? <Badge label={t.difficulty} tone="info" /> : null}
                  {t.packageType ? <Badge label={t.packageType} tone="neutral" /> : null}
                </Row>
                <T v="h3">{t.name}</T>
                <Row gap={12}>
                  <Row gap={4}>
                    <Clock size={13} color={colors.textMuted} />
                    <T v="small">{t.duration || `${t.durationDays || '—'} days`}</T>
                  </Row>
                  {t.destinations?.length ? (
                    <Row gap={4} style={{ flex: 1 }}>
                      <MapPin size={13} color={colors.textMuted} />
                      <T v="small" lines={1}>
                        {t.destinations.join(' · ')}
                      </T>
                    </Row>
                  ) : null}
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                  <T v="h3" color={colors.primary}>
                    {rupees(t.price)}
                    <T v="tiny"> {t.priceType === 'per_day' ? '/ person / day' : '/ person'}</T>
                  </T>
                  {t.availableSlots !== undefined && t.availableSlots !== null && String(t.availableSlots).trim() !== '' ? <T v="tiny">{t.availableSlots} slots left</T> : null}
                </Row>
              </View>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No packages yet" icon={<Mountain size={28} color={colors.primary} />} message="Check back soon for new yatras and treks." />}
        />
      )}
      <TaxiTabBar active={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { height: 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primarySoft },
});

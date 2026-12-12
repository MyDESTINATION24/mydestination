import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { Empty, ErrorView, Field, Header, Loading, Row, T } from '@/components/ui';
import { DestinationCard, W, WChip, idOf } from '@/components/wedding/kit';
import { BUDGET_BUCKETS, wedding, weddingFavs } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function Destinations() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ budget?: string; category?: string }>();
  const [active, setActive] = useState(params.category || 'All');
  const [search, setSearch] = useState('');
  const [budget, setBudget] = useState(params.budget || '');
  const [favs, setFavs] = useState<string[]>([]);
  const dests = useApi(() => wedding.destinations(), []);

  useFocusEffect(
    useCallback(() => {
      weddingFavs.get().then(setFavs);
    }, []),
  );

  const categories = useMemo(() => ['All', ...Array.from(new Set((dests.data || []).map((d) => d.category).filter(Boolean)))], [dests.data]);
  const bucket = BUDGET_BUCKETS.find((b) => b.label === budget);
  const q = search.trim().toLowerCase();
  const list = (dests.data || []).filter(
    (d) =>
      (active === 'All' || d.category === active) &&
      (!q || String(d.name || '').toLowerCase().includes(q) || String(d.location || '').toLowerCase().includes(q)) &&
      (!bucket || bucket.match(Number(d.startingPrice) || 0)),
  );
  const col = (width - space.lg * 2 - space.md) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Explore destinations" subtitle={bucket ? `${bucket.label} · ${bucket.range}` : undefined} />
      {dests.loading ? (
        <Loading label="Loading destinations..." />
      ) : dests.error ? (
        <ErrorView message={dests.error} onRetry={dests.reload} />
      ) : (
        <FlatList
          data={list}
          numColumns={2}
          keyExtractor={(d) => idOf(d)}
          columnWrapperStyle={{ gap: space.md }}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={dests.refreshing}
          onRefresh={dests.refresh}
          ListHeaderComponent={
            <View style={{ gap: space.sm }}>
              <Field
                placeholder="Search destinations..."
                value={search}
                onChangeText={setSearch}
                left={<Search size={18} color={colors.textFaint} />}
                style={{ marginBottom: 0 }}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                {categories.map((c) => (
                  <WChip key={c} label={c} active={active === c} onPress={() => setActive(c)} />
                ))}
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                {BUDGET_BUCKETS.map((b) => (
                  <WChip key={b.label} label={`${b.label} · ${b.range}`} active={budget === b.label} onPress={() => setBudget(budget === b.label ? '' : b.label)} />
                ))}
              </ScrollView>
              {bucket ? (
                <Row gap={4}>
                  <T v="small">Showing {bucket.label.toLowerCase()} budgets</T>
                  <X size={14} color={W.primary} onPress={() => setBudget('')} />
                </Row>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <DestinationCard
              destination={item}
              width={col}
              saved={favs.includes(idOf(item))}
              onToggleSave={() => weddingFavs.toggle(idOf(item)).then(setFavs)}
            />
          )}
          ListEmptyComponent={
            <Empty
              title="No destinations found"
              message="No destinations match your search."
              action={search || budget || active !== 'All' ? 'Clear filters' : 'Plan with us'}
              onAction={() => (search || budget || active !== 'All' ? (setSearch(''), setBudget(''), setActive('All')) : router.push('/wedding/enquiry'))}
            />
          }
        />
      )}
    </View>
  );
}

import React, { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { Empty, ErrorView, Field, Header, Loading } from '@/components/ui';
import { PlannerCard, W, WChip, idOf } from '@/components/wedding/kit';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function Planners() {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('All');
  const planners = useApi(() => wedding.vendors({ category: 'Planning & Decor' }), []);
  const all = planners.data || [];
  const cities = [...new Set(all.flatMap((p) => (Array.isArray(p.cities) && p.cities.length ? p.cities : [p.city])))].filter(Boolean).sort() as string[];
  const q = search.trim().toLowerCase();
  const list = all.filter(
    (p) =>
      (city === 'All' || (Array.isArray(p.cities) && p.cities.includes(city)) || p.city === city) &&
      (!q || String(p.name || '').toLowerCase().includes(q) || String(p.company || '').toLowerCase().includes(q)),
  );

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Wedding planners" />
      {planners.loading ? (
        <Loading label="Finding the best planners for you..." />
      ) : planners.error ? (
        <ErrorView message={planners.error} onRetry={planners.reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(p) => idOf(p)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={planners.refreshing}
          onRefresh={planners.refresh}
          ListHeaderComponent={
            <View style={{ gap: space.sm }}>
              <Field placeholder="Search planners..." value={search} onChangeText={setSearch} left={<Search size={18} color={colors.textFaint} />} style={{ marginBottom: 0 }} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                <WChip label="All cities" active={city === 'All'} onPress={() => setCity('All')} />
                {cities.map((c) => (
                  <WChip key={c} label={c} active={city === c} onPress={() => setCity(c)} />
                ))}
              </ScrollView>
            </View>
          }
          renderItem={({ item }) => <PlannerCard planner={item} />}
          ListEmptyComponent={<Empty title="No planners found" />}
        />
      )}
    </View>
  );
}

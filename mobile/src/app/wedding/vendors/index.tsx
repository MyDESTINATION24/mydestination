import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Inbox, Search } from 'lucide-react-native';
import { Empty, ErrorView, Field, Header, Img, Loading, Row, T } from '@/components/ui';
import { FALLBACK_IMG, VendorCard, W, idOf } from '@/components/wedding/kit';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, shadow, space } from '@/theme';

/** /wedding/vendors → category hub; /wedding/vendors?category=X → listing (as on the website). */
export default function Vendors() {
  const { category, city } = useLocalSearchParams<{ category?: string; city?: string }>();
  return category ? <Listing category={String(category)} cityFromUrl={city ? String(city) : null} /> : <Hub />;
}

function Hub() {
  const cats = useApi(() => wedding.categories(), []);
  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Wedding vendors" subtitle="Pick a category" />
      {cats.loading ? (
        <Loading />
      ) : cats.error ? (
        <ErrorView message={cats.error} onRetry={cats.reload} />
      ) : (
        <FlatList
          data={cats.data || []}
          keyExtractor={(c, i) => String(c._id || c.name || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={cats.refreshing}
          onRefresh={cats.refresh}
          renderItem={({ item: c }) => {
            const image = c.image && /^(http|\/)/.test(c.image) ? c.image : c.icon && /^http/.test(c.icon) ? c.icon : FALLBACK_IMG;
            const count = Number(c.count) || 0;
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/wedding/vendors', params: { category: c.name } })}
                style={({ pressed }) => [styles.cat, { backgroundColor: c.bgColor || colors.card, opacity: pressed ? 0.92 : 1 }]}
              >
                <View style={{ flex: 1, paddingRight: space.md }}>
                  <Row gap={4}>
                    <T v="h3" color={c.textColor || W.primary}>
                      {c.name}
                    </T>
                    <ChevronRight size={18} color={c.textColor || W.primary} />
                  </Row>
                  <T v="small" lines={2}>
                    {c.subcategories || c.description || 'Discover verified professionals and services'}
                  </T>
                  {count > 0 ? (
                    <T v="tiny" bold style={{ marginTop: 4 }}>
                      {count} {count === 1 ? 'vendor' : 'vendors'}
                    </T>
                  ) : null}
                </View>
                <Img uri={image} style={styles.catImg} />
              </Pressable>
            );
          }}
          ListEmptyComponent={<Empty title="No categories yet" />}
        />
      )}
    </View>
  );
}

const normalise = (raw: string) => {
  const c = raw.trim();
  if (c === 'Planning') return 'Planning & Decor';
  if (c === 'Music') return 'Music & Dance';
  if (c === 'Invites') return 'Invites & Gifts';
  return c;
};

function Listing({ category: rawCategory, cityFromUrl }: { category: string; cityFromUrl: string | null }) {
  const { width } = useWindowDimensions();
  const category = normalise(rawCategory);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState<string | null>(cityFromUrl);
  const dests = useApi(() => wedding.destinations().catch(() => []), []);
  const vendors = useApi(() => wedding.vendors({ category, ...(city ? { city } : {}) }), [category, city]);
  const q = search.trim().toLowerCase();
  const list = useMemo(
    () => (vendors.data || []).filter((v) => !q || String(v.name || '').toLowerCase().includes(q) || String(v.location || '').toLowerCase().includes(q)),
    [vendors.data, q],
  );
  const col = (width - space.lg * 2 - space.md) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title={`Wedding ${category}`} subtitle={vendors.loading ? undefined : `${list.length} ${list.length === 1 ? 'result' : 'results'} ${city ? `in ${city}` : 'everywhere'}`} />
      <FlatList
        data={vendors.loading || vendors.error ? [] : list}
        numColumns={2}
        keyExtractor={(v) => idOf(v)}
        columnWrapperStyle={{ gap: space.md }}
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
        refreshing={vendors.refreshing}
        onRefresh={vendors.refresh}
        ListHeaderComponent={
          <View style={{ gap: space.sm }}>
            <Field placeholder={`Search ${category}...`} value={search} onChangeText={setSearch} left={<Search size={18} color={colors.textFaint} />} style={{ marginBottom: 0 }} />
            {(dests.data || []).length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingVertical: space.sm }}>
                {(dests.data || []).map((d) => {
                  const on = city === d.name;
                  return (
                    <Pressable key={idOf(d)} onPress={() => setCity(on ? null : d.name)} style={{ alignItems: 'center', width: 64 }}>
                      <Img uri={d.image || FALLBACK_IMG} style={[styles.cityImg, on && { borderColor: W.primary }]} />
                      <T v="tiny" bold color={on ? W.primary : colors.textMuted} lines={1}>
                        {d.name}
                      </T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <VendorCard vendor={item} width={col} />}
        ListEmptyComponent={
          vendors.loading ? (
            <Loading full={false} label="Fetching vendors..." />
          ) : vendors.error ? (
            <ErrorView message={vendors.error} onRetry={vendors.reload} />
          ) : (
            <Empty
              title="No vendors found"
              message={`We couldn't find any ${category} matching your criteria.`}
              icon={<Inbox size={28} color={W.primary} />}
              action={search || city ? 'Clear filters' : undefined}
              onAction={() => {
                setSearch('');
                setCity(null);
              }}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cat: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, padding: space.lg, minHeight: 110, overflow: 'hidden', ...shadow },
  catImg: { width: 84, height: 84, borderRadius: 42, borderWidth: 3, borderColor: colors.white },
  cityImg: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: 'transparent', marginBottom: 4 },
});

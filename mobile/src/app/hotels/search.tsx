import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { ArrowLeft, LocateFixed, Search, SlidersHorizontal, X } from 'lucide-react-native';
import PropertyCard from '@/components/PropertyCard';
import { Button, Chip, Empty, ErrorView, Field, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { AMENITIES, hotelApi, PROPERTY_TYPES, SORTS, SUITABILITY } from '@/lib/hotelApi';
import { useApi } from '@/lib/useApi';
import { useSavedHotels } from '@/lib/useSaved';
import { colors, radius, space } from '@/theme';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

type Filters = {
  type: string[];
  minPrice: string;
  maxPrice: string;
  sort: string;
  amenities: string[];
  suitability: string;
  radius: number;
};

const EMPTY: Filters = { type: [], minPrice: '', maxPrice: '', sort: 'newest', amenities: [], suitability: '', radius: 50 };

export default function HotelSearch() {
  const params = useLocalSearchParams<{ search?: string; type?: string }>();
  const toast = useToast();
  const saved = useSavedHotels();
  const [text, setText] = useState(String(params.search || ''));
  const [query, setQuery] = useState(String(params.search || ''));
  const [filters, setFilters] = useState<Filters>({ ...EMPTY, type: params.type && params.type !== 'All' ? [String(params.type)] : [] });
  const [draft, setDraft] = useState<Filters>(filters);
  const [showFilters, setShowFilters] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  // Live search, debounced like the website.
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 450);
    return () => clearTimeout(id);
  }, [text]);

  const apiParams = useMemo(() => {
    const p: Record<string, any> = {};
    if (query) p.search = query;
    if (filters.type.length) p.type = filters.type.join(',');
    if (filters.minPrice) p.minPrice = filters.minPrice;
    if (filters.maxPrice) p.maxPrice = filters.maxPrice;
    if (filters.sort) p.sort = filters.sort;
    if (filters.amenities.length) p.amenities = filters.amenities.join(',');
    if (filters.suitability) p.suitability = filters.suitability;
    if (coords) {
      p.lat = coords.lat;
      p.lng = coords.lng;
      p.radius = filters.radius;
    }
    return p;
  }, [query, filters, coords]);

  const results = useApi(() => hotelApi.list(apiParams), [JSON.stringify(apiParams)]);

  const activeCount =
    filters.type.length + filters.amenities.length + (filters.minPrice || filters.maxPrice ? 1 : 0) + (filters.suitability ? 1 : 0) + (filters.sort !== 'newest' ? 1 : 0);

  const nearMe = async () => {
    if (coords) {
      setCoords(null);
      setFilters((f) => ({ ...f, sort: f.sort === 'distance' ? 'newest' : f.sort }));
      return;
    }
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        toast('Allow location access to find stays near you', 'error');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setFilters((f) => ({ ...f, sort: 'distance' }));
    } catch {
      toast('Could not get your location', 'error');
    } finally {
      setLocating(false);
    }
  };

  const toggleIn = (key: 'type' | 'amenities', value: string) =>
    setDraft((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value] }));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={styles.bar}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <View style={styles.input}>
          <Search size={17} color={colors.primary} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="City, hotel or area"
            accessibilityLabel="Search by city, hotel or area"
            placeholderTextColor={colors.textFaint}
            style={{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 10 }}
            autoFocus={!params.search}
            returnKeyType="search"
          />
          {text ? (
            <Pressable onPress={() => setText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={activeCount ? `Filters, ${activeCount} active` : 'Filters'}
          onPress={() => {
            setDraft(filters);
            setShowFilters(true);
          }}
          style={[styles.filterBtn, activeCount ? { backgroundColor: colors.primary } : null]}
        >
          <SlidersHorizontal size={18} color={activeCount ? colors.white : colors.primary} />
        </Pressable>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.lg, paddingBottom: space.md }}>
        <Chip label={locating ? 'Locating…' : coords ? `Near me · ${filters.radius} km` : 'Near me'} active={!!coords} onPress={nearMe} icon={<LocateFixed size={14} color={coords ? colors.white : colors.primary} />} />
        {SORTS.filter((s) => s.value !== 'distance').map((s) => (
          <Chip key={s.value} label={s.label} active={filters.sort === s.value} onPress={() => setFilters((f) => ({ ...f, sort: s.value }))} />
        ))}
      </ScrollView>

      {results.loading && !results.data ? (
        <Loading />
      ) : results.error ? (
        <ErrorView message={results.error} onRetry={results.reload} />
      ) : (
        <FlatList
          data={results.data || []}
          keyExtractor={(p) => p._id}
          contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.lg, paddingBottom: 40 }}
          ListHeaderComponent={<T v="small">{(results.data || []).length} {(results.data || []).length === 1 ? 'stay' : 'stays'} found</T>}
          refreshing={results.refreshing}
          onRefresh={results.refresh}
          renderItem={({ item }) => <PropertyCard property={item} saved={saved.isSaved(item._id)} onToggleSave={saved.toggle} />}
          ListEmptyComponent={
            <Empty
              title="No matching stays"
              message="Try changing your search or filters."
              action={activeCount || coords ? 'Clear filters' : undefined}
              onAction={() => {
                setFilters(EMPTY);
                setCoords(null);
              }}
            />
          }
        />
      )}

      <Modal visible={showFilters} animationType="slide" onRequestClose={() => setShowFilters(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
            <Row style={{ justifyContent: 'space-between', padding: space.lg }}>
              <T v="h2">Filters</T>
              <Pressable onPress={() => setShowFilters(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </Row>
            <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.sm }}>
              <T v="h3">Property type</T>
              <View style={styles.wrap}>
                {PROPERTY_TYPES.filter((t) => t !== 'All').map((t) => (
                  <Chip key={t} label={t} active={draft.type.includes(t)} onPress={() => toggleIn('type', t)} />
                ))}
              </View>
              <T v="h3" style={{ marginTop: space.md }}>
                Price per night
              </T>
              <Row>
                <Field style={{ flex: 1 }} placeholder="Min ₹" keyboardType="number-pad" value={draft.minPrice} onChangeText={(v) => setDraft((d) => ({ ...d, minPrice: v.replace(/\D/g, '') }))} />
                <Field style={{ flex: 1 }} placeholder="Max ₹" keyboardType="number-pad" value={draft.maxPrice} onChangeText={(v) => setDraft((d) => ({ ...d, maxPrice: v.replace(/\D/g, '') }))} />
              </Row>
              <T v="h3">Sort by</T>
              <View style={styles.wrap}>
                {SORTS.map((s) => (
                  <Chip key={s.value} label={s.label} active={draft.sort === s.value} onPress={() => setDraft((d) => ({ ...d, sort: s.value }))} />
                ))}
              </View>
              <T v="h3" style={{ marginTop: space.md }}>
                Suitable for
              </T>
              <View style={styles.wrap}>
                {SUITABILITY.map((s) => (
                  <Chip key={s} label={s} active={draft.suitability === s} onPress={() => setDraft((d) => ({ ...d, suitability: d.suitability === s ? '' : s }))} />
                ))}
              </View>
              <T v="h3" style={{ marginTop: space.md }}>
                Amenities
              </T>
              <View style={styles.wrap}>
                {AMENITIES.map((a) => (
                  <Chip key={a} label={a} active={draft.amenities.includes(a)} onPress={() => toggleIn('amenities', a)} />
                ))}
              </View>
              {coords ? (
                <>
                  <T v="h3" style={{ marginTop: space.md }}>
                    Distance
                  </T>
                  <View style={styles.wrap}>
                    {[5, 10, 25, 50, 100].map((r) => (
                      <Chip key={r} label={`${r} km`} active={draft.radius === r} onPress={() => setDraft((d) => ({ ...d, radius: r }))} />
                    ))}
                  </View>
                </>
              ) : null}
            </ScrollView>
            <Row style={{ padding: space.lg, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Button title="Reset" variant="outline" style={{ flex: 1 }} onPress={() => setDraft({ ...EMPTY, radius: draft.radius })} />
              <Button
                title="Show results"
                style={{ flex: 2 }}
                onPress={() => {
                  setFilters(draft);
                  setShowFilters(false);
                }}
              />
            </Row>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border },
  filterBtn: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

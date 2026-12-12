import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Building, BedDouble, Building2, Home as HomeIcon, Hotel, LayoutGrid, Palmtree, Search, Tag, Wallet } from 'lucide-react-native';
import { Header, Loading, ErrorView, Empty, Row, SectionTitle, T, Chip } from '@/components/ui';
import PropertyCard from '@/components/PropertyCard';
import { useToast } from '@/components/toast';
import { hotelApi, Offer } from '@/lib/hotelApi';
import { useApi } from '@/lib/useApi';
import { useSavedHotels } from '@/lib/useSaved';
import { walletApi } from '@/lib/walletApi';
import { AppTabBar } from '@/components/home/SuperTabBar';
import { colors, radius, rupees, shadow, space } from '@/theme';

const TYPES = [
  { id: 'All', icon: LayoutGrid },
  { id: 'Hotel', icon: Building2 },
  { id: 'Villa', icon: HomeIcon },
  { id: 'Resort', icon: Palmtree },
  { id: 'Homestay', icon: Hotel },
  { id: 'Hostel', icon: Building },
  { id: 'PG', icon: BedDouble },
];

export default function HotelsHome() {
  const [type, setType] = useState('All');
  const toast = useToast();
  const saved = useSavedHotels();
  const feed = useApi(() => hotelApi.list(type !== 'All' ? { type } : {}), [type]);
  const offers = useApi(() => hotelApi.offers().catch(() => [] as Offer[]));
  const wallet = useApi(() => walletApi.wallet('user').catch(() => null));

  const header = (
    <View>
      <View style={styles.searchPanel}>
        <T v="h2" color={colors.primaryDark}>Find a place to stay</T>
        <Pressable accessibilityRole="button" onPress={() => router.push('/hotels/search')} style={styles.search}>
          <Search size={18} color={colors.primary} />
          <T v="small" style={{ flex: 1 }}>Search city, hotel or area</T>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: space.md }}>
        {TYPES.map(({ id, icon: Icon }) => (
          <Chip key={id} label={id} active={type === id} onPress={() => setType(id)} icon={<Icon size={14} color={type === id ? colors.white : colors.primary} />} />
        ))}
      </ScrollView>

      {offers.data?.length ? (
        <>
          <SectionTitle title="Exclusive offers" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
            {offers.data.map((o) => (
              <Pressable
                key={o._id}
                style={styles.offer}
                onPress={async () => {
                  await Clipboard.setStringAsync(o.code);
                  toast(`Code ${o.code} copied!`, 'success');
                }}
              >
                <Row gap={6}>
                  <Tag size={14} color={colors.accent} />
                  <T v="tiny" bold color={colors.accent}>
                    {o.code}
                  </T>
                </Row>
                <T bold lines={1}>
                  {o.title || (o.discountType === 'percentage' ? `${o.discountValue}% off` : `${rupees(o.discountValue)} off`)}
                </T>
                <T v="tiny" lines={2}>
                  {o.subtitle || o.description || (o.minBookingAmount ? `On bookings above ${rupees(o.minBookingAmount)}` : 'Tap to copy the code')}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}
      <SectionTitle title={type === 'All' ? 'Stays for you' : `${type}s`} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Hotels & Stays"
        right={
          <Pressable onPress={() => router.push('/(tabs)/wallet')} style={styles.wallet}>
            <Wallet size={16} color={colors.primary} />
            <T v="small" bold color={colors.primary}>
              {rupees(wallet.data?.balance || 0)}
            </T>
          </Pressable>
        }
      />
      {feed.loading && !feed.data ? (
        <View style={{ padding: space.lg }}>
          {header}
          <Loading full={false} />
        </View>
      ) : feed.error ? (
        <ErrorView message={feed.error} onRetry={feed.reload} />
      ) : (
        <FlatList
          data={feed.data || []}
          keyExtractor={(p) => p._id}
          contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }}
          ListHeaderComponent={header}
          refreshing={feed.refreshing}
          onRefresh={() => {
            feed.refresh();
            saved.reload();
          }}
          renderItem={({ item }) => <PropertyCard property={item} saved={saved.isSaved(item._id)} onToggleSave={saved.toggle} />}
          ListEmptyComponent={<Empty title="No stays found" message="Try another category or search." />}
        />
      )}
      <AppTabBar active="Hotels" />
    </View>
  );
}

const styles = StyleSheet.create({
  searchPanel: { backgroundColor: colors.primarySoft, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: colors.border },
  offer: { width: 220, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, gap: 4, borderWidth: 1, borderColor: '#FDE68A', ...shadow },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
});

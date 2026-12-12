import React from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';
import PropertyCard from '@/components/PropertyCard';
import { Empty, ErrorView, Header, Loading } from '@/components/ui';
import { hotelApi } from '@/lib/hotelApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function SavedStays() {
  const q = useApi(() => hotelApi.saved());
  const items = (q.data || []).filter((h: any) => h && typeof h === 'object');

  const remove = async (id: string) => {
    q.setData((cur) => (cur || []).filter((h: any) => String(h._id) !== id));
    try {
      await hotelApi.toggleSaved(id);
    } catch {
      q.reload();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Saved stays" />
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p: any) => p._id}
          contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item }) => <PropertyCard property={item} saved onToggleSave={remove} />}
          ListEmptyComponent={
            <Empty
              title="No saved stays"
              message="Tap the heart on any stay to save it here."
              icon={<Heart size={28} color={colors.primary} />}
              action="Explore stays"
              onAction={() => router.push('/hotels')}
            />
          }
        />
      )}
    </View>
  );
}

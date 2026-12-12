import React, { useCallback, useState } from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { Empty, ErrorView, Header, Loading } from '@/components/ui';
import { DestinationCard, W, idOf } from '@/components/wedding/kit';
import { errorMessage } from '@/lib/api';
import { wedding, weddingFavs } from '@/lib/weddingApi';
import { space } from '@/theme';

/** Saved destinations live on the device, like the website's localStorage list. */
export default function SavedDestinations() {
  const { width } = useWindowDimensions();
  const [list, setList] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const favs = await weddingFavs.get();
      if (!favs.length) return setList([]);
      const all = await wedding.destinations();
      setList(all.filter((d) => favs.includes(idOf(d))));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const unsave = async (id: string) => {
    await weddingFavs.toggle(id);
    setList((l) => (l || []).filter((d) => idOf(d) !== id));
  };
  const col = (width - space.lg * 2 - space.md) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Saved destinations" subtitle="Your dream wedding locations" />
      {error ? (
        <ErrorView message={error} onRetry={load} />
      ) : list === null ? (
        <Loading />
      ) : (
        <FlatList
          data={list}
          numColumns={2}
          keyExtractor={(d) => idOf(d)}
          columnWrapperStyle={{ gap: space.md }}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          renderItem={({ item }) => <DestinationCard destination={item} width={col} saved onToggleSave={() => unsave(idOf(item))} />}
          ListEmptyComponent={
            <Empty
              title="No destinations saved yet"
              message="Tap the heart on a destination to save it here."
              icon={<Heart size={28} color={W.primary} />}
              action="Explore destinations"
              onAction={() => router.push('/wedding/destinations')}
            />
          }
        />
      )}
    </View>
  );
}

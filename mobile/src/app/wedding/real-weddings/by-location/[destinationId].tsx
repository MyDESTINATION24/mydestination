import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { IndianRupee, MapPin, Users } from 'lucide-react-native';
import { Card, Empty, ErrorView, Header, Img, Loading, Row, T } from '@/components/ui';
import { FALLBACK_IMG, W, idOf } from '@/components/wedding/kit';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

/** Real weddings for one destination (matched by destinationId or location name, as on the website). */
export default function RealWeddingsByLocation() {
  const { destinationId } = useLocalSearchParams<{ destinationId: string }>();
  const key = String(destinationId || '').toLowerCase();
  const data = useApi(
    () => wedding.realWeddings().then((l) => l.filter((w) => String(w.destinationId || '').toLowerCase() === key || String(w.location || '').toLowerCase() === key)),
    [key],
  );
  const name = data.data?.[0]?.location || destinationId;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="A legacy of love" subtitle={`Wedding stories from ${name}`} />
      {data.loading ? (
        <Loading />
      ) : data.error ? (
        <ErrorView message={data.error} onRetry={data.reload} />
      ) : (
        <FlatList
          data={data.data || []}
          keyExtractor={(w) => idOf(w)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={data.refreshing}
          onRefresh={data.refresh}
          renderItem={({ item: w }) => (
            <Card padded={false} style={{ overflow: 'hidden' }} onPress={() => router.push(`/wedding/real-weddings/gallery/${idOf(w)}`)}>
              <Img uri={w.coverImage || w.photos?.[0] || FALLBACK_IMG} style={styles.cover} />
              <View style={{ padding: space.md, gap: 4 }}>
                <T v="h3">{w.coupleName}</T>
                <Row gap={12} style={{ flexWrap: 'wrap' }}>
                  {w.location ? (
                    <Row gap={4}>
                      <MapPin size={13} color={colors.textFaint} />
                      <T v="small">{w.location}</T>
                    </Row>
                  ) : null}
                  {w.guests ? (
                    <Row gap={4}>
                      <Users size={13} color={colors.textFaint} />
                      <T v="small">{w.guests} guests</T>
                    </Row>
                  ) : null}
                  {w.budgetMin || w.budgetMax ? (
                    <Row gap={4}>
                      <IndianRupee size={13} color={colors.textFaint} />
                      <T v="small">
                        {w.budgetMin} - {w.budgetMax}
                      </T>
                    </Row>
                  ) : null}
                </Row>
              </View>
            </Card>
          )}
          ListEmptyComponent={
            <Empty
              title="No stories here yet"
              message="No real wedding stories found for this location yet. Stay tuned!"
              action="Explore other destinations"
              onAction={() => router.push('/wedding/destinations')}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { height: 190 },
});

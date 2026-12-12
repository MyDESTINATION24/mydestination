import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Heart, Share2 } from 'lucide-react-native';
import { Card, Empty, ErrorView, Header, Img, Loading, Row, Screen, T } from '@/components/ui';
import { Lightbox, W, WButton, idOf } from '@/components/wedding/kit';
import { SITE_URL } from '@/lib/config';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

/** One real wedding's photo story (RealWeddingGalleryPage), in the same 7-tile mosaic rhythm. */
export default function RealWeddingGallery() {
  const { weddingId } = useLocalSearchParams<{ weddingId: string }>();
  const { width } = useWindowDimensions();
  const data = useApi(() => wedding.realWeddings().then((l) => l.find((w) => idOf(w) === String(weddingId)) || null), [weddingId]);
  const [liked, setLiked] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  if (data.loading) return <Loading />;
  const w = data.data;
  if (data.error || !w) {
    return (
      <View style={{ flex: 1, backgroundColor: W.soft }}>
        <Header title="Real wedding" />
        {data.error ? <ErrorView message={data.error} onRetry={data.reload} /> : <Empty title="Wedding not found" action="Go back" onAction={() => (router.canGoBack() ? router.back() : router.replace('/wedding'))} />}
      </View>
    );
  }
  const place = w.locationName || w.location || w.destination?.name || 'Destination';
  const photos: string[] = Array.isArray(w.photos) && w.photos.length ? w.photos : w.coverImage ? [w.coverImage] : [];
  const gap = space.sm;
  const unit = (width - space.lg * 2 - gap) / 2;

  // Pattern per 7 photos: tall+two small stacked, one wide, two small, one wide.
  const rows: React.ReactNode[] = [];
  for (let i = 0; i < photos.length; ) {
    const k = i % 7;
    const tile = (idx: number, style: object) => (
      <Pressable key={idx} onPress={() => setLightbox(idx)} style={[{ borderRadius: radius.lg, overflow: 'hidden' }, style]}>
        <Img uri={photos[idx]} style={{ width: '100%', height: '100%' }} />
      </Pressable>
    );
    if (k === 0 && i + 2 < photos.length) {
      rows.push(
        <Row key={i} gap={gap} style={{ alignItems: 'stretch' }}>
          {tile(i, { width: unit, height: unit * 1.6 + gap })}
          <View style={{ gap }}>
            {tile(i + 1, { width: unit, height: unit * 0.8 })}
            {tile(i + 2, { width: unit, height: unit * 0.8 })}
          </View>
        </Row>,
      );
      i += 3;
    } else if ((k === 3 || k === 6) || i + 1 >= photos.length) {
      rows.push(tile(i, { width: '100%', height: unit * 0.9 }));
      i += 1;
    } else {
      rows.push(
        <Row key={i} gap={gap}>
          {tile(i, { width: unit, height: unit * 0.8 })}
          {tile(i + 1, { width: unit, height: unit * 0.8 })}
        </Row>,
      );
      i += 2;
    }
  }

  const share = () =>
    Share.share({ message: `Check out ${w.coupleName}'s beautiful wedding gallery at ${place}! ${SITE_URL}/wedding/real-weddings/gallery/${idOf(w)}` }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header
        title={w.coupleName}
        subtitle={`${place} wedding`}
        right={
          <Row gap={14} style={{ paddingRight: 6 }}>
            <Pressable onPress={() => setLiked(!liked)} hitSlop={8} accessibilityLabel="Like">
              <Heart size={22} color={liked ? '#E72365' : colors.text} fill={liked ? '#E72365' : 'transparent'} />
            </Pressable>
            <Pressable onPress={share} hitSlop={8} accessibilityLabel="Share">
              <Share2 size={22} color={colors.text} />
            </Pressable>
          </Row>
        }
      />
      <Screen style={{ backgroundColor: W.soft }} refreshing={data.refreshing} onRefresh={data.refresh}>
        <View style={{ alignItems: 'center', marginBottom: space.lg }}>
          <View style={styles.pill}>
            <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
              A love story captured
            </T>
          </View>
          <T v="h2" center>
            Memories from the {place} celebration
          </T>
          <Row gap={12} style={{ marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {w.guests ? <T v="small" style={{ fontStyle: 'italic' }}>{w.guests} guests witnessed</T> : null}
            {w.budgetMin || w.budgetMax ? (
              <T v="small" style={{ fontStyle: 'italic' }}>
                {w.budgetMin} - {w.budgetMax} budget
              </T>
            ) : null}
          </Row>
        </View>

        {photos.length ? <View style={{ gap }}>{rows}</View> : <Empty title="No photos yet" />}

        <Card style={{ marginTop: space.xl, alignItems: 'center' }}>
          <T v="h3" center>
            Inspired by this wedding?
          </T>
          <T v="small" center style={{ marginTop: 4, marginBottom: space.md }}>
            Let us help you plan your dream destination wedding. We handle venues to vendors while you focus on making memories.
          </T>
          <WButton title="Plan your wedding" style={{ alignSelf: 'stretch' }} onPress={() => router.push({ pathname: '/wedding/enquiry', params: { destination: w.location || place } })} />
          <WButton title="Contact a planner" variant="secondary" style={{ alignSelf: 'stretch', marginTop: space.sm }} onPress={() => router.push('/wedding/planners')} />
        </Card>
      </Screen>
      <Lightbox images={photos} index={lightbox} onClose={() => setLightbox(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { backgroundColor: W.blush, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5, marginBottom: space.sm },
});

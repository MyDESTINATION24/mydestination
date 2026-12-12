import React, { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Briefcase, MapPin, Star } from 'lucide-react-native';
import { Empty, ErrorView, Header, Img, Loading, Row, Screen, T } from '@/components/ui';
import { Lightbox, ReviewCard, W, WButton, WSection } from '@/components/wedding/kit';
import { QuoteSheet } from '@/components/wedding/forms';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

export default function PlannerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const data = useApi(async () => {
    const p = await wedding.vendor(id);
    const planner = p?.data && !p?.name ? p.data : p;
    const reviews = await wedding.reviews(id).catch(() => []);
    return { planner, reviews };
  }, [id]);
  const [quote, setQuote] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);

  if (data.loading) return <Loading />;
  if (data.error || !data.data?.planner) {
    return (
      <View style={{ flex: 1, backgroundColor: W.soft }}>
        <Header title="Planner" />
        {data.error ? <ErrorView message={data.error} onRetry={data.reload} /> : <Empty title="Planner not found" action="Back to planners" onAction={() => router.replace('/wedding/planners')} />}
      </View>
    );
  }
  const { planner: p, reviews } = data.data;
  const portfolio: string[] = Array.isArray(p.portfolio) ? p.portfolio : [];
  const tile = (width - space.lg * 2 - space.sm) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title={p.name} subtitle={p.category} />
      <Screen
        style={{ backgroundColor: W.soft }}
        refreshing={data.refreshing}
        onRefresh={data.refresh}
        footer={<WButton title="Request proposal" onPress={() => setQuote(true)} />}
      >
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Img uri={p.avatar || p.images?.[0] || `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(p.name || 'planner')}`} style={styles.avatar} />
          <T v="h1" center>
            {p.name}
          </T>
          <T v="tiny" bold style={{ textTransform: 'uppercase', letterSpacing: 1.5 }}>
            {p.category}
          </T>
          <Row gap={14} style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            <Row gap={4}>
              <Star size={16} color={W.primary} fill={W.primary} />
              <T bold>{p.rating || '5.0'}</T>
              <T v="small">({reviews.length} reviews)</T>
            </Row>
            <Row gap={4}>
              <Briefcase size={14} color={colors.textMuted} />
              <T v="small">{p.experience || '5+'} years</T>
            </Row>
            <Row gap={4}>
              <MapPin size={14} color={colors.textMuted} />
              <T v="small">{p.location || 'Multiple cities'}</T>
            </Row>
          </Row>
          <T v="small" center style={{ marginTop: space.sm, lineHeight: 20 }}>
            {p.about || 'Premium wedding planner dedicated to making your dream wedding a reality.'}
          </T>
        </View>

        {portfolio.length ? (
          <WSection title="Portfolio">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {portfolio.map((img, i) => (
                <Pressable key={`${i}-${img}`} onPress={() => setLightbox(i)}>
                  <Img uri={img} style={{ width: tile, height: tile * 0.75, borderRadius: radius.md }} />
                </Pressable>
              ))}
            </View>
          </WSection>
        ) : null}

        {reviews.length ? (
          <WSection title="Reviews">
            <View style={styles.box}>
              {reviews.map((r: any, i: number) => (
                <ReviewCard key={r._id || i} review={r} />
              ))}
            </View>
          </WSection>
        ) : null}
      </Screen>
      <QuoteSheet visible={quote} onClose={() => setQuote(false)} name={p.name} targetId={String(p._id || id)} targetType="Vendor" />
      <Lightbox images={portfolio} index={lightbox} onClose={() => setLightbox(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 112, height: 112, borderRadius: 56, borderWidth: 4, borderColor: colors.white },
  box: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: space.lg },
});

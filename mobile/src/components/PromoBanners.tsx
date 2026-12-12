import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Img } from './ui';
import { openLink } from '@/lib/links';
import { colors, radius } from '@/theme';

export type Banner = { _id?: string; title?: string; image: string; link?: string; isAd?: boolean };

/** CMS promo banners (App Services -> Banners), auto-advancing every 4 s. */
export default function PromoBanners({ banners, height = 110, inset = 16 }: { banners: Banner[]; height?: number; inset?: number }) {
  const { width } = useWindowDimensions();
  const itemWidth = width - inset * 2;
  const ref = useRef<FlatList<Banner>>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length < 2) return;
    const id = setInterval(() => {
      setIndex((i) => {
        const next = (i + 1) % banners.length;
        ref.current?.scrollToOffset({ offset: next * (itemWidth + 10), animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(id);
  }, [banners.length, itemWidth]);

  if (!banners.length) return null;
  return (
    <View>
      <FlatList
        ref={ref}
        horizontal
        data={banners}
        keyExtractor={(b, i) => b._id || String(i)}
        showsHorizontalScrollIndicator={false}
        snapToInterval={itemWidth + 10}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: inset, gap: 10 }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (itemWidth + 10)))}
        renderItem={({ item }) => (
          <Pressable onPress={() => openLink(item.link)} disabled={!item.link}>
            <View style={[styles.item, { width: itemWidth, height }]}>
              <Img uri={item.image} style={StyleSheet.absoluteFill} />
              {item.isAd ? (
                <View style={styles.ad}>
                  <Text style={styles.adText}>Ad</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        )}
      />
      {banners.length > 1 ? (
        <View style={styles.dots}>
          {banners.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primarySoft },
  ad: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  adText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 16, backgroundColor: colors.primary },
});

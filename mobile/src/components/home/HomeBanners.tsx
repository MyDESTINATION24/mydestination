import React, { memo, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Img, T } from '@/components/ui';
import type { Banner } from '@/components/PromoBanners';

/**
 * Home promo strip as on the website (app/shared/components/PromoBanners.jsx):
 * one full-width 4:1 banner at a time, white dots on the image, "Ad" tag
 * top-left, auto-advancing every 4 s.
 */
export default memo(function HomeBanners({ banners, width, onOpen }: { banners: Banner[]; width: number; onOpen: (b: Banner) => void }) {
  const ref = useRef<FlatList<Banner>>(null);
  const [index, setIndex] = useState(0);
  const height = Math.round(width / 4);

  useEffect(() => {
    if (banners.length < 2) return;
    const id = setInterval(() => {
      setIndex((i) => {
        const next = (i + 1) % banners.length;
        ref.current?.scrollToOffset({ offset: next * width, animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(id);
  }, [banners.length, width]);

  if (!banners.length || width <= 0) return null;
  return (
    <View style={[styles.frame, { width, height }]}>
      <FlatList
        ref={ref}
        horizontal
        pagingEnabled
        data={banners}
        keyExtractor={(b, i) => b._id || String(i)}
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialNumToRender={2}
        windowSize={3}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <Pressable onPress={() => onOpen(item)} disabled={!item.link} style={{ width, height }}>
            <Img uri={item.image} style={StyleSheet.absoluteFill} />
            {item.isAd ? (
              <View style={styles.ad}>
                <T style={styles.adText}>AD</T>
              </View>
            ) : null}
          </Pressable>
        )}
      />
      {banners.length > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {banners.map((_, i) => (
            <View key={i} style={[styles.dot, i === index ? styles.dotOn : null]} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  frame: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.05)',
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  ad: { position: 'absolute', left: 8, top: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  adText: { color: '#fff', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 6, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', opacity: 0.6 },
  dotOn: { width: 16, opacity: 1 },
});

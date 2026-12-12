import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, ScrollView, ScrollViewInstance, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight } from 'lucide-react-native';
import { Img, T } from '@/components/ui';
import { storage } from '@/lib/storage';

/**
 * Phone service deck from the website home (SuperAppDashboard.jsx → SwipeDeck):
 * three cards fanned like a hand, fling the top one left/right to send it to the
 * back (the deck loops), tap it to open, tap a thumbnail below to jump to it.
 * All motion runs on the native driver (transforms + opacity only).
 */
export type DeckService = {
  id: string;
  title: string;
  description?: string;
  /** Remote URL, or a bundled image from require() (a number on native, an object on web). */
  image?: string | number | object | null;
  imagePos?: 'top' | 'center' | 'bottom';
  ctaText?: string;
  /** Website path the card opens. */
  path?: string;
  color: string; // theme text colour (e.g. rose-600)
  chip: [string, string]; // theme gradient
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
};

const CARD_H = 298;
const STEP_Y = 20;
const FAN = ['0deg', '-4deg', '4deg'];
const VISIBLE = 3;
const SWIPE_DIST = 100;
const SWIPE_VEL = 0.5;
const NUDGE_KEY = 'svcDeckNudgeSeen';
const DEAL_TILT = ['-7deg', '6deg', '-4deg'];

const imgPosition = (p?: string) => (p === 'bottom' ? 'bottom' : p === 'top' ? 'top' : 'center');

type CardProps = {
  service: DeckService;
  depth: number;
  isTop: boolean;
  locked: boolean;
  dealIndex: number | null;
  nudge: boolean;
  screenW: number;
  onThrown: () => void;
  onOpen: () => void;
};

const DeckCard = memo(function DeckCard({ service, depth, isTop, locked, dealIndex, nudge, screenW, onThrown, onOpen }: CardProps) {
  const x = useRef(new Animated.Value(0)).current;
  const d = useRef(new Animated.Value(depth)).current;
  // entrance: 0 → 1 (dealt in from below, or a plain fade for cards joining the back)
  const enter = useRef(new Animated.Value(0)).current;
  const throwing = useRef(false);

  useEffect(() => {
    const delay = dealIndex == null ? 0 : 250 + dealIndex * 160;
    Animated.spring(enter, { toValue: 1, delay, stiffness: 170, damping: 15, mass: 0.9, useNativeDriver: true }).start();
    // run once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    Animated.spring(d, { toValue: depth, stiffness: 260, damping: 26, useNativeDriver: true }).start();
    if (!isTop) {
      x.setValue(0);
      throwing.current = false;
    }
  }, [depth, isTop, d, x]);

  const throwCard = useCallback(
    (dir: number) => {
      if (throwing.current) return;
      throwing.current = true;
      Animated.timing(x, { toValue: dir * (screenW + 120), duration: 280, easing: Easing.bezier(0.4, 0, 1, 1), useNativeDriver: true }).start(() => onThrown());
    },
    [x, screenW, onThrown],
  );

  // one-time "you can swipe this" wiggle, after the deal-in
  useEffect(() => {
    if (!isTop || !nudge) return;
    const t = setTimeout(() => {
      Animated.sequence([
        Animated.timing(x, { toValue: -36, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(x, { toValue: 0, stiffness: 300, damping: 14, useNativeDriver: true }),
      ]).start();
    }, 1900);
    return () => clearTimeout(t);
  }, [isTop, nudge, x]);

  // One handler for tap and swipe (a nested Pressable would keep the touch on web):
  // barely moved = tap (open), horizontal = swipe, vertical = handed back to the page scroll.
  const swiping = useRef(false);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => isTop,
        onMoveShouldSetPanResponderCapture: (_e, g) => isTop && !locked && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderGrant: () => {
          swiping.current = false;
        },
        onPanResponderMove: (_e, g) => {
          if (locked) return;
          if (!swiping.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2) swiping.current = true;
          if (swiping.current) x.setValue(g.dx);
        },
        // Let the ScrollView take over vertical drags; keep the touch once a swipe has started.
        onPanResponderTerminationRequest: () => !swiping.current,
        onPanResponderRelease: (_e, g) => {
          const moved = Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8;
          if (!moved && !swiping.current) return onOpen();
          if (!locked && (Math.abs(g.dx) > SWIPE_DIST || (swiping.current && Math.abs(g.vx) > SWIPE_VEL))) throwCard(Math.sign(g.dx || g.vx) || 1);
          else Animated.spring(x, { toValue: 0, stiffness: 400, damping: 30, useNativeDriver: true }).start();
          swiping.current = false;
        },
        onPanResponderTerminate: () => {
          swiping.current = false;
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [isTop, locked, x, throwCard, onOpen],
  );

  const rotateDrag = x.interpolate({ inputRange: [-220, 220], outputRange: ['-12deg', '12deg'], extrapolate: 'clamp' });
  const fade = x.interpolate({ inputRange: [-300, -140, 0, 140, 300], outputRange: [0, 1, 1, 1, 0], extrapolate: 'clamp' });
  const scale = d.interpolate({ inputRange: [0, 2], outputRange: [1, 0.88] });
  const ty = d.interpolate({ inputRange: [0, 2], outputRange: [0, STEP_Y * 2] });
  const fan = d.interpolate({ inputRange: [0, 1, 2], outputRange: FAN });
  const dealt = dealIndex != null;
  const enterY = enter.interpolate({ inputRange: [0, 1], outputRange: [dealt ? 320 : 10, 0] });
  const enterScale = enter.interpolate({ inputRange: [0, 1], outputRange: [dealt ? 0.86 : 0.92, 1] });
  const enterRot = enter.interpolate({ inputRange: [0, 1], outputRange: [dealt ? DEAL_TILT[depth] || '0deg' : '0deg', '0deg'] });
  const enterOpacity = enter.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] });

  const { Icon } = service;
  return (
    <Animated.View
      {...(isTop ? pan.panHandlers : {})}
      pointerEvents={isTop ? 'auto' : 'none'}
      style={[
        styles.slot,
        { zIndex: VISIBLE - depth, opacity: isTop ? fade : 1 },
        { transform: [{ translateX: x }, { rotate: rotateDrag }, { translateY: ty }, { scale }, { rotate: fan }] },
      ]}
    >
      <Animated.View style={{ flex: 1, opacity: enterOpacity, transform: [{ translateY: enterY }, { scale: enterScale }, { rotate: enterRot }] }}>
        <View style={styles.card} accessibilityRole="button" accessibilityLabel={service.title} accessibilityHint="Opens this service. Swipe left or right for the next one." onAccessibilityTap={isTop ? onOpen : undefined}>
          <View style={styles.imageWrap}>
            {service.image ? (
              <Img uri={typeof service.image === 'string' ? service.image : undefined} local={typeof service.image === 'string' ? undefined : (service.image as any)} style={StyleSheet.absoluteFill} position={imgPosition(service.imagePos)} />
            ) : (
              <LinearGradient colors={service.chip} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { opacity: 0.8 }]} />
            )}
            {/* image melts into the white card body */}
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.8)', '#FFFFFF']} locations={[0, 0.5, 1]} style={styles.melt} />
            <View style={styles.pill}>
              <T style={[styles.pillText, { color: service.color }]}>{(service.ctaText || 'Explore').toUpperCase()}</T>
              <ChevronRight size={14} color={service.color} strokeWidth={2.5} />
            </View>
          </View>
          <View style={styles.body}>
            <T style={styles.title} lines={1}>
              {service.title}
            </T>
            <View style={styles.rule} />
            <View style={styles.descRow}>
              <View style={styles.iconChip}>
                <LinearGradient colors={service.chip} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { opacity: 0.14, borderRadius: 12 }]} />
                <Icon size={16} color={service.color} />
              </View>
              <T style={styles.desc} lines={2}>
                {service.description || ''}
              </T>
            </View>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
});

export default function SwipeDeck({ services, onOpen }: { services: DeckService[]; onOpen: (s: DeckService) => void }) {
  const { width } = useWindowDimensions();
  const [order, setOrder] = useState(() => services.map((_, i) => i));
  const [dealing, setDealing] = useState(true);
  const [nudge, setNudge] = useState(false);
  const strip = useRef<ScrollViewInstance>(null);
  const thumbX = useRef<number[]>([]);
  const stripW = useRef(0);

  // CMS data arrives after first paint: restart the deck when the list changes.
  const idsKey = services.map((s) => s.id).join('|');
  useEffect(() => {
    setOrder(services.map((_, i) => i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  useEffect(() => {
    const t = setTimeout(() => setDealing(false), (0.25 + VISIBLE * 0.16 + 0.9) * 1000);
    storage.get(NUDGE_KEY).then((seen) => {
      if (!seen) {
        setNudge(true);
        storage.set(NUDGE_KEY, '1');
      }
    });
    return () => clearTimeout(t);
  }, []);

  const active = order[0] ?? 0;
  // keep the active thumbnail centred
  useEffect(() => {
    const x = thumbX.current[active];
    if (x == null) return;
    strip.current?.scrollTo({ x: Math.max(0, x + 28 - stripW.current / 2), animated: true });
  }, [active]);

  const advance = useCallback(() => {
    setNudge(false);
    setOrder((o) => [...o.slice(1), o[0]]);
  }, []);
  const jumpTo = (idx: number) => {
    setNudge(false);
    setOrder(services.map((_, i) => (idx + i) % services.length));
  };

  if (!services.length) return null;
  const single = services.length === 1;
  const visible = order.slice(0, VISIBLE);

  return (
    <View>
      <View style={{ marginHorizontal: 12, marginTop: 12, height: CARD_H + STEP_Y * (Math.min(services.length, VISIBLE) - 1) + 8 }}>
        {[...visible].reverse().map((idx) => {
          const depth = visible.indexOf(idx);
          const s = services[idx];
          return (
            <DeckCard
              key={s.id}
              service={s}
              depth={depth}
              isTop={depth === 0}
              locked={single}
              dealIndex={dealing ? visible.length - 1 - depth : null}
              nudge={nudge && !single && depth === 0}
              screenW={width}
              onThrown={advance}
              onOpen={() => onOpen(s)}
            />
          );
        })}
      </View>

      {!single ? (
        <ScrollView
          ref={strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => (stripW.current = e.nativeEvent.layout.width)}
          contentContainerStyle={styles.strip}
          style={{ marginTop: 8 }}
        >
          {services.map((s, i) => {
            const on = i === active;
            return (
              <Pressable
                key={s.id}
                onPress={() => jumpTo(i)}
                onLayout={(e) => (thumbX.current[i] = e.nativeEvent.layout.x)}
                style={styles.thumb}
                accessibilityLabel={`Show ${s.title}`}
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.ring, on ? { borderColor: s.color, borderWidth: 2, padding: 2, transform: [{ scale: 1.08 }] } : styles.ringIdle]}>
                  <View style={[styles.thumbCircle, !on && styles.thumbIdle, on && styles.thumbOnShadow]}>
                    {s.image ? (
                      <Img uri={typeof s.image === 'string' ? s.image : undefined} local={typeof s.image === 'string' ? undefined : (s.image as any)} style={StyleSheet.absoluteFill} position={imgPosition(s.imagePos)} />
                    ) : (
                      <LinearGradient colors={s.chip} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                        <s.Icon size={20} color="#fff" />
                      </LinearGradient>
                    )}
                  </View>
                </View>
                <T style={[styles.thumbLabel, { color: on ? s.color : '#94A3B8' }]} lines={1}>
                  {s.title}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, right: 0, top: 0, height: CARD_H },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(243,244,246,0.6)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 15 },
    elevation: 6,
  },
  imageWrap: { height: 152, overflow: 'hidden' },
  melt: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 96 },
  pill: {
    position: 'absolute',
    right: 16,
    top: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.05)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  pillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  body: { flex: 1, paddingHorizontal: 24, paddingBottom: 20, paddingTop: 4 },
  title: { fontSize: 24, fontFamily: 'Inter_900Black', color: '#1E293B', letterSpacing: -0.6, marginBottom: 12 },
  rule: { height: 1, backgroundColor: '#F1F5F9', marginBottom: 12 },
  descRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconChip: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  desc: { flex: 1, fontSize: 14, fontWeight: '500', color: '#64748B', lineHeight: 22 },
  strip: { paddingHorizontal: 12, paddingVertical: 4, gap: 14, minWidth: '100%', justifyContent: 'center' },
  thumb: { width: 56, alignItems: 'center', gap: 4 },
  ring: { borderRadius: 999 },
  // website: ring-1 ring-slate-200 with a 2px offset when not selected
  ringIdle: { borderWidth: 1, padding: 3, borderColor: '#E2E8F0' },
  thumbCircle: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: '#E2E8F0' },
  thumbIdle: { opacity: 0.65 },
  thumbOnShadow: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  thumbLabel: { width: '100%', fontSize: 10, fontWeight: '700', textAlign: 'center' },
});

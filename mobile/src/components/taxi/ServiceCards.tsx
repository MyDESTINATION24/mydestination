import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { ChevronRight } from 'lucide-react-native';
import { T } from '../ui';

/**
 * The website's "Book your travel" cards (taxi/user/pages/Home.jsx): badge,
 * subtitle, title and a 3D illustration in the corner. Rental and Outstation
 * are app extras and use the website's vehicle icons.
 */
export type ServiceKey = 'ride' | 'pooling' | 'bus' | 'parcel' | 'yatra' | 'trek' | 'airways' | 'ev' | 'rental' | 'intercity';

type Tone = 'emerald' | 'amber' | 'indigo' | 'blue';
const TONES: Record<Tone, { bg: string; fg: string; dot: string; border: string }> = {
  emerald: { bg: '#ECFDF5', fg: '#059669', dot: '#10B981', border: '#D1FAE5' },
  amber: { bg: '#FFFBEB', fg: '#D97706', dot: '#F59E0B', border: '#FEF3C7' },
  indigo: { bg: '#EEF2FF', fg: '#4F46E5', dot: '#6366F1', border: '#E0E7FF' },
  blue: { bg: '#EFF6FF', fg: '#2563EB', dot: '#3B82F6', border: '#DBEAFE' },
};

export const SERVICE_CARDS: { key: ServiceKey; badge: string; tone: Tone; sub: string; title: string; image?: number; to: string }[] = [
  { key: 'ride', badge: 'Upto 20% Off', tone: 'emerald', sub: 'Get a ride in minutes', title: 'Ride', image: require('../../../assets/images/taxi/taxi.webp'), to: '/taxi/ride/select-location' },
  { key: 'pooling', badge: 'Share & Save', tone: 'amber', sub: 'Ride together, pay less', title: 'Pooling', image: require('../../../assets/images/taxi/pooling.webp'), to: '/taxi/pooling' },
  { key: 'bus', badge: 'Upto 25% Off', tone: 'emerald', sub: 'Save big on', title: 'Bus', image: require('../../../assets/images/taxi/bus.webp'), to: '/taxi/bus' },
  { key: 'parcel', badge: 'Upto 15% Off', tone: 'emerald', sub: 'Send packages instantly', title: 'Delivery', image: require('../../../assets/images/taxi/parcel.webp'), to: '/taxi/parcel/type' },
  { key: 'yatra', badge: 'Pilgrim Special', tone: 'emerald', sub: 'Pilgrim Tours', title: 'Char Dham', image: require('../../../assets/images/taxi/temple.webp'), to: '/taxi/tours?category=yatra' },
  { key: 'trek', badge: 'Guided Groups', tone: 'indigo', sub: 'Himalayan Trails', title: 'Trekking', to: '/taxi/tours?category=trek' },
  { key: 'airways', badge: 'Upto 10% Off', tone: 'emerald', sub: 'Elite spiritual travel', title: 'Helicopter', image: require('../../../assets/images/taxi/helicopter.png'), to: '/taxi/airways' },
  { key: 'ev', badge: 'Clean Energy', tone: 'blue', sub: 'Find nearest charging point', title: 'EV Stations', image: require('../../../assets/images/taxi/ev_station.webp'), to: '/taxi/ev-stations' },
  { key: 'rental', badge: 'By the hour', tone: 'amber', sub: 'Self-drive bikes & cars', title: 'Rental', image: require('../../../assets/images/taxi/bike.png'), to: '/taxi/rental' },
  { key: 'intercity', badge: 'One way · Round', tone: 'indigo', sub: 'City to city', title: 'Outstation', image: require('../../../assets/images/taxi/car.png'), to: '/taxi/intercity' },
];

/** components/CardArt.jsx TrekArt, as native SVG. */
export function TrekArt({ size = 88 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
      <Defs>
        <SvgGradient id="trekBack" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#c7d2fe" />
          <Stop offset="1" stopColor="#818cf8" />
        </SvgGradient>
        <SvgGradient id="trekFront" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#34d399" />
          <Stop offset="1" stopColor="#047857" />
        </SvgGradient>
      </Defs>
      <Circle cx="78" cy="18" r="9" fill="#fde68a" />
      <Path d="M8 70 L34 22 L60 70 Z" fill="url(#trekBack)" />
      <Path d="M34 22 L43 39 L34 45 L25 39 Z" fill="#eef2ff" />
      <Path d="M42 70 L68 28 L94 70 Z" fill="url(#trekFront)" />
      <Path d="M68 28 L76 43 L68 48 L60 43 Z" fill="#f8fafc" />
      <Path d="M68 28 V16" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
      <Path d="M68.5 16 L79 19.5 L68.5 23.5 Z" fill="#ef4444" />
      <Rect x="4" y="69" width="92" height="4" rx="2" fill="#0f172a" opacity="0.12" />
    </Svg>
  );
}

export default function ServiceCards({ onPress }: { onPress: (key: ServiceKey, to: string) => void }) {
  return (
    <View style={styles.grid}>
      {SERVICE_CARDS.map((s) => {
        const tone = TONES[s.tone];
        return (
          <Pressable
            key={s.key}
            onPress={() => onPress(s.key, s.to)}
            style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }] }]}
            accessibilityRole="button"
            accessibilityLabel={s.title}
          >
            <View style={styles.text}>
              <View style={[styles.badge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
                <View style={[styles.dot, { backgroundColor: tone.dot }]} />
                <T style={[styles.badgeText, { color: tone.fg }]} lines={1}>
                  {s.badge}
                </T>
              </View>
              <View>
                <T style={styles.sub} lines={2}>
                  {s.sub}
                </T>
                <View style={styles.titleRow}>
                  <T style={styles.title} lines={1}>
                    {s.title}
                  </T>
                  <ChevronRight size={14} color="#94A3B8" strokeWidth={3} />
                </View>
              </View>
            </View>
            {s.image ? (
              <Image source={s.image} style={styles.art} contentFit="contain" />
            ) : (
              <View style={[styles.art, { bottom: 0 }]}>
                <TrekArt size={88} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  card: {
    width: '47.5%',
    flexGrow: 1,
    height: 152,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 14,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  text: { flex: 1, justifyContent: 'space-between', zIndex: 2 },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  badgeText: { fontSize: 10, fontWeight: '600' },
  sub: { maxWidth: '62%', fontSize: 11, fontWeight: '500', color: '#94A3B8', lineHeight: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 3 },
  title: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  art: { position: 'absolute', right: -14, bottom: 6, width: 92, height: 92 },
});

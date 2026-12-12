import React, { useCallback, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUpRight, Building2, Bus, Car, Compass, Heart, MapPin, Mountain, Plane, Search, Sparkles } from 'lucide-react-native';
import type { Banner } from '@/components/PromoBanners';
import HomeBanners from '@/components/home/HomeBanners';
import SwipeDeck, { DeckService } from '@/components/home/SwipeDeck';
import { T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openLink } from '@/lib/links';
import { useApi } from '@/lib/useApi';
import { colors, radius, serviceThemes, space } from '@/theme';

type Service = {
  _id?: string;
  key: string;
  title: string;
  description?: string;
  image?: string;
  imagePos?: 'top' | 'center' | 'bottom';
  path?: string;
  ctaText?: string;
  theme?: string;
  icon?: string;
};

const ICONS: Record<string, DeckService['Icon']> = {
  building: Building2,
  car: Car,
  heart: Heart,
  helicopter: Plane,
  mappin: MapPin,
  compass: Compass,
  sparkles: Sparkles,
  plane: Plane,
  mountain: Mountain,
  bus: Bus,
};

// Bundled picture for seeded cards with no uploaded image (website: BUILTIN_IMAGES).
const BUILTIN_IMAGES: Record<string, number | object> = { chardham: require('../../../assets/images/kedarnath.webp') };
const MAX_CONTENT_WIDTH = 760;

// Shown until the API answers, and if it fails (website: DEFAULT_APP_SERVICES).
const DEFAULT_SERVICES: Service[] = [
  { key: 'hotel', title: 'Hotels & Stays', description: 'Book luxury hotels, resorts, and homestays at the best prices.', theme: 'emerald', icon: 'building', path: '/hotels', image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=800' },
  { key: 'taxi', title: 'Cab Booking', description: 'Ride safely with our verified drivers. Outstation & local cabs.', theme: 'amber', icon: 'car', path: '/taxi/user', image: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&q=80&w=800' },
  { key: 'wedding', title: 'Wedding Planner', description: 'Plan your dream destination wedding with top vendors & venues.', theme: 'rose', icon: 'heart', path: '/wedding', image: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&q=80&w=800' },
  { key: 'helicopter', title: 'Helicopter Booking', description: 'Book premium helicopter travel & spiritual tours to holy shrines.', theme: 'sky', icon: 'helicopter', path: '/taxi/user/airways', image: 'https://images.unsplash.com/photo-1540962351504-03099e0a754b?auto=format&fit=crop&q=80&w=800' },
  { key: 'chardham', title: 'Char Dham Yatra', description: 'Spiritual pilgrim tour packages to Yamunotri, Gangotri, Kedarnath, and Badrinath.', theme: 'orange', icon: 'mappin', path: '/taxi/user/tours', imagePos: 'bottom' },
];

const toCard = (s: Service): DeckService => {
  const theme = serviceThemes[s.theme || 'emerald'] || serviceThemes.emerald;
  return {
    id: s._id || s.key,
    title: s.title,
    description: s.description,
    image: s.image || BUILTIN_IMAGES[s.key] || null,
    imagePos: s.imagePos,
    ctaText: s.ctaText,
    color: theme.text,
    chip: [theme.from, theme.to],
    Icon: ICONS[s.icon || 'compass'] || Compass,
    path: s.path,
  };
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function Home() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, refresh, refreshing } = useApi(async () => {
    const res = await api.get('/app-services');
    return res.data as { data: Service[]; settings?: any; banners?: Banner[] };
  });

  const services = useMemo(() => (data?.data?.length ? data.data : DEFAULT_SERVICES).map(toCard), [data]);
  const banners = useMemo(() => (data?.banners || []).filter((b) => b?.image), [data]);
  const settings = { greetingSubtitle: 'Where would you like to go?', sectionTitle: 'Explore services', ...(data?.settings || {}) };
  const name = String(user?.name || '').trim();
  const firstName = name.split(/\s+/)[0];

  const open = useCallback((s: { path?: string }) => openLink(s.path), []);
  const openBanner = useCallback((b: Banner) => openLink(b.link), []);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.masthead}>
        <View style={styles.brand}>
          <Image source={require('../../../assets/images/logo.png')} contentFit="contain" style={styles.mark} />
          <T v="h3" color={colors.primaryDark}>MY DESTINATION</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => router.navigate('/(tabs)/profile')} style={styles.profile}>
          <T v="small" bold color={colors.primary}>{firstName ? Array.from(firstName)[0]?.toUpperCase() : 'U'}</T>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Image source={BUILTIN_IMAGES.chardham} contentFit="cover" contentPosition="center" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(52,13,31,0.98)', 'rgba(70,16,38,0.78)', 'rgba(70,16,38,0.58)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <T v="small" color={colors.primarySoft}>{firstName ? greeting() + ', ' + firstName : greeting()}</T>
        <T v="h1" color={colors.white} style={styles.headline}>{settings.greetingSubtitle}</T>
        <Pressable
          onPress={() => router.push('/hotels/search')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.search, pressed && { opacity: 0.86 }]}
        >
          <Search size={19} color={colors.primary} />
          <T v="small" bold style={{ flex: 1 }}>Search hotels and destinations</T>
          <ArrowUpRight size={18} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.quickLinks}>
        {QUICK_LINKS.map(({ title, path, Icon }) => (
          <Pressable
            key={path}
            accessibilityRole="button"
            onPress={() => router.push(path)}
            style={({ pressed }) => [styles.quickLink, pressed && { backgroundColor: colors.primarySoft }]}
          >
            <View style={styles.quickIcon}><Icon size={21} color={colors.primary} /></View>
            <T v="small" bold center>{title}</T>
          </Pressable>
        ))}
      </View>

      <T v="h2" style={styles.section}>{settings.sectionTitle}</T>
      <SwipeDeck services={services} onOpen={open} />

      {banners.length ? (
        <View style={styles.banners}>
          <HomeBanners banners={banners} width={Math.min(width, MAX_CONTENT_WIDTH) - 2 * (space.lg + space.md)} onOpen={openBanner} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const QUICK_LINKS = [
  { title: 'Hotels', path: '/hotels', Icon: Building2 },
  { title: 'Taxi', path: '/taxi', Icon: Car },
  { title: 'Weddings', path: '/wedding', Icon: Heart },
] as const;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, paddingBottom: space.xxl },
  masthead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, marginBottom: space.lg },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mark: { width: 38, height: 38 },
  profile: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.xl, padding: space.xl, overflow: 'hidden', backgroundColor: colors.primaryDark },
  headline: { fontSize: 30, lineHeight: 36, marginTop: space.xs, marginBottom: space.lg, maxWidth: 460 },
  search: { width: '100%', maxWidth: 420, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  quickLinks: { flexDirection: 'row', gap: space.sm, marginTop: space.md, marginBottom: space.xl },
  quickLink: { flex: 1, alignItems: 'center', backgroundColor: colors.card, paddingVertical: space.sm, gap: space.xs, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  quickIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.primarySoft },
  section: { marginBottom: space.md },
  banners: { marginTop: space.sm, marginHorizontal: space.md },
});

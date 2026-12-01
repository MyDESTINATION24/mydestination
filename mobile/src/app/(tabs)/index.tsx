import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, Bus, Car, Compass, Heart, MapPin, Mountain, Plane, Sparkles } from 'lucide-react-native';
import type { Banner } from '@/components/PromoBanners';
import { Aurora, DawnScene, PAGE_BG } from '@/components/home/HomeBackdrop';
import HomeBanners from '@/components/home/HomeBanners';
import SwipeDeck, { DeckService } from '@/components/home/SwipeDeck';
import { T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openLink } from '@/lib/links';
import { useSiteTheme } from '@/lib/siteTheme';
import { useApi } from '@/lib/useApi';
import { serviceThemes } from '@/theme';

/** Home = the website's phone home (frontend/src/app/shared/pages/SuperAppDashboard.jsx). */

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

/** The 👋 waves once, like the website's keyframes. */
function Wave() {
  const r = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(r, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
  }, [r]);
  const rotate = r.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], outputRange: ['0deg', '18deg', '-8deg', '14deg', '-4deg', '8deg', '0deg'] });
  return <Animated.Text style={{ fontSize: 22, transform: [{ rotate }] }}>👋</Animated.Text>;
}

export default function Home() {
  const { user } = useAuth();
  const site = useSiteTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { data, refresh, refreshing } = useApi(async () => {
    const res = await api.get('/app-services');
    return res.data as { data: Service[]; settings?: any; banners?: Banner[] };
  });

  const services = useMemo(() => (data?.data?.length ? data.data : DEFAULT_SERVICES).map(toCard), [data]);
  const banners = useMemo(() => (data?.banners || []).filter((b) => b?.image), [data]);
  const settings = { greetingSubtitle: 'What are you looking for today?', sectionTitle: 'Explore Services', ...(data?.settings || {}) };
  const name = String(user?.name || '').trim();
  const firstName = name.split(' ')[0] || 'User';

  const open = useCallback((s: { path?: string }) => openLink(s.path), []);
  const openBanner = useCallback((b: Banner) => openLink(b.link), []);

  return (
    <View style={{ flex: 1, backgroundColor: PAGE_BG }}>
      <Aurora width={width} height={height} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 12, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#64748B" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting card on a drawn dawn scene */}
        <View style={styles.header}>
          <DawnScene />
          <View style={styles.headerRow}>
            <View style={[styles.avatar, { backgroundColor: site.surface }]}>
              <T style={styles.avatarText}>{name ? name.charAt(0).toUpperCase() : 'U'}</T>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.greetRow}>
                <Sparkles size={12} color="#059669" />
                <T style={styles.greet}>{greeting().toUpperCase()}</T>
              </View>
              <View style={styles.hiRow}>
                <T style={styles.hi} lines={1}>
                  Hi, {firstName}!{' '}
                </T>
                <Wave />
              </View>
              <T style={styles.subtitle}>{settings.greetingSubtitle}</T>
            </View>
          </View>
        </View>

        {/* Section title */}
        <View style={styles.sectionRow}>
          <Compass size={26} color={site.surface} />
          <T style={styles.section}>{settings.sectionTitle}</T>
        </View>

        <SwipeDeck services={services} onOpen={open} />

        {banners.length ? (
          <View style={{ marginTop: 8, marginHorizontal: 12 }}>
            {/* page padding 16 + deck inset 12 on each side, like the website */}
            <HomeBanners banners={banners} width={width - 56} onOpen={openBanner} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    overflow: 'hidden',
    backgroundColor: '#FDEEE0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 4,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  avatar: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 20, fontWeight: '600' },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  greet: { fontSize: 11, fontWeight: '900', letterSpacing: 1.98, color: '#059669' },
  hiRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  hi: { fontSize: 24, fontFamily: 'Inter_900Black', color: '#0F172A', letterSpacing: -0.6, flexShrink: 1 },
  subtitle: { fontSize: 13, fontWeight: '500', color: '#64748B' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  section: { fontSize: 20, fontFamily: 'Inter_900Black', color: '#0F172A', letterSpacing: -0.5 },
});

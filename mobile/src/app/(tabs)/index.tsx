import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  Building2,
  Bus,
  Car,
  ChevronRight,
  Compass,
  Heart,
  MapPin,
  Mountain,
  Plane,
  Sparkles,
} from 'lucide-react-native';
import PromoBanners, { Banner } from '@/components/PromoBanners';
import { Img, Row, SectionTitle, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { openLink } from '@/lib/links';
import { colors, radius, serviceThemes, shadow, space } from '@/theme';
import { ScrollView, RefreshControl } from 'react-native';

type Service = {
  _id?: string;
  key: string;
  title: string;
  description?: string;
  image?: string;
  path?: string;
  ctaText?: string;
  theme?: string;
  icon?: string;
  tagline?: string;
};

const ICONS: Record<string, any> = {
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

// Shown until the API answers, and if it fails (same as the website).
const DEFAULT_SERVICES: Service[] = [
  { key: 'hotel', title: 'Hotels & Stays', description: 'Book luxury hotels, resorts, and homestays at the best prices.', theme: 'emerald', icon: 'building', path: '/hotels' },
  { key: 'taxi', title: 'Cab Booking', description: 'Ride safely with our verified drivers. Outstation & local cabs.', theme: 'amber', icon: 'car', path: '/taxi/user' },
  { key: 'wedding', title: 'Wedding Planner', description: 'Plan your dream destination wedding with top vendors & venues.', theme: 'rose', icon: 'heart', path: '/wedding' },
  { key: 'helicopter', title: 'Helicopter Booking', description: 'Premium helicopter travel & spiritual tours.', theme: 'sky', icon: 'helicopter', path: '/taxi/user/airways' },
  { key: 'chardham', title: 'Char Dham Yatra', description: 'Pilgrim tour packages to the four holy shrines.', theme: 'orange', icon: 'mappin', path: '/taxi/user/tours' },
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function Home() {
  const { user } = useAuth();
  const { data, refresh, refreshing } = useApi(async () => {
    const res = await api.get('/app-services');
    return res.data as { data: Service[]; settings?: any; banners?: Banner[] };
  });
  const services = data?.data?.length ? data.data : DEFAULT_SERVICES;
  const banners = (data?.banners || []).filter((b) => b?.image);
  const settings = { greetingSubtitle: 'What are you looking for today?', sectionTitle: 'Explore Services', ...(data?.settings || {}) };
  const firstName = String(user?.name || '').trim().split(' ')[0] || 'Traveller';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
        <LinearGradient colors={[colors.primaryDark, colors.primary]} style={styles.hero}>
          <SafeAreaView edges={['top']}>
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm }}>
              <Pressable onPress={() => router.push('/(tabs)/profile')}>
                <Row gap={10}>
                  <Img uri={user?.profileImage || user?.avatar} style={styles.avatar} />
                  <View>
                    <T v="small" color="#CFE9DD">
                      {greeting()},
                    </T>
                    <T v="h3" color={colors.white}>
                      {firstName}
                    </T>
                  </View>
                </Row>
              </Pressable>
              <Pressable onPress={() => router.push('/notifications')} style={styles.bell} accessibilityLabel="Notifications">
                <Bell size={20} color={colors.white} />
              </Pressable>
            </Row>
            <T v="h2" color={colors.white} style={{ paddingHorizontal: space.lg, marginTop: space.xl }}>
              {settings.greetingSubtitle}
            </T>
            <View style={{ height: space.xl }} />
          </SafeAreaView>
        </LinearGradient>

        <View style={{ marginTop: -space.md }}>
          <PromoBanners banners={banners} />
        </View>

        <View style={{ paddingHorizontal: space.lg }}>
          <SectionTitle title={settings.sectionTitle} />
          <View style={styles.quickGrid}>
            {services.slice(0, 4).map((s) => {
              const theme = serviceThemes[s.theme || 'emerald'] || serviceThemes.emerald;
              const Icon = ICONS[s.icon || 'compass'] || Compass;
              return (
                <Pressable key={`q-${s._id || s.key}`} style={styles.quick} onPress={() => openLink(s.path)}>
                  <LinearGradient colors={[theme.from, theme.to]} style={styles.quickIcon}>
                    <Icon size={22} color={colors.white} />
                  </LinearGradient>
                  <T v="tiny" bold center lines={2} style={{ color: colors.text }}>
                    {s.title}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {services.map((s) => {
            const theme = serviceThemes[s.theme || 'emerald'] || serviceThemes.emerald;
            const Icon = ICONS[s.icon || 'compass'] || Compass;
            return (
              <Pressable key={s._id || s.key} onPress={() => openLink(s.path)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
                <Img uri={s.image} style={styles.cardImage} />
                <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={StyleSheet.absoluteFill} />
                <View style={styles.cardBody}>
                  <LinearGradient colors={[theme.from, theme.to]} style={styles.chip}>
                    <Icon size={14} color={colors.white} />
                    <T v="tiny" bold color={colors.white}>
                      {s.tagline || s.title}
                    </T>
                  </LinearGradient>
                  <T v="h2" color={colors.white}>
                    {s.title}
                  </T>
                  {s.description ? (
                    <T v="small" color="#E6EFEA" lines={2}>
                      {s.description}
                    </T>
                  ) : null}
                  <Row gap={4} style={{ marginTop: 6 }}>
                    <T v="small" bold color={colors.white}>
                      {s.ctaText || 'Explore'}
                    </T>
                    <ChevronRight size={16} color={colors.white} />
                  </Row>
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingBottom: space.lg },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)' },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  quickGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.md },
  quick: { width: '23%', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 4, ...shadow },
  quickIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  card: { height: 200, borderRadius: radius.xl, overflow: 'hidden', marginBottom: space.lg, ...shadow },
  cardImage: StyleSheet.absoluteFill,
  cardBody: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, gap: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, marginBottom: 4 },
});

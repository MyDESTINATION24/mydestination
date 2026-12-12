import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Calendar,
  Camera,
  Compass,
  Eye,
  Headphones,
  Heart,
  MapPin,
  MessageSquare,
  Music,
  Sparkles,
  Star,
  Users,
  Utensils,
  ClipboardList,
} from 'lucide-react-native';
import { Header, Img, Row, Screen, T } from '@/components/ui';
import { DestinationCard, FALLBACK_IMG, PlannerCard, W, WButton, WSection, idOf } from '@/components/wedding/kit';
import { TestimonialSheet } from '@/components/wedding/forms';
import { AppTabBar } from '@/components/home/SuperTabBar';
import { BUDGET_BUCKETS, wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, shadow, space } from '@/theme';

const HERO = 'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1400&auto=format&fit=crop';

const STEPS = [
  { icon: Compass, title: 'Discover', desc: 'Browse stunning destinations across India', image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=800&auto=format&fit=crop' },
  { icon: Eye, title: 'Visit', desc: 'Tour venues virtually or in person', image: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?q=80&w=800&auto=format&fit=crop' },
  { icon: Calendar, title: 'Book', desc: 'Reserve your dream date and venue', image: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?q=80&w=800&auto=format&fit=crop' },
  { icon: Heart, title: 'Celebrate', desc: 'Let us handle the rest - you just enjoy', image: 'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800&auto=format&fit=crop' },
];

const WHY_US = [
  { icon: MapPin, title: '50+ Venues', desc: 'Curated venues across 6 destinations' },
  { icon: Camera, title: 'Top Photographers', desc: 'Award-winning wedding photographers' },
  { icon: Utensils, title: 'Gourmet Catering', desc: 'Multi-cuisine menus for every palate' },
  { icon: Music, title: 'Entertainment', desc: 'Live bands, DJs, and cultural performances' },
];

const SHORTCUTS = [
  { icon: MapPin, label: 'Destinations', to: '/wedding/destinations' },
  { icon: Users, label: 'Vendors', to: '/wedding/vendors' },
  { icon: Sparkles, label: 'Planners', to: '/wedding/planners' },
  { icon: MessageSquare, label: 'Enquiry', to: '/wedding/enquiry' },
  { icon: ClipboardList, label: 'My enquiries', to: '/wedding/my-enquiries' },
  { icon: Calendar, label: 'Bookings', to: '/wedding/bookings' },
  { icon: Heart, label: 'Saved', to: '/wedding/saved' },
  { icon: Headphones, label: 'Support', to: '/wedding/support' },
];

export default function WeddingHome() {
  const { width } = useWindowDimensions();
  const destinations = useApi(() => wedding.destinations(), []);
  const realWeddings = useApi(() => wedding.realWeddings().catch(() => []), []);
  const planners = useApi(() => wedding.vendors({ category: 'Planner' }).catch(() => []), []);
  const testimonials = useApi(() => wedding.testimonials().catch(() => []), []);
  const [storyOpen, setStoryOpen] = useState(false);

  const refreshing = destinations.refreshing;
  const refresh = () => {
    destinations.refresh();
    realWeddings.reload();
    planners.reload();
    testimonials.reload();
  };
  const half = (width - space.lg * 2 - space.md) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Weddings" subtitle="Destination weddings, planned for you" />
      <Screen edges={[]} refreshing={refreshing} onRefresh={refresh} style={{ backgroundColor: W.soft }} contentStyle={{ paddingTop: 0 }}>
        {/* Hero */}
        <View style={[styles.hero, { marginHorizontal: -space.lg }]}>
          <Img uri={HERO} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0.15)', 'rgba(60,10,20,0.78)']} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.xl }}>
            <T v="tiny" bold color="#FBCFE8" style={{ letterSpacing: 2, textTransform: 'uppercase' }}>
              Destination weddings
            </T>
            <T v="h1" color={colors.white} style={{ fontSize: 28, marginTop: 4 }}>
              Your dream wedding, unforgettable
            </T>
            <Row gap={10} style={{ marginTop: space.md }}>
              <WButton title="Explore destinations" small onPress={() => router.push('/wedding/destinations')} />
              <Pressable onPress={() => router.push('/wedding/enquiry')} style={styles.ghostBtn}>
                <T bold color={colors.white} style={{ fontSize: 13 }}>
                  Plan with us
                </T>
              </Pressable>
            </Row>
          </View>
        </View>

        {/* Shortcuts */}
        <View style={styles.shortcuts}>
          {SHORTCUTS.map(({ icon: Icon, label, to }) => (
            <Pressable key={label} onPress={() => router.push(to as any)} style={styles.shortcut}>
              <View style={styles.shortcutIcon}>
                <Icon size={20} color={W.primary} />
              </View>
              <T v="tiny" bold color={colors.text} center lines={1}>
                {label}
              </T>
            </Pressable>
          ))}
        </View>

        {/* How it works */}
        <WSection eyebrow="Simple process" title="How it works">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }} style={{ marginHorizontal: -space.lg }}>
            <View style={{ width: space.lg - space.md }} />
            {STEPS.map(({ icon: Icon, title, desc, image }, i) => (
              <View key={title} style={styles.step}>
                <Img uri={image} style={StyleSheet.absoluteFill} />
                <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
                <View style={styles.stepNum}>
                  <T v="tiny" bold color={W.primary}>
                    {i + 1}
                  </T>
                </View>
                <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
                  <Row gap={6}>
                    <Icon size={16} color={colors.white} />
                    <T v="h3" color={colors.white}>
                      {title}
                    </T>
                  </Row>
                  <T v="tiny" color="#F1F5F9" style={{ marginTop: 2 }}>
                    {desc}
                  </T>
                </View>
              </View>
            ))}
            <View style={{ width: space.lg - space.md }} />
          </ScrollView>
        </WSection>

        {/* Popular destinations */}
        <WSection eyebrow="Dream locations" title="Popular destinations" action="View all" onAction={() => router.push('/wedding/destinations')}>
          {destinations.loading ? (
            <T v="small">Loading destinations…</T>
          ) : (destinations.data || []).length === 0 ? (
            <T v="small">No destinations yet.</T>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingBottom: 6 }} style={{ marginHorizontal: -space.lg }}>
              {(destinations.data || []).slice(0, 5).map((d) => (
                <DestinationCard key={idOf(d)} destination={d} width={Math.min(280, width * 0.72)} />
              ))}
            </ScrollView>
          )}
        </WSection>

        {/* Recommended planners */}
        {(planners.data || []).length > 0 ? (
          <WSection eyebrow="Expert guidance" title="Recommended planners" action="Find more" onAction={() => router.push('/wedding/planners')}>
            <View style={{ gap: space.md }}>
              {(planners.data || []).slice(0, 3).map((p) => (
                <PlannerCard key={idOf(p)} planner={p} />
              ))}
            </View>
          </WSection>
        ) : null}

        {/* Why choose us */}
        <WSection eyebrow="Our promise" title="Why choose us">
          <View style={styles.grid}>
            {WHY_US.map(({ icon: Icon, title, desc }) => (
              <View key={title} style={[styles.tile, { width: half }]}>
                <View style={styles.tileIcon}>
                  <Icon size={20} color={W.primary} />
                </View>
                <T bold center>
                  {title}
                </T>
                <T v="tiny" center>
                  {desc}
                </T>
              </View>
            ))}
          </View>
        </WSection>

        {/* Real weddings */}
        <WSection eyebrow="Inspiration" title="Real weddings">
          {(realWeddings.data || []).length === 0 ? (
            <View style={styles.emptyBox}>
              <T v="small" center>
                No real wedding stories yet.
              </T>
            </View>
          ) : (
            <View style={styles.grid}>
              {(realWeddings.data || []).slice(0, 6).map((w) => (
                <Pressable key={idOf(w)} onPress={() => router.push(`/wedding/real-weddings/gallery/${idOf(w)}`)} style={[styles.rw, { width: half }]}>
                  <Img uri={w.coverImage || w.photos?.[0] || FALLBACK_IMG} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
                  <View style={{ position: 'absolute', left: 8, right: 8, bottom: 8 }}>
                    <T v="tiny" bold color="#FBCFE8" lines={1} style={{ textTransform: 'uppercase', fontSize: 9 }}>
                      {w.locationName || w.location || w.destination?.name || 'Destination wedding'}
                    </T>
                    <T bold color={colors.white} lines={1}>
                      {w.coupleName}
                    </T>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </WSection>

        {/* Testimonials */}
        <WSection eyebrow="Love stories" title="What couples say">
          <Testimonials list={testimonials.data || []} loading={testimonials.loading} />
          <WButton title="Share your wedding story" variant="secondary" style={{ marginTop: space.md }} onPress={() => setStoryOpen(true)} />
        </WSection>

        {/* Budget buckets */}
        <WSection eyebrow="For every budget" title="Find your perfect range">
          <View style={styles.grid}>
            {BUDGET_BUCKETS.map((b) => (
              <Pressable key={b.label} onPress={() => router.push({ pathname: '/wedding/destinations', params: { budget: b.label } })} style={[styles.tile, { width: half }]}>
                <T v="h3" center>
                  {b.label}
                </T>
                <T bold center color={W.primary} style={{ fontSize: 17 }}>
                  {b.range}
                </T>
                <T v="tiny" center>
                  {b.description}
                </T>
              </Pressable>
            ))}
          </View>
        </WSection>

        {/* CTA */}
        <LinearGradient colors={[W.primaryDark, W.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
          <T v="h2" color={colors.white} center>
            Ready to begin your journey?
          </T>
          <T v="small" color="#FCE7F3" center style={{ marginTop: 4 }}>
            Let us help you create the wedding of your dreams
          </T>
          <Pressable onPress={() => router.push('/wedding/enquiry')} style={styles.ctaBtn}>
            <T bold color={W.primary}>
              Start planning now
            </T>
          </Pressable>
        </LinearGradient>
      </Screen>
      <TestimonialSheet visible={storyOpen} onClose={() => setStoryOpen(false)} />
      <AppTabBar active="Wedding" />
    </View>
  );
}

function Testimonials({ list, loading }: { list: any[]; loading: boolean }) {
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (list.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % list.length), 4000);
    return () => clearInterval(t);
  }, [list.length]);
  if (loading) return <T v="small">Loading stories…</T>;
  if (!list.length)
    return (
      <View style={styles.emptyBox}>
        <T v="small" center>
          No testimonials yet. Be the first to share your story!
        </T>
      </View>
    );
  const t = list[i % list.length];
  return (
    <View>
      <View style={[styles.quote, { minHeight: Math.min(260, width * 0.62) }]}>
        <Img uri={t.image || 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?q=80&w=200'} style={styles.quoteImg} />
        <T center style={{ fontStyle: 'italic', fontSize: 16, lineHeight: 23 }}>
          “{t.text}”
        </T>
        <Row gap={2} style={{ justifyContent: 'center', marginTop: space.md }}>
          {Array.from({ length: t.rating || 5 }).map((_, j) => (
            <Star key={j} size={16} color="#FFB800" fill="#FFB800" />
          ))}
        </Row>
        <T bold center style={{ marginTop: 4 }}>
          {t.name}
        </T>
        {t.location ? (
          <T v="tiny" bold center color={W.primary} style={{ textTransform: 'uppercase', letterSpacing: 1.5 }}>
            {t.location}
          </T>
        ) : null}
      </View>
      {list.length > 1 ? (
        <Row gap={6} style={{ justifyContent: 'center', marginTop: space.sm }}>
          {list.map((_, j) => (
            <Pressable key={j} onPress={() => setI(j)} hitSlop={6} style={[styles.dot, j === i % list.length && styles.dotOn]} />
          ))}
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300, overflow: 'hidden' },
  ghostBtn: { height: 38, paddingHorizontal: space.md, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.card, borderRadius: radius.lg, marginTop: -space.lg, paddingVertical: space.md, ...shadow },
  shortcut: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 4 },
  shortcutIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: W.blush, alignItems: 'center', justifyContent: 'center' },
  step: { width: 220, height: 170, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: W.blush },
  stepNum: { position: 'absolute', top: 10, left: 10, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, gap: 6, alignItems: 'center', borderWidth: 1, borderColor: W.blush },
  tileIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: W.blush, alignItems: 'center', justifyContent: 'center' },
  rw: { height: 120, borderRadius: radius.md, overflow: 'hidden', backgroundColor: W.blush },
  emptyBox: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, borderWidth: 1, borderColor: W.blush },
  quote: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', ...shadow },
  quoteImg: { width: 72, height: 72, borderRadius: 36, marginBottom: space.md, borderWidth: 3, borderColor: colors.white },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E8B4BC' },
  dotOn: { width: 24, backgroundColor: W.primary },
  cta: { marginTop: space.xxl, borderRadius: radius.xl, padding: space.xl, alignItems: 'center' },
  ctaBtn: { marginTop: space.lg, backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 28, paddingVertical: 12 },
});

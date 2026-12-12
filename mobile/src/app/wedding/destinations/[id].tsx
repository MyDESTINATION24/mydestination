import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Building2, Calendar, Heart, IndianRupee, Inbox, MapPin, Star, Users } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import HtmlView from '@/components/HtmlView';
import { Card, Empty, ErrorView, Img, Loading, Row, Screen, T } from '@/components/ui';
import { FALLBACK_IMG, PlannerCard, W, WButton, WSection, idOf, richHtml } from '@/components/wedding/kit';
import { formatWeddingPrice, wedding, weddingFavs } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

export default function DestinationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useApi(
    async () => {
      const [dest, venues, planners] = await Promise.all([
        wedding.destination(id),
        wedding.venues({ destinationId: id }).catch(() => []),
        wedding.vendors({ destinationId: id, category: 'Planner' }).catch(() => []),
      ]);
      return { dest: dest?.data && !dest?.name ? dest.data : dest, venues, planners };
    },
    [id],
  );
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    weddingFavs.get().then((f) => setSaved(f.includes(String(id))));
  }, [id]);

  if (data.loading) return <Loading label="Loading destination details..." />;
  if (data.error || !data.data?.dest) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: W.soft }}>
        {data.error ? <ErrorView message={data.error} onRetry={data.reload} /> : <Empty title="Destination not found" action="Back to destinations" onAction={() => router.replace('/wedding/destinations')} />}
      </SafeAreaView>
    );
  }
  const { dest, venues, planners } = data.data;
  const stats = [
    { icon: IndianRupee, label: 'Avg cost', value: dest.avgCost || (dest.startingPrice ? `${formatWeddingPrice(dest.startingPrice)}+` : 'Varies') },
    { icon: Calendar, label: 'Best season', value: dest.bestSeason || 'Oct - Mar' },
    { icon: Building2, label: 'Venues', value: venues.length ? `${venues.length} venue${venues.length === 1 ? '' : 's'}` : 'On request' },
    { icon: Star, label: 'Category', value: dest.category || 'Heritage' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Screen edges={['bottom']} style={{ backgroundColor: W.soft }} contentStyle={{ paddingTop: 0 }} refreshing={data.refreshing} onRefresh={data.refresh}>
        <View style={[styles.hero, { marginHorizontal: -space.lg }]}>
          <Img uri={dest.image || FALLBACK_IMG} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
          <SafeAreaView edges={['top']} style={{ position: 'absolute', left: space.md, right: space.md, top: 0 }}>
            <Row style={{ justifyContent: 'space-between', paddingTop: space.sm }}>
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/wedding'))} style={styles.round} accessibilityLabel="Back">
                <ArrowLeft size={20} color={colors.white} />
              </Pressable>
              <Pressable
                onPress={() => weddingFavs.toggle(String(id)).then((f) => setSaved(f.includes(String(id))))}
                style={[styles.round, saved && { backgroundColor: colors.white }]}
                accessibilityLabel={saved ? 'Remove from saved' : 'Save destination'}
              >
                <Heart size={20} color={saved ? '#E72365' : colors.white} fill={saved ? '#E72365' : 'transparent'} />
              </Pressable>
            </Row>
          </SafeAreaView>
          <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg }}>
            <T v="h1" color={colors.white}>
              {dest.name}
            </T>
            {dest.location ? (
              <Row gap={4}>
                <MapPin size={14} color="#F1F5F9" />
                <T v="small" color="#F1F5F9">
                  {dest.location}
                </T>
              </Row>
            ) : null}
          </View>
        </View>

        <Card style={{ marginTop: -space.lg }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md }}>
            {stats.map(({ icon: Icon, label, value }) => (
              <View key={label} style={{ width: '50%', alignItems: 'center' }}>
                <Icon size={20} color={W.primary} />
                <T v="tiny" style={{ textTransform: 'uppercase', marginTop: 4 }}>
                  {label}
                </T>
                <T bold center>
                  {value}
                </T>
              </View>
            ))}
          </View>
        </Card>

        {dest.description ? (
          <View style={{ marginTop: space.lg }}>
            <HtmlView html={richHtml(dest.description)} />
          </View>
        ) : null}

        <WSection title="Recommended venues">
          {venues.length ? (
            <View style={{ gap: space.md }}>
              {venues.map((v: any) => (
                <Card key={idOf(v)} onPress={() => router.push(`/wedding/vendors/${idOf(v)}`)} padded={false} style={{ overflow: 'hidden', flexDirection: 'row' }}>
                  <Img uri={v.images?.[0] || v.image || v.coverImage || FALLBACK_IMG} style={{ width: 104, minHeight: 104 }} />
                  <View style={{ flex: 1, padding: space.md, gap: 4 }}>
                    <T v="h3" lines={1}>
                      {v.name}
                    </T>
                    <T v="small">{v.type || 'Wedding venue'}</T>
                    <Row gap={6}>
                      <Users size={14} color={W.primary} />
                      <T v="small">Up to {v.capacity || '500'} guests</T>
                    </Row>
                    <Row gap={6}>
                      <IndianRupee size={14} color={W.primary} />
                      <T v="small">{formatWeddingPrice(v.pricePerDay || 0)}/day</T>
                    </Row>
                  </View>
                </Card>
              ))}
            </View>
          ) : (
            <Empty title="No venues yet" message="No venues found for this destination yet." icon={<Inbox size={28} color={W.primary} />} />
          )}
        </WSection>

        <WSection title="Recommended planners">
          {planners.length ? (
            <View style={{ gap: space.md }}>
              {planners.map((p: any) => (
                <PlannerCard key={idOf(p)} planner={p} />
              ))}
            </View>
          ) : (
            <Empty title="No planners yet" message="No planners found for this destination yet." icon={<Inbox size={28} color={W.primary} />} />
          )}
        </WSection>

        <LinearGradient colors={[W.primary, '#C2185B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
          <T v="h2" color={colors.white} center>
            Plan your {dest.name} wedding
          </T>
          <WButton
            title="Start enquiry"
            variant="secondary"
            style={{ marginTop: space.md, alignSelf: 'stretch' }}
            onPress={() => router.push({ pathname: '/wedding/enquiry', params: { destination: dest.name } })}
          />
        </LinearGradient>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 320, overflow: 'hidden' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  cta: { marginTop: space.xxl, borderRadius: radius.xl, padding: space.xl },
});

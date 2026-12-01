import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Bike,
  Bus,
  Car,
  ChevronRight,
  Clock,
  Fuel,
  History,
  KeyRound,
  LocateFixed,
  MapPin,
  Mountain,
  Package,
  Plane,
  Route,
  Search,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react-native';
import PromoBanners from '@/components/PromoBanners';
import { Badge, Card, Row, SectionTitle, T } from '@/components/ui';
import { taxi, listOf } from '@/lib/taxi/api';
import { getCurrentRide, isActiveRide, resetTrip, saveCurrentRide, CurrentRide } from '@/lib/taxi/store';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { AppTabBar } from '@/components/home/SuperTabBar';
import { colors, radius, shadow, space } from '@/theme';

const SERVICES = [
  { key: 'ride', title: 'Ride', sub: 'Bike, auto, cab', icon: Car, color: ['#10B981', '#059669'], to: '/taxi/ride/select-location' },
  { key: 'pooling', title: 'Cab share', sub: 'Share & save', icon: Users, color: ['#6366F1', '#4F46E5'], to: '/taxi/pooling' },
  { key: 'bus', title: 'Bus', sub: 'Book seats', icon: Bus, color: ['#F59E0B', '#D97706'], to: '/taxi/bus' },
  { key: 'parcel', title: 'Parcel', sub: 'Send packages', icon: Package, color: ['#EC4899', '#DB2777'], to: '/taxi/parcel/type' },
  { key: 'rental', title: 'Rental', sub: 'Hourly bikes & cars', icon: KeyRound, color: ['#0EA5E9', '#0284C7'], to: '/taxi/rental' },
  { key: 'intercity', title: 'Outstation', sub: 'City to city', icon: Route, color: ['#14B8A6', '#0D9488'], to: '/taxi/intercity' },
  { key: 'yatra', title: 'Yatra', sub: 'Pilgrim tours', icon: MapPin, color: ['#F97316', '#EA580C'], to: '/taxi/tours?category=yatra' },
  { key: 'trek', title: 'Trek', sub: 'Mountain trips', icon: Mountain, color: ['#84CC16', '#65A30D'], to: '/taxi/tours?category=trek' },
  { key: 'airways', title: 'Helicopter', sub: 'Fly to shrines', icon: Plane, color: ['#8B5CF6', '#7C3AED'], to: '/taxi/airways' },
  { key: 'ev', title: 'EV stations', sub: 'Charge nearby', icon: Fuel, color: ['#22C55E', '#16A34A'], to: '/taxi/ev-stations' },
];

const unwrapRide = (d: any) => (d?._id || d?.rideId ? d : d?.ride || null);

export default function TaxiHome() {
  const place = useCurrentPlace();
  const [banners, setBanners] = useState<any[]>([]);
  const [ride, setRide] = useState<CurrentRide | null>(null);
  const [rental, setRental] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [b, active, rent, saved] = await Promise.all([
      taxi.banners().catch(() => null),
      taxi.activeRide().catch(() => null),
      taxi.activeRental().catch(() => null),
      getCurrentRide(),
    ]);
    setBanners(
      listOf(b, 'results')
        .filter((x: any) => String(x?.device || 'all').toLowerCase() !== 'desktop')
        .map((x: any) => ({ _id: x._id, image: x.image || x.banner_image || x.imageUrl, title: x.title, link: x.redirect_url || x.link || x.url }))
        .filter((x: any) => x.image),
    );
    const r = unwrapRide(active);
    if (r) {
      const current: CurrentRide = {
        ...(saved || {}),
        rideId: String(r._id || r.rideId),
        pickup: r.pickupAddress || r.pickup || saved?.pickup || '',
        drop: r.dropAddress || r.drop || saved?.drop || '',
        pickupCoords: r.pickupLocation?.coordinates || saved?.pickupCoords || null,
        dropCoords: r.dropLocation?.coordinates || saved?.dropCoords || null,
        stops: saved?.stops || [],
        fare: r.fare,
        status: r.status,
        liveStatus: r.liveStatus,
        serviceType: r.serviceType,
        otp: r.otp || saved?.otp,
        driver: r.driver || saved?.driver,
        paymentMethod: r.paymentMethod || saved?.paymentMethod,
        vehicleIconUrl: r.vehicleIconUrl || saved?.vehicleIconUrl,
        scheduledAt: r.scheduledAt || null,
      };
      setRide(isActiveRide(current) || String(r.status).toLowerCase() === 'scheduled' ? current : null);
      if (isActiveRide(current)) saveCurrentRide(current);
    } else setRide(saved && isActiveRide(saved) ? saved : null);
    const rentalData = rent?.booking || rent?.rental || (rent?._id ? rent : null);
    setRental(rentalData && !['completed', 'cancelled', 'ended'].includes(String(rentalData.status || '').toLowerCase()) ? rentalData : null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const startRide = (asDrop = true) => {
    resetTrip({ pickup: place.address, pickupCoords: place.coords, serviceType: 'ride', transport_type: 'taxi' });
    router.push({ pathname: '/taxi/ride/select-location', params: { focus: asDrop ? 'drop' : 'pickup' } });
  };

  const isParcel = String(ride?.serviceType || '').toLowerCase().includes('deliver') || ride?.kind === 'parcel';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([load(), place.locate()]);
              setRefreshing(false);
            }}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <LinearGradient colors={['#0F172A', '#1E293B']} style={styles.hero}>
          <SafeAreaView edges={['top']}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={styles.round} accessibilityLabel="Back">
                <ArrowLeft size={20} color={colors.white} />
              </Pressable>
              <Row gap={10}>
                <Pressable onPress={() => router.push('/taxi/activity')} style={styles.round} accessibilityLabel="My rides">
                  <History size={19} color={colors.white} />
                </Pressable>
                <Pressable onPress={() => router.push('/taxi/wallet')} style={styles.round} accessibilityLabel="Cab wallet">
                  <Wallet size={19} color={colors.white} />
                </Pressable>
                <Pressable onPress={() => router.push('/taxi/sos')} style={[styles.round, { backgroundColor: '#DC2626' }]} accessibilityLabel="SOS">
                  <ShieldAlert size={19} color={colors.white} />
                </Pressable>
              </Row>
            </Row>
            <Pressable onPress={() => startRide(false)} style={{ marginTop: space.lg }}>
              <Row gap={6}>
                <LocateFixed size={14} color="#94A3B8" />
                <T v="tiny" color="#94A3B8">
                  {place.locating ? 'Finding your location…' : 'YOUR LOCATION'}
                </T>
              </Row>
              <T bold color={colors.white} lines={1} style={{ marginTop: 2 }}>
                {place.address || (place.denied ? 'Location off · tap to set pickup' : 'Locating…')}
              </T>
            </Pressable>
            <T v="h1" color={colors.white} style={{ marginTop: space.lg }}>
              Where are you going?
            </T>
            <Pressable onPress={() => startRide(true)} style={styles.search}>
              <Search size={18} color={colors.textMuted} />
              <T style={{ flex: 1 }} color={colors.textMuted}>
                Search destination
              </T>
              <Row gap={4} style={styles.now}>
                <Clock size={13} color={colors.text} />
                <T v="tiny" bold>
                  Now
                </T>
              </Row>
            </Pressable>
          </SafeAreaView>
        </LinearGradient>

        <View style={{ paddingHorizontal: space.lg }}>
          {ride ? (
            <Card style={styles.active} onPress={() => router.push(isParcel ? '/taxi/parcel/tracking' : '/taxi/ride/tracking')}>
              <Row gap={12}>
                <View style={styles.activeIcon}>{isParcel ? <Package size={20} color={colors.white} /> : <Car size={20} color={colors.white} />}</View>
                <View style={{ flex: 1 }}>
                  <Row gap={6}>
                    <T bold>{String(ride.status).toLowerCase() === 'scheduled' ? 'Scheduled ride' : isParcel ? 'Parcel on the way' : 'Ride in progress'}</T>
                    <Badge label={String(ride.liveStatus || ride.status || 'active').replace(/_/g, ' ')} tone="info" />
                  </Row>
                  <T v="small" lines={1}>
                    To {ride.drop || 'destination'}
                  </T>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Row>
            </Card>
          ) : null}
          {rental ? (
            <Card style={styles.active} onPress={() => router.push({ pathname: '/taxi/rental/confirmed', params: { id: rental._id } })}>
              <Row gap={12}>
                <View style={[styles.activeIcon, { backgroundColor: colors.info }]}>
                  <Bike size={20} color={colors.white} />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold>Rental active</T>
                  <T v="small" lines={1}>
                    {rental.vehicle?.name || rental.vehicleName || 'Your rental'}
                  </T>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Row>
            </Card>
          ) : null}
        </View>

        {banners.length ? (
          <View style={{ marginTop: space.lg }}>
            <PromoBanners banners={banners} height={130} />
          </View>
        ) : null}

        <View style={{ paddingHorizontal: space.lg }}>
          <SectionTitle title="Services" />
          <View style={styles.grid}>
            {SERVICES.map((s) => {
              const Icon = s.icon;
              return (
                <Pressable key={s.key} style={styles.tile} onPress={() => (s.key === 'ride' ? startRide(true) : router.push(s.to as any))}>
                  <LinearGradient colors={s.color as [string, string]} style={styles.tileIcon}>
                    <Icon size={22} color={colors.white} />
                  </LinearGradient>
                  <T v="small" bold center lines={1}>
                    {s.title}
                  </T>
                  <T v="tiny" center lines={1}>
                    {s.sub}
                  </T>
                </Pressable>
              );
            })}
          </View>

          <SectionTitle title="More" />
          <Card padded={false}>
            {[
              { title: 'My rides & trips', to: '/taxi/activity', icon: History },
              { title: 'Bus bookings', to: '/taxi/bus/bookings', icon: Bus },
              { title: 'Promo codes', to: '/taxi/promo', icon: Search },
              { title: 'Ride subscriptions', to: '/taxi/subscriptions', icon: Wallet },
              { title: 'Cab notifications', to: '/taxi/notifications', icon: History },
              { title: 'Help & support tickets', to: '/taxi/support', icon: ShieldAlert },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <Pressable key={m.to} onPress={() => router.push(m.to as any)} style={styles.more}>
                  <Icon size={18} color={colors.primary} />
                  <T bold style={{ flex: 1 }}>
                    {m.title}
                  </T>
                  <ChevronRight size={18} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </Card>
        </View>
      </ScrollView>
      <AppTabBar active="Taxi" />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: space.lg, paddingBottom: space.xl, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  search: { marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 14 },
  now: { backgroundColor: colors.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  active: { marginTop: space.md, borderWidth: 1.5, borderColor: colors.mint },
  activeIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '31%', flexGrow: 1, backgroundColor: colors.card, borderRadius: radius.lg, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', gap: 4, ...shadow },
  tileIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: space.lg },
});

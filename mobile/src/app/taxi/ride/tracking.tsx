import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, HelpCircle, MapPin, MessageCircle, Phone, Share2, ShieldAlert, Star, X } from 'lucide-react-native';
import TaxiMap from '@/components/taxi/TaxiMap';
import { Badge, Button, Card, Chip, Img, Loading, Row, T } from '@/components/ui';
import { taxi } from '@/lib/taxi/api';
import { mergeDriver, normalizeDriver } from '@/lib/taxi/driver';
import { getRoute, haversineMeters, LngLat, toLatLng } from '@/lib/taxi/geo';
import { joinRide, onSocket } from '@/lib/taxi/socket';
import { clearCurrentRide, CurrentRide, getCurrentRide, saveCurrentRide } from '@/lib/taxi/store';
import { colors, radius, shadow, space } from '@/theme';

const DONE = new Set(['arrived', 'completed', 'delivered']);
const STATUS_TEXT: Record<string, string> = {
  accepted: 'Captain is on the way',
  assigned: 'Captain is on the way',
  arriving: 'Captain has arrived at pickup',
  started: 'On the trip',
  ongoing: 'On the trip',
  end_requested: 'Ending the trip',
  arrived: 'You have arrived',
  completed: 'Trip completed',
  cancelled: 'Ride cancelled',
  scheduled: 'Ride scheduled',
};
const REASONS = ['Driver is taking too long', 'Driver asked me to cancel', 'Changed my plans', 'Booked by mistake', 'Other'];

export default function Tracking() {
  const [ride, setRide] = useState<CurrentRide | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [driverPos, setDriverPos] = useState<{ coords: LngLat; heading?: number } | null>(null);
  const [path, setPath] = useState<{ latitude: number; longitude: number }[] | undefined>();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [waitSecs, setWaitSecs] = useState(0);
  const exited = useRef(false);

  const status = String(ride?.liveStatus || ride?.status || 'accepted').toLowerCase();
  const otp = ['started', 'ongoing', 'arrived', 'completed'].includes(status) ? '' : String(ride?.otp || '');

  const finish = useCallback((st: string, snapshot: CurrentRide) => {
    if (exited.current) return;
    exited.current = true;
    saveCurrentRide({ ...snapshot, status: st, liveStatus: st });
    router.replace('/taxi/ride/complete');
  }, []);

  const applyPayload = useCallback(
    (p: any) => {
      setRide((prev) => {
        if (!prev) return prev;
        const st = String(p.liveStatus || p.status || prev.liveStatus || prev.status || 'accepted').toLowerCase();
        const next: CurrentRide = {
          ...prev,
          pickup: p.pickupAddress || prev.pickup,
          drop: p.dropAddress || prev.drop,
          pickupCoords: p.pickupLocation?.coordinates || prev.pickupCoords,
          dropCoords: p.dropLocation?.coordinates || prev.dropCoords,
          status: st,
          liveStatus: st,
          fare: p.fare || prev.fare,
          paymentMethod: p.paymentMethod || prev.paymentMethod,
          otp: p.otp || prev.otp,
          arrivedAt: p.arrivedAt || prev.arrivedAt,
          driverPaymentCollection: p.driverPaymentCollection || prev.driverPaymentCollection,
          pricingSnapshot: p.pricingSnapshot || prev.pricingSnapshot,
          feedback: p.feedback || prev.feedback,
          messages: p.messages || prev.messages,
          driver: p.driver ? mergeDriver(prev.driver, p.driver) : prev.driver,
          vehicleIconUrl: p.vehicleIconUrl || prev.vehicleIconUrl,
        };
        if (DONE.has(st)) setTimeout(() => finish(st, next), 0);
        else if (st === 'cancelled') clearCurrentRide();
        else saveCurrentRide(next);
        return next;
      });
      if (p.lastDriverLocation?.coordinates) setDriverPos({ coords: p.lastDriverLocation.coordinates, heading: p.lastDriverLocation.heading });
    },
    [finish],
  );

  // Load the ride (saved snapshot + server), then subscribe to live updates.
  useEffect(() => {
    let alive = true;
    (async () => {
      const saved = await getCurrentRide();
      if (!saved?.rideId) {
        setLoaded(true);
        return;
      }
      setRide({ ...saved, driver: saved.driver ? normalizeDriver(saved.driver) : saved.driver });
      setLoaded(true);
      const fresh = await taxi.ride(saved.rideId).catch(() => null);
      if (alive && fresh) applyPayload(fresh);
      await joinRide(saved.rideId);
    })();
    return () => {
      alive = false;
    };
  }, [applyPayload]);

  useEffect(() => {
    if (!ride?.rideId) return;
    const id = ride.rideId;
    const offs = [
      onSocket('ride:state', (p: any) => String(p?.rideId) === id && applyPayload(p)),
      onSocket('ride:status:updated', (p: any) => String(p?.rideId) === id && applyPayload(p)),
      onSocket('ride:driver-location:updated', (p: any) => {
        if (String(p?.rideId) === id && p.coordinates) setDriverPos((prev) => ({ coords: p.coordinates, heading: p.heading ?? prev?.heading }));
      }),
    ];
    // Fallback poll in case a socket event is missed.
    const poll = setInterval(async () => {
      const fresh = await taxi.ride(id).catch(() => null);
      if (fresh) applyPayload(fresh);
    }, 15000);
    return () => {
      offs.forEach((o) => o());
      clearInterval(poll);
    };
  }, [ride?.rideId, applyPayload]);

  // Route: driver -> pickup before the trip, pickup/driver -> drop during it.
  const tripStarted = ['started', 'ongoing', 'end_requested'].includes(status);
  const target: LngLat | null | undefined = tripStarted ? ride?.dropCoords : ride?.pickupCoords;
  const from: LngLat | null | undefined = driverPos?.coords || (tripStarted ? ride?.pickupCoords : null);
  const routeKey = `${from?.[0]?.toFixed(3)},${from?.[1]?.toFixed(3)}>${target?.[0]},${target?.[1]}`;
  useEffect(() => {
    if (!from || !target) return;
    let alive = true;
    getRoute([from, target]).then((r) => alive && setPath(r.path));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // Waiting timer once the captain has arrived at pickup.
  useEffect(() => {
    if (status !== 'arriving') return setWaitSecs(0);
    const start = ride?.arrivedAt ? +new Date(ride.arrivedAt) : Date.now();
    const id = setInterval(() => setWaitSecs(Math.max(0, Math.floor((Date.now() - start) / 1000))), 1000);
    return () => clearInterval(id);
  }, [status, ride?.arrivedAt]);

  useFocusEffect(
    useCallback(() => {
      exited.current = false;
    }, []),
  );

  const etaMin = useMemo(() => {
    if (!driverPos?.coords || !target) return null;
    return Math.max(1, Math.round(haversineMeters(driverPos.coords, target) / ((24 * 1000) / 60)));
  }, [driverPos, target]);

  if (!loaded) return <Loading />;
  if (!ride?.rideId) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: 12 }}>
        <T v="h2">No active ride</T>
        <Button title="Book a ride" onPress={() => router.replace('/taxi')} />
      </SafeAreaView>
    );
  }

  const d = normalizeDriver(ride.driver || {});
  const share = () =>
    Share.share({
      message: `I'm on a MY DESTINATION ride with ${d.name} (${d.vehicle} ${d.plate}). From ${ride.pickup} to ${ride.drop}. Status: ${STATUS_TEXT[status] || status}.`,
    });

  const doCancel = async () => {
    setCancelOpen(false);
    await taxi.cancelRide(ride.rideId, reason).catch(() => {});
    await clearCurrentRide();
    router.replace('/taxi');
  };

  const markers = [
    ride.pickupCoords && { key: 'p', coordinate: toLatLng(ride.pickupCoords)!, kind: 'pickup' as const, title: 'Pickup' },
    ride.dropCoords && { key: 'd', coordinate: toLatLng(ride.dropCoords)!, kind: 'drop' as const, title: 'Drop' },
    driverPos && { key: 'drv', coordinate: toLatLng(driverPos.coords)!, kind: 'driver' as const, image: ride.vehicleIconUrl || d.vehicleIconUrl, rotation: driverPos.heading },
  ].filter(Boolean) as any[];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TaxiMap style={{ flex: 1 }} center={toLatLng(driverPos?.coords || ride.pickupCoords)} markers={markers} route={path} zoomDelta={0.025} />
      <SafeAreaView edges={['top']} style={styles.top}>
        <Pressable onPress={() => router.replace('/taxi')} style={styles.round} accessibilityLabel="Back">
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={share} style={styles.round} accessibilityLabel="Share trip">
          <Share2 size={18} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => router.push('/taxi/sos')} style={[styles.round, { backgroundColor: colors.danger }]} accessibilityLabel="SOS">
          <ShieldAlert size={18} color={colors.white} />
        </Pressable>
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="h2">{STATUS_TEXT[status] || 'Your ride'}</T>
              <T v="small">
                {status === 'arriving'
                  ? `Waiting ${Math.floor(waitSecs / 60)}:${String(waitSecs % 60).padStart(2, '0')} · share the OTP to start`
                  : etaMin && !['arriving', 'scheduled'].includes(status)
                    ? `About ${etaMin} min ${tripStarted ? 'to drop' : 'away'}`
                    : status === 'scheduled' && ride.scheduledAt
                      ? new Date(ride.scheduledAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                      : ''}
              </T>
            </View>
            {otp ? (
              <View style={styles.otp}>
                <T v="tiny" color={colors.white}>
                  OTP
                </T>
                <T v="h2" color={colors.white} style={{ letterSpacing: 3 }}>
                  {otp}
                </T>
              </View>
            ) : null}
          </Row>

          <Card>
            <Row gap={12}>
              <Img uri={d.profileImage} style={{ width: 58, height: 58, borderRadius: 29 }} />
              <View style={{ flex: 1 }}>
                <T bold>{d.name}</T>
                <Row gap={4}>
                  <Star size={13} color={colors.accent} fill={colors.accent} />
                  <T v="small">{d.rating}</T>
                </Row>
                <T v="small">{[d.vehicleColor, d.vehicleMake, d.vehicleModel].filter(Boolean).join(' ') || d.vehicle}</T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Badge label={d.plate} tone="neutral" />
                {d.vehicleImage ? <Img uri={d.vehicleImage} style={{ width: 70, height: 40, backgroundColor: 'transparent' }} fit="contain" /> : null}
              </View>
            </Row>
            <Row style={{ marginTop: space.md }}>
              <Button title="Call" small variant="secondary" style={{ flex: 1 }} icon={<Phone size={15} color={colors.primary} />} disabled={!d.phone} onPress={() => Linking.openURL(`tel:${d.phone}`)} />
              <Button title="Chat" small variant="secondary" style={{ flex: 1 }} icon={<MessageCircle size={15} color={colors.primary} />} onPress={() => router.push('/taxi/ride/chat')} />
              <Button title="Help" small variant="secondary" style={{ flex: 1 }} icon={<HelpCircle size={15} color={colors.primary} />} onPress={() => router.push('/taxi/support')} />
            </Row>
          </Card>

          <Card>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <MapPin size={16} color={colors.success} />
              <T v="small" style={{ flex: 1 }}>
                {ride.pickup}
              </T>
            </Row>
            <Row gap={10} style={{ alignItems: 'flex-start', marginTop: 8 }}>
              <MapPin size={16} color={colors.danger} />
              <T v="small" style={{ flex: 1 }}>
                {ride.drop}
              </T>
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
              <T v="small">{String(ride.paymentMethod || 'Cash').toLowerCase() === 'cash' ? 'Pay by cash' : 'Online payment'}</T>
              <T v="h3">₹{Math.round(Number(ride.fare) || 0)}</T>
            </Row>
          </Card>

          {!tripStarted && !DONE.has(status) ? (
            <Button title="Cancel ride" variant="outline" style={{ borderColor: colors.danger }} onPress={() => setCancelOpen(true)} />
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {cancelOpen ? (
        <View style={styles.backdrop}>
          <SafeAreaView edges={['bottom']} style={styles.modal}>
            <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
              <T v="h2">Cancel ride?</T>
              <Pressable onPress={() => setCancelOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </Row>
            <T v="small" style={{ marginBottom: space.md }}>
              A cancellation fee may apply if the captain is already close.
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.lg }}>
              {REASONS.map((r) => (
                <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />
              ))}
            </View>
            <Button
              title="Cancel ride"
              variant="danger"
              onPress={() =>
                Alert.alert('Cancel this ride?', undefined, [
                  { text: 'Keep ride', style: 'cancel' },
                  { text: 'Cancel ride', style: 'destructive', onPress: doCancel },
                ])
              }
            />
          </SafeAreaView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', gap: 10, padding: space.md },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow },
  sheet: { maxHeight: '58%', backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, ...shadow },
  otp: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl },
});

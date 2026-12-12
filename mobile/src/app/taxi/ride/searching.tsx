import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarCheck, Car, CheckCircle2, MapPin, Star, XCircle } from 'lucide-react-native';
import TaxiMap from '@/components/taxi/TaxiMap';
import { Button, Card, Img, Row, T } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { Driver, normalizeDriver } from '@/lib/taxi/driver';
import { toLatLng } from '@/lib/taxi/geo';
import { joinRide, leaveRide, onSocket } from '@/lib/taxi/socket';
import { getTrip, saveCurrentRide } from '@/lib/taxi/store';
import { colors, radius, space } from '@/theme';

type Stage = 'searching' | 'accepted' | 'failed' | 'scheduled';
const CONSUMED = new Set<string>();

export default function Searching() {
  const trip = getTrip();
  const [stage, setStage] = useState<Stage>('searching');
  const [status, setStatus] = useState('Connecting with drivers nearby');
  const [driver, setDriver] = useState<Driver | null>(null);
  const [bids, setBids] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    pricingNegotiationMode: String(trip.pricingNegotiationMode || 'none'),
    userMaxBidFare: Number(trip.userMaxBidFare || trip.fare || 0),
    bidCeilingMaxFare: Number(trip.bidCeilingMaxFare || trip.userMaxBidFare || trip.fare || 0),
    bidStepAmount: Number(trip.bidStepAmount || 10),
  });
  const [busy, setBusy] = useState(false);
  const rideIdRef = useRef('');
  const cancelled = useRef(false);
  const moved = useRef(false);
  const pulse = useRef(new Animated.Value(0)).current;
  const isScheduled = Boolean(trip.scheduledAt);
  const isParcel = trip.serviceType === 'delivery';
  const trackingPath = isParcel ? '/taxi/parcel/tracking' : '/taxi/ride/tracking';

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    const nonce = String(trip.searchNonce || '');
    if (!nonce || CONSUMED.has(nonce) || !trip.pickupCoords || !trip.dropCoords) {
      if (!nonce) router.replace('/taxi');
      return;
    }
    CONSUMED.add(nonce);
    const offs: (() => void)[] = [];
    let pollId: ReturnType<typeof setInterval> | null = null;

    const goTracking = (rideId: string, d: any, snap?: any) => {
      if (moved.current) return;
      moved.current = true;
      const nd = normalizeDriver(d);
      setDriver(nd);
      setStage('accepted');
      setStatus('Captain accepted your ride.');
      const otp = String(snap?.otp || '');
      saveCurrentRide({
        ...trip,
        rideId,
        otp,
        driver: nd,
        pickup: snap?.pickupAddress || trip.pickup,
        drop: snap?.dropAddress || trip.drop,
        pickupCoords: snap?.pickupLocation?.coordinates || trip.pickupCoords,
        dropCoords: snap?.dropLocation?.coordinates || trip.dropCoords,
        fare: snap?.fare || trip.fare,
        vehicleIconUrl: snap?.vehicleIconUrl || trip.vehicleIconUrl,
        status: 'accepted',
        kind: isParcel ? 'parcel' : 'ride',
        serviceType: isParcel ? 'parcel' : trip.serviceType,
      });
      if (pollId) clearInterval(pollId);
      setTimeout(() => router.replace(trackingPath), 2000);
    };

    const active = async () => {
      const r = await (isParcel ? taxi.activeDelivery() : taxi.activeRide()).catch(() => null);
      return r?.rideId || r?._id ? r : null;
    };

    offs.push(
      onSocket('rideSearchUpdate', ({ matchedDrivers, radius }: any) => {
        const km = radius ? (Number(radius) / 1000).toFixed(1) : '';
        setStatus(matchedDrivers > 0 ? `${matchedDrivers} captain${matchedDrivers > 1 ? 's' : ''} notified within ${km} km · waiting for acceptance` : `Searching within ${km} km`);
      }),
      onSocket('rideAccepted', ({ driver: d, rideId }: any) => goTracking(String(rideId || rideIdRef.current), d)),
      onSocket('rideBidUpdated', ({ rideId, bid, userMaxBidFare, bidStepAmount }: any) => {
        if (String(rideId) !== rideIdRef.current) return;
        if (bid) setBids((cur) => [...cur.filter((b) => b.id !== bid.id), bid].sort((a, b) => Number(a.bidFare || 0) - Number(b.bidFare || 0)));
        setSummary((s) => ({ ...s, userMaxBidFare: Number(userMaxBidFare || s.userMaxBidFare), bidStepAmount: Number(bidStepAmount || s.bidStepAmount) }));
        setStatus('Drivers are sending fare offers.');
      }),
      onSocket('rideBiddingUpdated', ({ rideId, userMaxBidFare, bidStepAmount, pricingNegotiationMode, bidCeilingMaxFare, fare }: any) => {
        if (String(rideId) !== rideIdRef.current) return;
        setSummary((s) => ({
          pricingNegotiationMode: String(pricingNegotiationMode || s.pricingNegotiationMode),
          userMaxBidFare: Number(userMaxBidFare || fare || s.userMaxBidFare),
          bidCeilingMaxFare: Number(bidCeilingMaxFare || s.bidCeilingMaxFare),
          bidStepAmount: Number(bidStepAmount || s.bidStepAmount),
        }));
      }),
      onSocket('ride:state', (p: any) => {
        if (String(p?.rideId) === rideIdRef.current && (p.status === 'accepted' || p.liveStatus === 'accepted')) goTracking(rideIdRef.current, p.driver, p);
      }),
      onSocket('ride:status:updated', async (p: any) => {
        if (String(p?.rideId) !== rideIdRef.current) return;
        if (p.status === 'accepted' || p.liveStatus === 'accepted') {
          const r = await active();
          goTracking(rideIdRef.current, r?.driver, r || p);
        }
      }),
      onSocket('rideCancelled', ({ reason }: any) => {
        setStatus(reason || 'No drivers accepted the ride request.');
        setStage('failed');
      }),
      onSocket('errorMessage', ({ message }: any) => setStatus(message || 'Could not request ride.')),
    );

    (async () => {
      try {
        const res = isParcel
          ? await taxi.createDelivery({
              pickup: trip.pickupCoords,
              drop: trip.dropCoords,
              pickupAddress: trip.pickup,
              dropAddress: trip.drop,
              fare: trip.fare ?? null,
              vehicleTypeId: trip.vehicleTypeIds?.[0],
              vehicleTypeIds: trip.vehicleTypeIds || [],
              vehicleIconType: trip.vehicleIconType || 'bike',
              vehicleIconUrl: trip.vehicleIconUrl || '',
              paymentMethod: trip.paymentMethod || 'Cash',
              type: 'parcel',
              parcel: trip.parcel,
            })
          : await taxi.createRide({
          pickup: trip.pickupCoords,
          drop: trip.dropCoords,
          pickupAddress: trip.pickup,
          dropAddress: trip.drop,
          fare: trip.baseFare || trip.fare,
          estimatedDistanceMeters: trip.estimatedDistanceMeters || 0,
          estimatedDurationMinutes: trip.estimatedDurationMinutes || 0,
          vehicleTypeId: trip.vehicleTypeId,
          vehicleTypeIds: trip.vehicleTypeId ? [trip.vehicleTypeId] : [],
          vehicleIconType: trip.vehicleIconType,
          vehicleIconUrl: trip.vehicleIconUrl || '',
          paymentMethod: trip.paymentMethod || 'Cash',
          serviceType: trip.serviceType || 'ride',
          intercity: trip.intercity || undefined,
          promo_code: trip.promo_code || '',
          service_location_id: trip.service_location_id || '',
          transport_type: trip.transport_type || 'taxi',
          bookingMode: trip.bookingMode || 'normal',
          userMaxBidFare: trip.userMaxBidFare || trip.fare,
          bidStepAmount: trip.bidStepAmount || 10,
          scheduledAt: trip.scheduledAt || null,
        });
        const ride = res?.data?.ride || res?.ride || res?.data || res;
        const rideId = String(ride?.rideId || ride?._id || ride?.id || res?.realtime?.rideId || res?.data?.realtime?.rideId || res?.rideId || '');
        if (!rideId) throw { message: 'Could not create the request. Please try again.' };
        if (cancelled.current) {
          if (rideId) taxi.cancelRide(rideId).catch(() => {});
          return;
        }
        rideIdRef.current = rideId;
        if ((ride?.pricingNegotiationMode || trip.pricingNegotiationMode) === 'driver_bid') {
          taxi.rideBids(rideId).then((d) => setBids(Array.isArray(d?.bids) ? d.bids : [])).catch(() => {});
        }
        if (isScheduled && (ride?.pricingNegotiationMode || 'none') === 'none') {
          setStage('scheduled');
          setStatus('Your ride has been scheduled successfully.');
          return;
        }
        await joinRide(rideId);
        const check = async () => {
          const r = await active();
          if (r && String(r.rideId || r._id) === rideId && ['accepted', 'arriving', 'started', 'ongoing'].includes(String(r.status || r.liveStatus).toLowerCase())) goTracking(rideId, r.driver, r);
        };
        pollId = setInterval(check, 5000);
        check();
        setStatus(
          (ride?.pricingNegotiationMode || trip.pricingNegotiationMode) === 'driver_bid'
            ? 'Booking created. Waiting for driver bids…'
            : 'Booking created. Notifying nearby drivers…',
        );
      } catch (e) {
        setStatus(errorMessage(e, isScheduled ? 'Could not schedule this ride.' : 'Could not create ride request.'));
        setStage('failed');
      }
    })();

    return () => {
      offs.forEach((off) => off());
      if (pollId) clearInterval(pollId);
      if (!moved.current && rideIdRef.current) leaveRide(rideIdRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancel = () =>
    Alert.alert(isParcel ? 'Cancel this delivery request?' : 'Cancel this ride request?', undefined, [
      { text: 'Keep searching', style: 'cancel' },
      {
        text: isParcel ? 'Cancel delivery' : 'Cancel ride',
        style: 'destructive',
        onPress: async () => {
          cancelled.current = true;
          if (rideIdRef.current) await taxi.cancelRide(rideIdRef.current).catch(() => {});
          router.replace('/taxi');
        },
      },
    ]);

  const raiseFare = async () => {
    if (!rideIdRef.current) return;
    setBusy(true);
    try {
      const d = await taxi.raiseBidCeiling(rideIdRef.current, 1);
      const r = d?.ride || d;
      setSummary((s) => ({ ...s, userMaxBidFare: Number(r?.userMaxBidFare || s.userMaxBidFare + s.bidStepAmount) }));
      setStatus('Fare raised. Notifying drivers again…');
    } catch (e) {
      setStatus(errorMessage(e, 'Could not raise the fare.'));
    } finally {
      setBusy(false);
    }
  };

  const acceptBid = async (bidId: string) => {
    setBusy(true);
    try {
      await taxi.acceptBid(rideIdRef.current, bidId);
      setStatus('Confirming your selected offer…');
    } catch (e) {
      setStatus(errorMessage(e, 'Could not accept this offer.'));
    } finally {
      setBusy(false);
    }
  };

  const ring = (delay: number) => ({
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6 + delay, 2.4 + delay] }) }],
  });

  const markers = [
    trip.pickupCoords && { key: 'p', coordinate: toLatLng(trip.pickupCoords)!, kind: 'pickup' as const },
    trip.dropCoords && { key: 'd', coordinate: toLatLng(trip.dropCoords)!, kind: 'drop' as const },
  ].filter(Boolean) as any[];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ height: 300 }}>
        <TaxiMap style={StyleSheet.absoluteFill} center={toLatLng(trip.pickupCoords)} markers={markers} route={trip.routePath} zoomDelta={0.03} />
        {stage === 'searching' ? (
          <View pointerEvents="none" style={styles.pulseWrap}>
            <Animated.View style={[styles.pulse, ring(0)]} />
            <Animated.View style={[styles.pulse, ring(0.4)]} />
            <View style={styles.car}>
              <Car size={22} color={colors.white} />
            </View>
          </View>
        ) : null}
      </View>
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
          {stage === 'accepted' && driver ? (
            <>
              <Row gap={8}>
                <CheckCircle2 size={24} color={colors.success} />
                <T v="h2">Captain found!</T>
              </Row>
              <Card>
                <Row gap={12}>
                  <Img uri={driver.profileImage} style={{ width: 56, height: 56, borderRadius: 28 }} />
                  <View style={{ flex: 1 }}>
                    <T bold>{driver.name}</T>
                    <Row gap={4}>
                      <Star size={13} color={colors.accent} fill={colors.accent} />
                      <T v="small">{driver.rating}</T>
                    </Row>
                    <T v="small">
                      {driver.vehicle} · {driver.plate}
                    </T>
                  </View>
                </Row>
              </Card>
              <T v="small" center>
                Opening live tracking…
              </T>
            </>
          ) : stage === 'scheduled' ? (
            <>
              <Row gap={8}>
                <CalendarCheck size={24} color={colors.success} />
                <T v="h2">Ride scheduled</T>
              </Row>
              <T>
                Pickup on{' '}
                {new Date(String(trip.scheduledAt)).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. We'll assign a captain before your pickup time.
              </T>
              <Button title="View my rides" onPress={() => router.replace('/taxi/activity')} />
              <Button title="Back to home" variant="outline" onPress={() => router.replace('/taxi')} />
            </>
          ) : stage === 'failed' ? (
            <>
              <Row gap={8}>
                <XCircle size={24} color={colors.danger} />
                <T v="h2">No captain yet</T>
              </Row>
              <T color={colors.textMuted}>{status}</T>
              <Button title="Try again" onPress={() => router.replace('/taxi/ride/select-vehicle')} />
              <Button title="Back to home" variant="outline" onPress={() => router.replace('/taxi')} />
            </>
          ) : (
            <>
              <T v="h2">{isScheduled ? 'Scheduling your ride…' : isParcel ? 'Finding a delivery partner' : 'Finding your captain'}</T>
              <T color={colors.textMuted}>{status}</T>
              <Card>
                <Row gap={10} style={{ alignItems: 'flex-start' }}>
                  <MapPin size={16} color={colors.success} />
                  <T v="small" style={{ flex: 1 }} lines={2}>
                    {trip.pickup}
                  </T>
                </Row>
                <Row gap={10} style={{ alignItems: 'flex-start', marginTop: 8 }}>
                  <MapPin size={16} color={colors.danger} />
                  <T v="small" style={{ flex: 1 }} lines={2}>
                    {trip.drop}
                  </T>
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: space.md }}>
                  <T v="small">
                    {trip.vehicle?.name || 'Ride'} · {trip.paymentMethod === 'Cash' ? 'Cash' : 'Online'}
                  </T>
                  <T bold>₹{Math.round(summary.userMaxBidFare || Number(trip.fare) || 0)}</T>
                </Row>
              </Card>

              {summary.pricingNegotiationMode === 'driver_bid' ? (
                <>
                  <T v="h3">Driver offers</T>
                  {bids.length ? (
                    bids.map((b) => (
                      <Card key={b.id}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <View style={{ flex: 1 }}>
                            <T bold>{b.driver?.name || b.driverName || 'Captain'}</T>
                            <T v="tiny">{[b.driver?.vehicleNumber || b.vehicleNumber, b.driver?.rating ? `★ ${b.driver.rating}` : ''].filter(Boolean).join(' · ')}</T>
                          </View>
                          <T v="h3" style={{ marginRight: 10 }}>
                            ₹{Math.round(b.bidFare || 0)}
                          </T>
                          <Button title="Accept" small loading={busy} onPress={() => acceptBid(b.id)} />
                        </Row>
                      </Card>
                    ))
                  ) : (
                    <T v="small">Waiting for offers…</T>
                  )}
                </>
              ) : null}

              {summary.pricingNegotiationMode !== 'none' && summary.userMaxBidFare + summary.bidStepAmount <= (summary.bidCeilingMaxFare || Infinity) ? (
                <Button title={`Raise fare by ₹${summary.bidStepAmount}`} variant="secondary" loading={busy} onPress={raiseFare} />
              ) : null}
              <Button title={isParcel ? 'Cancel delivery' : 'Cancel ride'} variant="outline" style={{ borderColor: colors.danger }} onPress={cancel} />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  pulseWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pulse: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: colors.coral },
  car: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, marginTop: -20, backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
});

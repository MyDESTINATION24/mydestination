import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import * as WebBrowser from 'expo-web-browser';
import { Banknote, Check, CheckCircle2, MessageCircle, Navigation, Phone, QrCode, ShieldAlert, Star } from 'lucide-react-native';
import TaxiMap from '@/components/TaxiMap';
import OtpInput from '@/components/OtpInput';
import { Button, Img, T } from '@/components/ui';
import { colors, radius, rupees, shadow, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import * as socket from '@/lib/socket';
import { Coords, lastCoords, metersBetween, toLatLng } from '@/lib/location';
import { fetchActiveJob, jobTitle, jobType } from '@/lib/jobs';
import { getRoute } from '@/lib/taxi/geo';
import { storage } from '@/lib/storage';

type Phase = 'to_pickup' | 'otp_verification' | 'in_trip' | 'payment_confirm' | 'review' | 'cancelled';
const ARRIVAL_RADIUS_METERS = 100;
const phaseKey = (id: string) => `drv_trip_phase_${id}`;

const phaseFromJob = (job: any, stored?: string | null): Phase => {
  const live = String(job?.liveStatus || job?.status || '').toLowerCase();
  if (live === 'cancelled' || live === 'canceled') return 'cancelled';
  if (stored && ['to_pickup', 'otp_verification', 'in_trip', 'payment_confirm', 'review'].includes(stored)) return stored as Phase;
  if (live === 'arriving') return 'otp_verification';
  if (live === 'started' || live === 'ongoing') return 'in_trip';
  if (live === 'arrived') return 'payment_confirm';
  if (live === 'completed') return 'review';
  return 'to_pickup';
};

const collection = (mode: string, status: string, qr: any) => {
  const m = String(mode || '').toLowerCase();
  if (!m) return undefined;
  if (m === 'online') return { method: 'online', source: 'driver_qr', qrId: qr?.id || '', status: status === 'success' ? 'paid' : 'pending', paidAt: status === 'success' ? new Date().toISOString() : null };
  if (m === 'cash') return { method: 'cash', source: 'driver_cash', status: 'paid', paidAt: new Date().toISOString() };
  return { method: m, status: status === 'success' ? 'paid' : 'pending', paidAt: status === 'success' ? new Date().toISOString() : null };
};

/** Website ActiveTrip: pickup → PIN → trip → collect payment (cash / QR) → rate. */
export default function ActiveTrip() {
  useKeepAwake();
  const params = useLocalSearchParams<{ rideId?: string; type?: string }>();
  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhaseState] = useState<Phase>('to_pickup');
  const [me, setMe] = useState<Coords | null>(lastCoords());
  const [heading, setHeading] = useState(0);
  const [route, setRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [guard, setGuard] = useState('');
  const [payMode, setPayMode] = useState('');
  const [payStatus, setPayStatus] = useState<'pending' | 'qr_generated' | 'success'>('pending');
  const [qr, setQr] = useState<any>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState('');
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const rideId = String(job?.rideId || params.rideId || '');
  const type = jobType(job || { type: params.type });
  const isParcel = type === 'parcel';

  const setPhase = useCallback(
    (p: Phase) => {
      setPhaseState(p);
      if (rideId) storage.set(phaseKey(rideId), p).catch(() => {});
    },
    [rideId],
  );

  const exit = useCallback(
    (message?: string) => {
      if (rideId) storage.remove(phaseKey(rideId)).catch(() => {});
      if (message) Alert.alert('Trip ended', message);
      if (router.canGoBack()) router.back();
      else router.replace('/(driver)/home');
    },
    [rideId],
  );

  // Load the job (and restore the phase after an app restart).
  useEffect(() => {
    (async () => {
      try {
        const j = (await fetchActiveJob(params.type === 'parcel' ? 'parcel' : 'ride').catch(() => null)) || (await fetchActiveJob(params.type === 'parcel' ? 'ride' : 'parcel').catch(() => null));
        if (!j?.rideId) {
          exit('This trip is no longer active.');
          return;
        }
        setJob(j);
        const stored = await storage.get(phaseKey(j.rideId));
        const p = phaseFromJob(j, stored);
        if (p === 'cancelled') exit('Ride was cancelled.');
        else setPhaseState(p);
      } finally {
        setLoading(false);
      }
    })();
  }, [params.type, exit]);

  // Live updates for this ride.
  useEffect(() => {
    if (!rideId) return;
    socket.connectSocket();
    socket.joinRide(rideId);
    const closed = (p: any = {}) => {
      if (String(p.rideId || '') === rideId) exit(p.message || 'Ride was cancelled by the user.');
    };
    const offs = [
      socket.on('rideRequestClosed', closed),
      socket.on('rideCancelled', closed),
      socket.on('ride:status:updated', (p: any = {}) => {
        if (String(p.rideId || '') !== rideId) return;
        const s = String(p.liveStatus || p.status || '').toLowerCase();
        if (s === 'cancelled' || s === 'canceled') exit('Ride was cancelled by the user.');
      }),
      socket.on('ride:state', (p: any) => {
        if (!p) return exit('Ride was cancelled or is no longer active.');
        if (String(p.rideId || p._id || '') !== rideId) return;
        const s = String(p.liveStatus || p.status || '').toLowerCase();
        if (s === 'cancelled' || s === 'canceled') exit('Ride was cancelled by the user.');
        else setJob((cur: any) => ({ ...(cur || {}), ...p }));
      }),
    ];
    return () => {
      offs.forEach((o) => o());
      socket.leaveRide(rideId);
    };
  }, [rideId, exit]);

  // Driver GPS → rider (ride:driver-location:update) while the trip screen is open.
  useEffect(() => {
    if (!rideId) return;
    let sub: Location.LocationSubscription | null = null;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 8 }, (pos) => {
      const c: Coords = [pos.coords.longitude, pos.coords.latitude];
      const h = Number.isFinite(pos.coords.heading) ? Number(pos.coords.heading) : 0;
      setMe(c);
      setHeading(h);
      socket.emit('ride:driver-location:update', { rideId, coordinates: c, heading: Math.round(((h % 360) + 360) % 360), simulated: false });
      socket.emit('locationUpdate', { coordinates: c });
    })
      .then((s) => (sub = s))
      .catch(() => {});
    return () => sub?.remove();
  }, [rideId]);

  const pickup = toLatLng(job?.pickupLocation);
  const drop = toLatLng(job?.dropLocation);
  const meLL = toLatLng(me);
  const target = phase === 'to_pickup' || phase === 'otp_verification' ? pickup : drop;
  const pickupMeters = me && job?.pickupLocation?.coordinates ? metersBetween(me, job.pickupLocation.coordinates) : Infinity;
  const dropMeters = me && job?.dropLocation?.coordinates ? metersBetween(me, job.dropLocation.coordinates) : Infinity;

  // Route line from the driver to the current target (refreshed every ~200 m).
  const routeKey = meLL && target ? `${phase}:${Math.round(meLL.latitude * 500)}:${Math.round(meLL.longitude * 500)}` : '';
  useEffect(() => {
    if (!routeKey || !me || !target) return;
    getRoute([me, [target.longitude, target.latitude]])
      .then((r) => setRoute(r.path))
      .catch(() => setRoute([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const markers = useMemo(() => {
    const m: any[] = [];
    if (meLL) m.push({ key: 'me', coordinate: meLL, kind: 'driver', rotation: heading });
    if (pickup && (phase === 'to_pickup' || phase === 'otp_verification')) m.push({ key: 'p', coordinate: pickup, kind: 'pickup', title: 'Pickup' });
    if (drop) m.push({ key: 'd', coordinate: drop, kind: 'drop', title: 'Drop' });
    return m;
  }, [meLL, pickup, drop, phase, heading]);

  const publish = (status: string, mode = '') => {
    if (!rideId) return;
    const c = status === 'completed' ? collection(mode || payMode, payStatus, qr) : undefined;
    socket.emit('ride:status:update', { rideId, status, paymentMethod: mode || undefined, ...(c ? { driverPaymentCollection: c } : {}) });
  };

  const navigateTo = (ll: { latitude: number; longitude: number } | null) => {
    if (!ll) return;
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${ll.latitude},${ll.longitude}&travelmode=driving`);
  };

  const user = isParcel
    ? { name: job?.parcel?.senderName || 'Sender', phone: job?.parcel?.senderMobile || '' }
    : { name: job?.user?.name || 'Passenger', phone: job?.user?.phone || '' };
  const fare = Number(job?.fare || 0);
  const expectedOtp = String(job?.otp || '');
  const pricing = job?.pricingSnapshot || {};
  const allowed = (() => {
    const items = Array.isArray(pricing.allowed_payment_methods) ? pricing.allowed_payment_methods : [];
    const n = [...new Set(items.map((i: any) => String(i || '').toLowerCase()).filter((i: string) => i === 'cash' || i === 'online'))] as string[];
    return n.length ? n : ['cash', 'online'];
  })();

  const markArrived = () => {
    if (pickupMeters > ARRIVAL_RADIUS_METERS) {
      setGuard(`Reach within ${ARRIVAL_RADIUS_METERS} m of the pickup point first (${Number.isFinite(pickupMeters) ? Math.round(pickupMeters) + ' m away' : 'location unknown'}).`);
      return;
    }
    setGuard('');
    setPhase('otp_verification');
    publish('arriving');
  };

  const startTrip = async (code = otp) => {
    if (code.length !== 4) return setOtpError('Enter the full 4 digit PIN.');
    if (expectedOtp && code !== expectedOtp) return setOtpError('Wrong PIN. Ask the passenger again.');
    setOtpError('');
    setPhase('in_trip');
    try {
      await req.patch(`/rides/${rideId}/status`, { status: 'started' });
    } catch {
      // socket below reconciles
    }
    publish('started');
  };

  const arrivedAtDrop = () => {
    if (isParcel && dropMeters > ARRIVAL_RADIUS_METERS) {
      setGuard('Reach within 100 meters of the receiver before delivering the parcel.');
      return;
    }
    setGuard('');
    publish('arrived');
    setPayMode('');
    setQr(null);
    setQrError('');
    setPayStatus('pending');
    setPhase('payment_confirm');
  };

  const generateQr = async () => {
    if (!rideId || !fare) return setQrError('Ride fare is missing.');
    setQrBusy(true);
    setQrError('');
    setQr(null);
    try {
      const q = unwrap(await req.post('/drivers/payments/qr', { rideId, amount: fare }));
      if (!q?.imageUrl) throw new Error('Payment QR image was not returned.');
      setQr(q);
      setPayStatus('qr_generated');
    } catch (e) {
      setPayStatus('pending');
      setQrError(errorMessage(e, 'Could not generate payment QR.'));
    } finally {
      setQrBusy(false);
    }
  };

  // Poll the QR payment every 3 s.
  const qrRef = useRef(qr);
  qrRef.current = qr;
  useEffect(() => {
    if (payStatus !== 'qr_generated' || !qr?.id) return;
    const check = async () => {
      try {
        const s = unwrap(await req.get('/drivers/payments/qr/status', { params: { rideId } }));
        if (s?.paid || ['paid', 'captured', 'completed'].includes(String(s?.status || '').toLowerCase())) {
          setQr({ ...(qrRef.current || {}), status: s.status, paidAt: s.paidAt || Date.now() });
          setQrError('');
          setPayStatus('success');
        }
      } catch (e: any) {
        if (e?.message) setQrError(e.message);
      }
    };
    check();
    const t = setInterval(check, 3000);
    return () => clearInterval(t);
  }, [payStatus, qr?.id, rideId]);

  const selectMode = (m: string) => {
    setPayMode(m);
    if (m === 'online') generateQr();
    else {
      setQr(null);
      setQrError('');
      setPayStatus('success');
    }
  };

  const complete = async (mode: string) => {
    setBusy(true);
    try {
      await req.patch(`/rides/${rideId}/status`, { status: 'completed', paymentMethod: mode || undefined, driverPaymentCollection: collection(mode, payStatus, qr) });
    } catch {
      // socket publish is the realtime fallback
    }
    publish('completed', mode);
    setBusy(false);
    setPhase('review');
  };

  if (loading || !job) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
        <T v="small" style={{ marginTop: space.md }}>
          Loading your trip…
        </T>
      </View>
    );
  }

  const title = phase === 'to_pickup' ? 'Heading to pickup' : phase === 'otp_verification' ? 'Verify PIN' : phase === 'in_trip' ? 'On trip' : phase === 'payment_confirm' ? 'Collect payment' : 'Complete';

  return (
    <View style={{ flex: 1, backgroundColor: '#E5E7EB' }}>
      <TaxiMap style={StyleSheet.absoluteFill} center={meLL || target} markers={markers} route={route} fitToMarkers zoomDelta={0.02} />
      <SafeAreaView edges={['top']} style={styles.top}>
        <View style={styles.phasePill}>
          <T v="tiny" bold color={colors.accent}>
            {jobTitle(type).toUpperCase()} · {title.toUpperCase()}
          </T>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable style={styles.sos} onPress={() => Linking.openURL('tel:112')} accessibilityLabel="Emergency SOS">
          <ShieldAlert size={20} color={colors.white} />
        </Pressable>
      </SafeAreaView>

      <View style={styles.sheet}>
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
          {phase !== 'review' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Img uri={job?.user?.profileImage || job?.user?.image} style={{ width: 46, height: 46, borderRadius: 23 }} />
              <View style={{ flex: 1 }}>
                <T bold>{user.name}</T>
                <T v="tiny">
                  {rupees(fare)} · {String(job?.paymentMethod || 'cash').toUpperCase()}
                </T>
              </View>
              {user.phone ? (
                <Pressable style={styles.iconBtn} onPress={() => Linking.openURL(`tel:${user.phone}`)} accessibilityLabel="Call">
                  <Phone size={18} color={colors.text} />
                </Pressable>
              ) : null}
              <Pressable style={styles.iconBtn} onPress={() => router.push({ pathname: '/chat', params: { rideId, name: user.name, phone: user.phone } })} accessibilityLabel="Chat">
                <MessageCircle size={18} color={colors.text} />
              </Pressable>
            </View>
          ) : null}

          {phase === 'to_pickup' || phase === 'in_trip' ? (
            <View style={styles.route}>
              <T v="tiny" bold color={colors.textMuted}>
                {phase === 'to_pickup' ? 'PICKUP' : isParcel ? 'DELIVER TO' : 'DROP'}
              </T>
              <T bold lines={2}>
                {phase === 'to_pickup' ? job?.pickupAddress || 'Pickup point' : job?.dropAddress || 'Drop point'}
              </T>
              {isParcel && phase === 'in_trip' && job?.parcel?.receiverName ? (
                <T v="small">
                  Receiver: {job.parcel.receiverName} {job.parcel.receiverMobile ? `· ${job.parcel.receiverMobile}` : ''}
                </T>
              ) : null}
              <T v="tiny" style={{ marginTop: 4 }}>
                {phase === 'to_pickup'
                  ? Number.isFinite(pickupMeters)
                    ? `${pickupMeters < 1000 ? Math.round(pickupMeters) + ' m' : (pickupMeters / 1000).toFixed(1) + ' km'} away`
                    : 'Locating…'
                  : Number.isFinite(dropMeters)
                    ? `${dropMeters < 1000 ? Math.round(dropMeters) + ' m' : (dropMeters / 1000).toFixed(1) + ' km'} to go`
                    : ''}
              </T>
            </View>
          ) : null}

          {guard ? (
            <T v="small" color={colors.danger}>
              {guard}
            </T>
          ) : null}

          {phase === 'to_pickup' ? (
            <>
              <Button title="Navigate to pickup" variant="secondary" icon={<Navigation size={16} color={colors.primary} />} onPress={() => navigateTo(pickup)} />
              <Button title={isParcel ? 'Arrived at sender' : 'Arrived at pickup'} onPress={markArrived} />
            </>
          ) : null}

          {phase === 'otp_verification' ? (
            <>
              <T v="h3">Ask the {isParcel ? 'sender' : 'passenger'} for the 4-digit PIN</T>
              <OtpInput
                length={4}
                value={otp}
                onChange={(v) => {
                  setOtp(v);
                  setOtpError('');
                  if (v.length === 4) startTrip(v);
                }}
              />
              {otpError ? (
                <T v="small" color={colors.danger}>
                  {otpError}
                </T>
              ) : null}
              <Button title="Submit PIN" onPress={() => startTrip()} />
              <Button
                title="Back to pickup"
                variant="ghost"
                onPress={() => {
                  setPhase('to_pickup');
                  publish('accepted');
                }}
              />
            </>
          ) : null}

          {phase === 'in_trip' ? (
            <>
              <Button title="Navigate to drop" variant="secondary" icon={<Navigation size={16} color={colors.primary} />} onPress={() => navigateTo(drop)} />
              <Button title={isParcel ? 'Deliver parcel' : 'Arrived at destination'} onPress={arrivedAtDrop} />
            </>
          ) : null}

          {phase === 'payment_confirm' ? (
            <>
              <View style={{ alignItems: 'center', gap: 4 }}>
                <View style={[styles.payIcon, payStatus === 'success' && { backgroundColor: colors.successSoft }]}>
                  {payStatus === 'success' ? <Check size={30} color={colors.success} /> : <QrCode size={30} color={colors.text} />}
                </View>
                <T v="h2">{payStatus === 'success' ? 'Payment success!' : `Collect ${rupees(fare)}`}</T>
                <T v="small">{payStatus === 'success' ? 'Ready to close this trip' : 'Choose how the rider is paying'}</T>
              </View>
              {payStatus === 'pending' ? (
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  {[
                    { id: 'cash', label: 'Cash', Icon: Banknote },
                    { id: 'online', label: 'Online QR', Icon: QrCode },
                  ]
                    .filter((m) => allowed.includes(m.id))
                    .map((m) => (
                      <Pressable key={m.id} disabled={qrBusy} onPress={() => selectMode(m.id)} style={[styles.mode, payMode === m.id && { borderColor: colors.primary, backgroundColor: colors.accentSoft }]}>
                        <m.Icon size={22} color={colors.text} />
                        <T bold>{m.id === 'online' && qrBusy ? 'Generating…' : m.label}</T>
                      </Pressable>
                    ))}
                </View>
              ) : null}
              {qrError ? (
                <T v="small" color={colors.danger}>
                  {qrError}
                </T>
              ) : null}
              {payStatus === 'qr_generated' && qr?.imageUrl ? (
                <View style={{ alignItems: 'center', gap: space.sm }}>
                  <Img uri={qr.imageUrl} style={{ width: 220, height: 220 }} fit="contain" />
                  <T v="tiny">Ask the rider to scan. This updates automatically when paid.</T>
                  {qr.linkUrl ? <Button small variant="ghost" title="Open payment link" onPress={() => WebBrowser.openBrowserAsync(qr.linkUrl)} /> : null}
                  <Button small variant="ghost" title="Switch to cash" onPress={() => selectMode('cash')} />
                </View>
              ) : null}
              {payMode === 'cash' && payStatus === 'success' ? (
                <Button title="Cash received" loading={busy} icon={<Banknote size={18} color={colors.white} />} onPress={() => complete('cash')} />
              ) : (
                <Button title={payStatus === 'success' ? 'Finalize earnings' : 'Waiting for payment…'} disabled={payStatus !== 'success'} loading={busy} onPress={() => complete(payMode || job?.paymentMethod || '')} />
              )}
            </>
          ) : null}

          {phase === 'review' ? (
            <View style={{ alignItems: 'center', gap: space.md }}>
              <CheckCircle2 size={48} color={colors.success} />
              <T v="h2">Trip completed</T>
              <T v="small">You earned {rupees(fare)}. Rate your {isParcel ? 'sender' : 'rider'}.</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Pressable key={s} onPress={() => setRating(s)} hitSlop={6}>
                    <Star size={32} color={colors.accent} fill={s <= rating ? colors.accent : 'transparent'} />
                  </Pressable>
                ))}
              </View>
              <Button title="Done" style={{ alignSelf: 'stretch' }} onPress={() => exit()} />
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm },
  phasePill: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  sos: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', ...shadow },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '62%', backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, ...shadow },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  route: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.md },
  payIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  mode: { flex: 1, alignItems: 'center', gap: 6, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
});

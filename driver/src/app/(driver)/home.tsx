import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Calendar, Camera, ChevronDown, ChevronUp, Crosshair, Power, Wallet, Wifi, WifiOff } from 'lucide-react-native';
import TaxiMap from '@/components/TaxiMap';
import { Button, Img, T } from '@/components/ui';
import { colors, radius, rupees, shadow, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { useDuty } from '@/lib/duty';
import { errorMessage, listOf, req } from '@/lib/api';
import { toLatLng } from '@/lib/location';
import { distanceLabel, formatDateTime, jobTitle, jobType } from '@/lib/jobs';
import { pickImage } from '@/lib/pickImage';
import { uploadImage } from '@/lib/documents';

const km = (m: number) => {
  const v = Number(m || 0) / 1000;
  return v <= 0 ? '0 km' : v >= 10 ? `${Math.round(v)} km` : `${v.toFixed(1)} km`;
};
const hm = (s: number) => `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

/** Website DriverHome: map, duty toggle, today's summary, scheduled rides, notifications, wallet. */
export default function DriverHome() {
  const { driver } = useAuth();
  const d = useDuty();
  const [expanded, setExpanded] = useState(true);
  const [confirmOff, setConfirmOff] = useState(false);
  const [scheduled, setScheduled] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [selfieBusy, setSelfieBusy] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadSide = useCallback(async () => {
    req
      .get('/drivers/scheduled-rides', { params: { limit: 20 } })
      .then((b) =>
        setScheduled(
          listOf(b)
            .filter((r) => r?.scheduledAt)
            .sort((a, b2) => new Date(a.scheduledAt).getTime() - new Date(b2.scheduledAt).getTime()),
        ),
      )
      .catch(() => setScheduled([]));
    req
      .get('/drivers/notifications')
      .then((b) => setUnread(listOf(b).filter((n) => !n.read && !n.isRead).length))
      .catch(() => setUnread(0));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSide();
      const t = setInterval(loadSide, 30000);
      return () => clearInterval(t);
    }, [loadSide]),
  );

  // Live "active" time ticks while online.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!d.isOnline) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [d.isOnline]);
  useEffect(() => setTick(0), [d.summary.activeSeconds]);
  const activeSeconds = d.summary.activeSeconds + (d.isOnline ? tick : 0);

  const center = toLatLng(d.coords);
  const markers = useMemo(() => (center ? [{ key: 'me', coordinate: center, kind: 'driver' as const, image: driver?.vehicleIconUrl }] : []), [center, driver?.vehicleIconUrl]);

  const toggle = () => {
    if (d.toggling) return;
    if (d.isOnline) setConfirmOff(true);
    else d.goOnline();
  };

  const takeSelfie = async () => {
    setSelfieBusy(true);
    try {
      const img = await pickImage(true, { quality: 0.6 });
      if (!img) return;
      const url = await uploadImage(img.dataUrl, 'driver-online-selfies');
      await d.goOnline(url);
    } catch (e) {
      d.setStatus(errorMessage(e, 'Selfie upload failed'));
    } finally {
      setSelfieBusy(false);
    }
  };

  const cancelScheduled = (ride: any) => {
    Alert.alert('Cancel scheduled ride?', 'The rider will be notified immediately.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel ride',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            await req.post(`/drivers/scheduled-rides/${ride.rideId}/cancel`, {});
            setSelected(null);
            loadSide();
          } catch (e) {
            Alert.alert('Could not cancel', errorMessage(e));
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const name = driver?.name || driver?.fullName || 'Driver';
  return (
    <View style={{ flex: 1, backgroundColor: '#E5E7EB' }}>
      <TaxiMap style={StyleSheet.absoluteFill} center={center} markers={markers} zoomDelta={0.012} />

      <SafeAreaView edges={['top']} style={styles.top}>
        <Pressable style={styles.avatarBtn} onPress={() => router.push('/(driver)/profile')}>
          <Img uri={driver?.profileImage || driver?.image} style={{ width: 40, height: 40, borderRadius: 20 }} />
        </Pressable>
        <View style={[styles.statusPill, { backgroundColor: d.isOnline ? colors.success : colors.primary }]}>
          {d.isOnline ? <Wifi size={14} color={colors.white} /> : <WifiOff size={14} color={colors.white} />}
          <T v="tiny" bold color={colors.white}>
            {d.isOnline ? (d.socketStatus === 'connected' ? 'ONLINE' : 'RECONNECTING') : 'OFFLINE'}
          </T>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable style={styles.roundBtn} onPress={() => router.push('/(driver)/wallet')}>
          <Wallet size={18} color={colors.text} />
          <T v="tiny" bold color={colors.text}>
            {rupees(d.wallet?.balance || 0)}
          </T>
        </Pressable>
        <Pressable style={[styles.roundBtn, { paddingHorizontal: 10 }]} onPress={() => router.push('/settings/notifications')}>
          <Bell size={18} color={colors.text} />
          {unread > 0 ? <View style={styles.badge}><T v="tiny" bold color={colors.white}>{unread > 9 ? '9+' : unread}</T></View> : null}
        </Pressable>
      </SafeAreaView>

      <View style={styles.bottom} pointerEvents="box-none">
        <Pressable style={styles.recenter} onPress={() => d.refresh()} accessibilityLabel="Refresh">
          <Crosshair size={20} color={colors.text} />
        </Pressable>

        <View style={styles.panel}>
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <T v="h3">Hi, {String(name).split(' ')[0]}</T>
                <T v="small" lines={2}>
                  {d.status || (d.isOnline ? 'You are online. Waiting for nearby bookings.' : 'Go online to start receiving rides.')}
                </T>
              </View>
              <Pressable onPress={toggle} disabled={d.toggling} style={[styles.duty, { backgroundColor: d.isOnline ? colors.danger : colors.success }]}>
                {d.toggling ? <ActivityIndicator color={colors.white} /> : <Power size={24} color={colors.white} />}
                <T v="tiny" bold color={colors.white}>
                  {d.isOnline ? 'GO OFF' : 'GO ON'}
                </T>
              </Pressable>
            </View>

            {d.selfieRequired ? (
              <View style={styles.selfie}>
                <T bold>Daily check-in</T>
                <T v="small">{"Upload today's selfie to go online."}</T>
                <Button small title="Take selfie" loading={selfieBusy} icon={<Camera size={16} color={colors.white} />} onPress={takeSelfie} style={{ marginTop: 6 }} />
              </View>
            ) : null}

            <Pressable onPress={() => setExpanded((e) => !e)} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T bold style={{ flex: 1 }}>
                {"Today's Summary"}
              </T>
              {expanded ? <ChevronDown size={18} color={colors.textMuted} /> : <ChevronUp size={18} color={colors.textMuted} />}
            </Pressable>
            {expanded ? (
              <View style={styles.stats}>
                {[
                  ['Earnings', rupees(d.summary.earnings)],
                  ['Rides', String(d.summary.rides)],
                  ['Distance', km(d.summary.distanceMeters)],
                  ['Active', hm(activeSeconds)],
                ].map(([l, v]) => (
                  <View key={l} style={styles.stat}>
                    <T bold>{v}</T>
                    <T v="tiny">{l}</T>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Calendar size={16} color={colors.text} />
              <T bold style={{ flex: 1 }}>
                Scheduled rides
              </T>
              <T v="tiny">{scheduled.length}</T>
            </View>
            {scheduled.length === 0 ? (
              <T v="small">Scheduled bookings will show here when they are assigned.</T>
            ) : (
              scheduled.map((r) => (
                <Pressable key={r.rideId} onPress={() => setSelected(r)} style={styles.schedRow}>
                  <View style={{ flex: 1 }}>
                    <T bold lines={1}>
                      {jobTitle(jobType(r))} · {rupees(r.fare || r.baseFare)}
                    </T>
                    <T v="tiny" lines={1}>
                      {formatDateTime(r.scheduledAt)} · {r.pickupAddress || 'Pickup point'}
                    </T>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </View>

      <Modal visible={confirmOff} transparent animationType="fade" onRequestClose={() => setConfirmOff(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <T v="h2">Go offline?</T>
            <T v="small">You will stop receiving new ride requests.</T>
            <Button
              title="Go offline"
              variant="danger"
              onPress={() => {
                setConfirmOff(false);
                d.goOffline();
              }}
            />
            <Button title="Stay online" variant="ghost" onPress={() => setConfirmOff(false)} />
          </View>
        </View>
      </Modal>

      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={[styles.modalBg, { justifyContent: 'flex-end', padding: 0 }]}>
          <View style={[styles.modal, { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]}>
            <T v="h2">{selected ? jobTitle(jobType(selected)) : ''}</T>
            <T v="small">{formatDateTime(selected?.scheduledAt)}</T>
            <T bold>{rupees(selected?.fare || selected?.baseFare)} · {String(selected?.paymentMethod || 'cash').toUpperCase()} · {distanceLabel(selected?.estimatedDistanceMeters)}</T>
            <T v="small">Pickup: {selected?.pickupAddress || 'Pickup point'}</T>
            <T v="small">Drop: {selected?.dropAddress || 'Drop point'}</T>
            {selected?.user?.name ? <T v="small">Customer: {selected.user.name} {selected.user.phone ? `· ${selected.user.phone}` : ''}</T> : null}
            <Button title="Cancel this ride" variant="danger" loading={cancelling} onPress={() => cancelScheduled(selected)} />
            <Button title="Close" variant="ghost" onPress={() => setSelected(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
  avatarBtn: { borderRadius: 22, borderWidth: 2, borderColor: colors.white, ...shadow },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  roundBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, paddingHorizontal: 12, height: 40, borderRadius: 20, ...shadow },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.md, gap: space.sm },
  recenter: { alignSelf: 'flex-end', width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  panel: { backgroundColor: colors.card, borderRadius: radius.xl, ...shadow },
  duty: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', gap: 2, ...shadow },
  selfie: { backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: space.md },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center' },
  schedRow: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md },
  modalBg: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: space.xl },
  modal: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space.xl, gap: space.md },
});

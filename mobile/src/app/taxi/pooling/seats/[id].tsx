import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Armchair, CheckCircle2, CircleUser, MapPin } from 'lucide-react-native';
import RazorpayCheckout, { RazorpayOrder } from '@/components/RazorpayCheckout';
import { Button, Card, Chip, ErrorView, Header, InfoRow, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { prettyDate } from '@/lib/hotelPricing';
import { taxi } from '@/lib/taxi/api';
import { colors, radius, rupees, space } from '@/theme';

export default function PoolingSeats() {
  const { id, travelDate } = useLocalSearchParams<{ id: string; travelDate?: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const [route, setRoute] = useState<any>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [booked, setBooked] = useState<string[]>([]);
  const [pickupId, setPickupId] = useState('');
  const [dropId, setDropId] = useState('');
  const [order, setOrder] = useState<RazorpayOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<any>(null);

  const load = async () => {
    setError('');
    try {
      const r = await taxi.poolingRoute(String(id), travelDate ? { travelDate } : undefined);
      setRoute(r);
      const vehicle = (r?.assignedVehicleTypeIds || [])[0] || (r?.assignedVehicles || [])[0] || null;
      const schedule = (r?.schedules || []).find((s: any) => String(s?.status || 'active') === 'active') || r?.schedules?.[0];
      const key = vehicle?._id && schedule?.id ? `${vehicle._id}:${schedule.id}` : '';
      const b = key && Array.isArray(r?.seatAvailability?.[key]) ? r.seatAvailability[key] : [];
      setBooked(b);
      setSelected((cur) => cur.filter((s) => !b.includes(s)));
      const pickups = r?.pickupPoints?.length ? r.pickupPoints : r?.stops || [];
      const drops = r?.dropPoints?.length ? r.dropPoints : r?.stops || [];
      setPickupId((cur) => cur || pickups[0]?.id || '');
      setDropId((cur) => cur || drops[drops.length - 1]?.id || (r?.dropPoints?.[0]?.id ?? ''));
    } catch (e) {
      setError(errorMessage(e, 'Failed to load route details'));
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, travelDate]);

  if (!route && !error) return <Loading />;
  if (!route)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Cab share" />
        <ErrorView message={error} onRetry={load} />
      </View>
    );

  const vehicle = (route.assignedVehicleTypeIds || [])[0] || (route.assignedVehicles || [])[0] || null;
  const schedule = (route.schedules || []).find((s: any) => String(s?.status || 'active') === 'active') || route.schedules?.[0];
  const bp = vehicle?.blueprint || { cols: 0, layout: [] };
  const cols = Math.max(1, Number(bp.cols || 2));
  const pickups: any[] = route.pickupPoints?.length ? route.pickupPoints : route.stops || [];
  const drops: any[] = route.dropPoints?.length ? route.dropPoints : route.stops || [];
  const total = selected.length * Number(route.farePerSeat || 0);
  const max = Number(route.maxSeatsPerBooking || 1);

  const toggle = (seatId: string) => {
    if (booked.includes(seatId)) return toast('This seat is already booked', 'error');
    if (selected.includes(seatId)) return setSelected((s) => s.filter((x) => x !== seatId));
    if (selected.length >= max) return toast(`Maximum ${max} seats allowed`, 'error');
    setSelected((s) => [...s, seatId]);
  };

  const payload = () => ({ routeId: route._id, vehicleId: vehicle?._id, scheduleId: schedule?.id, travelDate, selectedSeats: selected, pickupStopId: pickupId, dropStopId: dropId });

  const pay = async () => {
    if (!selected.length) return toast('Please select at least one seat', 'error');
    if (!schedule?.id) return toast('No active schedule is available for this route', 'error');
    if (!pickupId || !dropId) return toast('Choose pickup and drop points', 'error');
    setBusy(true);
    try {
      const o = await taxi.poolingOrder(payload());
      if (!o?.keyId || !o?.orderId) throw { message: 'Unable to start cab share payment' };
      setOrder({ keyId: o.keyId, orderId: o.orderId, amount: o.amount, currency: o.currency, name: 'Cab share', description: `${route.originLabel} to ${route.destinationLabel}`, prefill: { name: user?.name, email: user?.email, contact: user?.phone ? `+91${user.phone}` : '' } });
    } catch (e) {
      toast(errorMessage(e, 'Could not start payment'), 'error');
      setBusy(false);
    }
  };

  if (confirmed) {
    return (
      <Screen edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', gap: 6, marginVertical: space.xl }}>
          <CheckCircle2 size={64} color={colors.success} />
          <T v="h1">Seats booked!</T>
        </View>
        <Card>
          <InfoRow label="Route" value={`${route.originLabel} → ${route.destinationLabel}`} />
          <InfoRow label="Date" value={prettyDate(confirmed.travelDate || travelDate, { weekday: 'short', day: 'numeric', month: 'short' })} />
          <InfoRow label="Departure" value={schedule?.departureTime || '—'} />
          <InfoRow label="Seats" value={(confirmed.selectedSeats || selected).join(', ')} />
          {vehicle?.vehicleNumber ? <InfoRow label="Vehicle" value={`${vehicle.name || ''} ${vehicle.vehicleNumber}`} /> : null}
          <InfoRow label="Paid" value={rupees(confirmed.fare || total)} bold />
        </Card>
        <View style={{ gap: 10, marginTop: space.xl }}>
          <Button title="My trips" onPress={() => router.replace('/taxi/activity')} />
          <Button title="Back to cabs" variant="ghost" onPress={() => router.replace('/taxi')} />
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={`${route.originLabel} → ${route.destinationLabel}`} subtitle={`${prettyDate(travelDate, { weekday: 'short', day: 'numeric', month: 'short' })}${schedule?.departureTime ? ` · ${schedule.departureTime}` : ''}`} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="h2">{rupees(total)}</T>
              <T v="tiny">
                {selected.length} seat{selected.length === 1 ? '' : 's'} × {rupees(route.farePerSeat)}
              </T>
            </View>
            <Button title="Pay & book" loading={busy} disabled={!selected.length} onPress={pay} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Card>
          <T bold>{vehicle?.name || 'Shared cab'}</T>
          {route.driverName ? <T v="small">Driver {route.driverName}</T> : null}
          <T v="tiny">Up to {max} seats per booking</T>
        </Card>

        <SectionTitle title="Choose seats" />
        <Card>
          {bp.layout?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {bp.layout.map((item: any, i: number) => {
                const seatId = `${item.r}-${item.c}`;
                const w = `${100 / cols}%` as const;
                if (item.type === 'empty' || item.type === 'gap') return <View key={i} style={{ width: w, height: 56 }} />;
                const isBooked = item.status === 'booked' || booked.includes(seatId);
                const on = selected.includes(seatId);
                const driver = item.type === 'driver';
                return (
                  <View key={i} style={{ width: w, padding: 4 }}>
                    <Pressable disabled={isBooked || driver} onPress={() => item.type === 'seat' && toggle(seatId)} style={[styles.seat, driver && styles.driver, isBooked && styles.booked, on && styles.on]}>
                      {driver ? <CircleUser size={18} color={colors.white} /> : <Armchair size={18} color={on ? colors.white : isBooked ? colors.textFaint : colors.textMuted} />}
                      <T v="tiny" color={on || driver ? colors.white : colors.textMuted}>
                        {driver ? 'Driver' : item.label || seatId}
                      </T>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : (
            <T v="small">Seat layout is not available for this vehicle.</T>
          )}
        </Card>

        {pickups.length ? (
          <>
            <SectionTitle title="Pickup point" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {pickups.map((p) => (
                <Chip key={p.id} label={p.label || p.name || p.address || 'Stop'} active={pickupId === p.id} onPress={() => setPickupId(p.id)} icon={<MapPin size={13} color={pickupId === p.id ? colors.white : colors.success} />} />
              ))}
            </View>
          </>
        ) : null}
        {drops.length ? (
          <>
            <SectionTitle title="Drop point" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {drops.map((p) => (
                <Chip key={p.id} label={p.label || p.name || p.address || 'Stop'} active={dropId === p.id} onPress={() => setDropId(p.id)} icon={<MapPin size={13} color={dropId === p.id ? colors.white : colors.danger} />} />
              ))}
            </View>
          </>
        ) : null}
      </Screen>
      <RazorpayCheckout
        order={order}
        onDismiss={() => {
          setOrder(null);
          setBusy(false);
        }}
        onFailure={(m) => {
          setOrder(null);
          setBusy(false);
          toast(m, 'error');
        }}
        onSuccess={async (r) => {
          setOrder(null);
          try {
            setConfirmed(await taxi.poolingVerify({ ...r, ...payload() }));
            toast('Cab share booking confirmed', 'success');
          } catch (e) {
            toast(errorMessage(e, 'Payment verification failed'), 'error');
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  seat: { height: 52, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  driver: { backgroundColor: colors.accent, borderColor: colors.accent },
  booked: { backgroundColor: colors.bg, borderColor: colors.bg },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
});

import React, { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Circle, MapPin, Phone, User as UserIcon } from 'lucide-react-native';
import { PickedPlace, PlaceField } from '@/components/taxi/PlaceSearch';
import { Button, Card, Field, Header, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { getRoute, haversineMeters } from '@/lib/taxi/geo';
import { getTrip, setTrip } from '@/lib/taxi/store';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { colors, space } from '@/theme';

const PHONE = /^[6-9]\d{9}$/;

/** Delivery fare per vehicle (website's calculateVehicleFare). */
const vehicleFare = (v: any, km: number) => {
  const p = v?.delivery_distance_pricing || {};
  const base = Number(p.base_price ?? 0);
  const free = Number(p.free_distance ?? 0);
  const perKm = Number(p.distance_price ?? 0);
  const time = Number(p.time_price ?? 0);
  if (!(p.enabled || base > 0 || perKm > 0 || time > 0)) return null;
  return Math.max(0, Math.round(base + Math.max(km - free, 0) * perKm));
};

export default function ParcelDetails() {
  const { user } = useAuth();
  const toast = useToast();
  const trip = getTrip();
  const current = useCurrentPlace(!trip.pickupCoords);
  const [pickup, setPickup] = useState<PickedPlace | null>(trip.pickupCoords ? { address: trip.pickup, coords: trip.pickupCoords } : null);
  const [drop, setDrop] = useState<PickedPlace | null>(trip.dropCoords ? { address: trip.drop, coords: trip.dropCoords } : null);
  const [sender, setSender] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [selfReceiver, setSelfReceiver] = useState(false);
  const [receiver, setReceiver] = useState({ name: '', phone: '' });
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const from = pickup || (current.coords ? { address: current.address || 'Current location', coords: current.coords } : null);
  const km = from && drop ? haversineMeters(from.coords, drop.coords) / 1000 : 0;
  const fare = useMemo(() => {
    if (!drop) return null;
    const fares = (trip.selectedVehicles || []).map((v: any) => vehicleFare(v, km)).filter((x: any) => Number.isFinite(x)) as number[];
    if (!fares.length) return null;
    const min = Math.min(...fares);
    const max = Math.max(...fares);
    return { min, max, approx: Math.round((min + max) / 2) };
  }, [drop, km, trip.selectedVehicles]);

  const proceed = async () => {
    const recv = selfReceiver ? sender : receiver;
    const e: Record<string, string> = {};
    if (!from) e.pickup = 'Choose a pickup location';
    if (!drop) e.drop = 'Choose a drop location';
    if (!sender.name.trim()) e.senderName = 'Sender name is required';
    if (!PHONE.test(sender.phone)) e.senderPhone = 'Enter a valid 10-digit number';
    if (!recv.name.trim()) e.receiverName = 'Receiver name is required';
    if (!PHONE.test(recv.phone)) e.receiverPhone = 'Enter a valid 10-digit number';
    setErrors(e);
    if (Object.keys(e).length) return toast(Object.values(e)[0], 'error');
    setBusy(true);
    try {
      const route = await getRoute([from!.coords, drop!.coords]);
      const outstation = trip.deliveryScope === 'outstation';
      setTrip({
        pickup: from!.address,
        pickupCoords: from!.coords,
        drop: drop!.address,
        dropCoords: drop!.coords,
        routePath: route.path,
        estimatedDistanceMeters: route.distanceMeters,
        estimatedDurationMinutes: route.durationMinutes,
        paymentMethod: 'Cash',
        fare: fare?.approx ?? fare?.min ?? undefined,
        parcel: {
          category: trip.parcelType || 'Parcel',
          weight: trip.weight || 'Under 5kg',
          description: description.trim(),
          deliveryCategory: trip.deliveryCategory || '',
          goodsTypeFor: 'both',
          deliveryScope: trip.deliveryScope || 'city',
          isOutstation: outstation,
          senderName: sender.name.trim(),
          senderMobile: sender.phone,
          receiverName: recv.name.trim(),
          receiverMobile: recv.phone,
        },
        searchNonce: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
      router.push('/taxi/parcel/searching');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Parcel details" subtitle={trip.deliveryScope === 'outstation' ? 'Outstation delivery' : 'Within the city'} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="tiny">ESTIMATED FARE</T>
              <T v="h2">{fare ? (fare.min === fare.max ? `₹${fare.min}` : `₹${fare.min} – ₹${fare.max}`) : drop ? 'On confirmation' : '—'}</T>
            </View>
            <Button title="Find a partner" loading={busy} onPress={proceed} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <SectionTitle title="Route" />
        <PlaceField label="Pickup" value={from} near={current.coords} onChange={setPickup} icon={<Circle size={14} color={colors.success} fill={colors.success} />} />
        <PlaceField label="Drop" value={drop} near={from?.coords || current.coords} onChange={setDrop} icon={<MapPin size={16} color={colors.danger} fill={colors.danger} />} />
        {drop && from ? <T v="tiny">About {km.toFixed(1)} km apart</T> : null}

        <SectionTitle title="Sender" />
        <Field placeholder="Sender name" value={sender.name} onChangeText={(v) => setSender((s) => ({ ...s, name: v }))} error={errors.senderName} left={<UserIcon size={18} color={colors.textMuted} />} />
        <Field placeholder="Sender mobile" keyboardType="number-pad" value={sender.phone} onChangeText={(v) => setSender((s) => ({ ...s, phone: v.replace(/\D/g, '').slice(0, 10) }))} error={errors.senderPhone} left={<Phone size={18} color={colors.textMuted} />} />

        <Row style={{ justifyContent: 'space-between', marginTop: space.lg, marginBottom: space.sm }}>
          <T v="h3">Receiver</T>
          <Row gap={6}>
            <T v="small">Same as sender</T>
            <Switch value={selfReceiver} onValueChange={setSelfReceiver} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.white} />
          </Row>
        </Row>
        {!selfReceiver ? (
          <>
            <Field placeholder="Receiver name" value={receiver.name} onChangeText={(v) => setReceiver((s) => ({ ...s, name: v }))} error={errors.receiverName} left={<UserIcon size={18} color={colors.textMuted} />} />
            <Field placeholder="Receiver mobile" keyboardType="number-pad" value={receiver.phone} onChangeText={(v) => setReceiver((s) => ({ ...s, phone: v.replace(/\D/g, '').slice(0, 10) }))} error={errors.receiverPhone} left={<Phone size={18} color={colors.textMuted} />} />
          </>
        ) : null}

        <SectionTitle title="What are you sending? (optional)" />
        <Field placeholder="e.g. Documents, a small box of clothes" value={description} onChangeText={setDescription} multiline />

        <Card style={{ marginTop: space.md }}>
          <InfoRow label="Vehicle" value={String(trip.deliveryCategory || 'Parcel').replace('2wheeler', '2 Wheeler')} />
          <InfoRow label="Weight" value={String(trip.weight || 'Under 5kg')} />
          <InfoRow label="Payment" value="Cash on pickup" />
        </Card>
      </Screen>
    </View>
  );
}

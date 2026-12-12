import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Circle, MapPin, Plus, Square, X } from 'lucide-react-native';
import { MapPinPicker, PickedPlace, PlaceResults, rememberPlace } from '@/components/taxi/PlaceSearch';
import { Button, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { getRoute, LngLat } from '@/lib/taxi/geo';
import { getTrip, saveLastLocation, setTrip } from '@/lib/taxi/store';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { colors, radius, space } from '@/theme';

type Field = 'pickup' | 'drop' | number; // number = stop index
const MAX_STOPS = 3;

export default function SelectLocation() {
  const params = useLocalSearchParams<{ focus?: string }>();
  const toast = useToast();
  const trip = getTrip();
  const current = useCurrentPlace(!trip.pickupCoords);
  const [pickup, setPickup] = useState<PickedPlace | null>(trip.pickupCoords ? { address: trip.pickup, coords: trip.pickupCoords } : null);
  const [drop, setDrop] = useState<PickedPlace | null>(trip.dropCoords ? { address: trip.drop, coords: trip.dropCoords } : null);
  const [stops, setStops] = useState<(PickedPlace | null)[]>(
    (trip.stops || []).map((s, i) => (trip.stopCoords?.[i] ? { address: s, coords: trip.stopCoords[i] } : null)),
  );
  const [active, setActive] = useState<Field>(params.focus === 'pickup' ? 'pickup' : 'drop');
  const [query, setQuery] = useState('');
  const [mapOpen, setMapOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Default pickup = current location: the fresh GPS fix, or the last saved place only if locating failed.
  const currentPlace = current.coords && (current.fresh || !current.locating) ? { address: current.address || 'Current location', coords: current.coords } : null;
  const effectivePickup = pickup || currentPlace;
  const near: LngLat | null = effectivePickup?.coords || current.coords || null;

  const valueOf = (f: Field) => (f === 'pickup' ? effectivePickup : f === 'drop' ? drop : stops[f]);

  const assign = (f: Field, p: PickedPlace) => {
    if (f === 'pickup') setPickup(p);
    else if (f === 'drop') setDrop(p);
    else setStops((s) => s.map((x, i) => (i === f ? p : x)));
    setQuery('');
    // Move to the next empty field.
    if (f === 'pickup' && !drop) setActive('drop');
  };

  const confirm = async (dropOverride?: PickedPlace) => {
    const finalDrop = dropOverride || drop;
    if (!effectivePickup) {
      setActive('pickup');
      return toast('Choose a pickup location', 'error');
    }
    if (!finalDrop) {
      setActive('drop');
      return toast('Choose where you are going', 'error');
    }
    const filled = stops.filter(Boolean) as PickedPlace[];
    setBusy(true);
    try {
      const route = await getRoute([effectivePickup.coords, ...filled.map((s) => s.coords), finalDrop.coords]);
      saveLastLocation({ address: effectivePickup.address, coords: effectivePickup.coords });
      rememberPlace(finalDrop);
      setTrip({
        pickup: effectivePickup.address,
        pickupCoords: effectivePickup.coords,
        drop: finalDrop.address,
        dropCoords: finalDrop.coords,
        stops: filled.map((s) => s.address),
        stopCoords: filled.map((s) => s.coords),
        estimatedDistanceMeters: route.distanceMeters,
        estimatedDurationMinutes: route.durationMinutes,
        routePath: route.path,
      });
      router.push('/taxi/ride/select-vehicle');
    } finally {
      setBusy(false);
    }
  };

  const fieldRow = (f: Field, label: string, dot: React.ReactNode, removable?: boolean) => {
    const isActive = active === f;
    const v = valueOf(f);
    return (
      <Row gap={10} key={String(f)}>
        {dot}
        <View style={[styles.input, isActive && { borderColor: colors.primary, backgroundColor: colors.card }]}>
          {isActive ? (
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder={v?.address || label}
              placeholderTextColor={v ? colors.text : colors.textFaint}
              style={styles.text}
            />
          ) : (
            <Pressable
              style={{ flex: 1 }}
              onPress={() => {
                setActive(f);
                setQuery('');
              }}
            >
              <T lines={1} color={v ? colors.text : colors.textFaint} style={{ paddingVertical: 11 }}>
                {v?.address || label}
              </T>
            </Pressable>
          )}
          {removable ? (
            <Pressable
              hitSlop={8}
              onPress={() => {
                setStops((s) => s.filter((_, i) => i !== f));
                setActive('drop');
              }}
            >
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </Row>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.card }}>
      <Row style={{ padding: space.lg, paddingBottom: space.sm }}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <T v="h3" style={{ marginLeft: space.sm }}>
          Plan your ride
        </T>
      </Row>
      <View style={{ paddingHorizontal: space.lg, gap: 8 }}>
        {fieldRow('pickup', !pickup && current.locating ? 'Finding your location…' : 'Pickup location', <Circle size={12} color={colors.success} fill={colors.success} />)}
        {stops.map((_, i) => fieldRow(i, `Stop ${i + 1}`, <Square size={11} color={colors.warning} fill={colors.warning} />, true))}
        {fieldRow('drop', 'Where to?', <MapPin size={14} color={colors.danger} fill={colors.danger} />)}
        {stops.length < MAX_STOPS ? (
          <Pressable
            onPress={() => {
              setStops((s) => [...s, null]);
              setActive(stops.length);
              setQuery('');
            }}
            style={{ alignSelf: 'flex-end' }}
          >
            <Row gap={4}>
              <Plus size={15} color={colors.primary} />
              <T v="small" bold color={colors.primary}>
                Add stop {stops.length ? `(${stops.length})` : ''}
              </T>
            </Row>
          </Pressable>
        ) : null}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, marginTop: space.sm }}>
        <PlaceResults
          query={query}
          near={near}
          onPick={(p) => {
            const field = active;
            assign(field, p);
            if (field === 'drop' && effectivePickup && !stops.some((s) => !s)) confirm(p);
          }}
          onUseCurrent={
            active === 'pickup'
              ? async () => {
                  const c = await current.locate();
                  if (c) assign('pickup', { address: c.address, coords: c.coords });
                }
              : undefined
          }
          onPickOnMap={() => setMapOpen(true)}
        />
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={styles.footer}>
        <Button title={busy ? 'Calculating route…' : 'Continue'} loading={busy} disabled={!effectivePickup || !drop || stops.some((s) => !s)} onPress={() => confirm()} />
      </SafeAreaView>
      <MapPinPicker
        visible={mapOpen}
        start={valueOf(active)?.coords || near}
        title={active === 'pickup' ? 'Pickup location' : active === 'drop' ? 'Drop location' : `Stop ${Number(active) + 1}`}
        onClose={() => setMapOpen(false)}
        onConfirm={(p) => {
          setMapOpen(false);
          assign(active, p);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1.5, borderColor: 'transparent' },
  text: { flex: 1, fontSize: 15, paddingVertical: 10, color: colors.text },
  footer: { padding: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

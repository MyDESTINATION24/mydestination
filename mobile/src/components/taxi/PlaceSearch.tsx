import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Clock, LocateFixed, Map as MapIcon, MapPin, Navigation, X } from 'lucide-react-native';
import TaxiMap from './TaxiMap';
import { Button, Row, T } from '../ui';
import { LngLat, Place, resolvePlace, reverseGeocode, searchPlaces, toLatLng } from '@/lib/taxi/geo';
import { storage } from '@/lib/storage';
import { colors, radius, space } from '@/theme';

export type PickedPlace = { address: string; coords: LngLat };

const RECENT_KEY = 'md_taxi_recent_places';
export const rememberPlace = async (p: PickedPlace) => {
  const list = (await storage.getJSON<PickedPlace[]>(RECENT_KEY)) || [];
  const next = [p, ...list.filter((x) => x.address !== p.address)].slice(0, 8);
  await storage.setJSON(RECENT_KEY, next);
};
const recentPlaces = async () => (await storage.getJSON<PickedPlace[]>(RECENT_KEY)) || [];

/** Results list for a query (debounced), with "current location", "pick on map" and recents. */
export function PlaceResults({
  query,
  near,
  onPick,
  onUseCurrent,
  onPickOnMap,
}: {
  query: string;
  near?: LngLat | null;
  onPick: (p: PickedPlace) => void;
  onUseCurrent?: () => void;
  onPickOnMap?: () => void;
}) {
  const [results, setResults] = useState<Place[]>([]);
  const [recent, setRecent] = useState<PickedPlace[]>([]);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState('');

  useEffect(() => {
    recentPlaces().then(setRecent);
  }, []);

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        setResults(await searchPlaces(query, near));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(id);
  }, [query, near]);

  const choose = async (p: Place) => {
    setResolving(p.id);
    try {
      const r = await resolvePlace(p);
      if (r) {
        const picked = { address: r.address, coords: r.coords };
        rememberPlace(picked);
        onPick(picked);
      }
    } finally {
      setResolving('');
    }
  };

  return (
    <View>
      <Row gap={10} style={{ paddingHorizontal: space.lg, paddingVertical: space.sm }}>
        {onUseCurrent ? (
          <Pressable onPress={onUseCurrent} style={styles.quick}>
            <LocateFixed size={15} color={colors.primary} />
            <T v="small" bold color={colors.primary}>
              Current location
            </T>
          </Pressable>
        ) : null}
        {onPickOnMap ? (
          <Pressable onPress={onPickOnMap} style={styles.quick}>
            <MapIcon size={15} color={colors.primary} />
            <T v="small" bold color={colors.primary}>
              Pick on map
            </T>
          </Pressable>
        ) : null}
      </Row>
      {loading ? <ActivityIndicator style={{ marginTop: space.lg }} color={colors.primary} /> : null}
      {query.trim().length >= 3
        ? results.map((p) => (
            <Pressable key={p.id} onPress={() => choose(p)} style={styles.row}>
              <View style={styles.pin}>
                {resolving === p.id ? <ActivityIndicator size="small" color={colors.primary} /> : <MapPin size={16} color={colors.textMuted} />}
              </View>
              <View style={{ flex: 1 }}>
                <T bold lines={1}>
                  {p.title}
                </T>
                {p.subtitle ? (
                  <T v="small" lines={1}>
                    {p.subtitle}
                  </T>
                ) : null}
              </View>
            </Pressable>
          ))
        : recent.map((p, i) => (
            <Pressable key={`${p.address}-${i}`} onPress={() => onPick(p)} style={styles.row}>
              <View style={styles.pin}>
                <Clock size={16} color={colors.textMuted} />
              </View>
              <T lines={2} style={{ flex: 1 }}>
                {p.address}
              </T>
            </Pressable>
          ))}
      {query.trim().length >= 3 && !loading && !results.length ? (
        <T v="small" center style={{ marginTop: space.lg }}>
          No places found. Try another name or pick on the map.
        </T>
      ) : null}
    </View>
  );
}

/** Full-screen "move the map under the pin" picker. */
export function MapPinPicker({
  visible,
  start,
  title,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  start: LngLat | null;
  title?: string;
  onClose: () => void;
  onConfirm: (p: PickedPlace) => void;
}) {
  const [center, setCenter] = useState<LngLat | null>(start);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) setCenter(start);
  }, [visible, start]);

  useEffect(() => {
    if (!center) return;
    let alive = true;
    setBusy(true);
    const id = setTimeout(async () => {
      const label = await reverseGeocode(center);
      if (alive) {
        setAddress(label);
        setBusy(false);
      }
    }, 500);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [center]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <TaxiMap
          style={{ flex: 1 }}
          center={toLatLng(start || [78.0322, 30.3165])}
          zoomDelta={0.01}
          showsUserLocation
          onRegionChangeComplete={(c) => setCenter([c.longitude, c.latitude])}
        />
        <View pointerEvents="none" style={styles.centerPin}>
          <MapPin size={40} color={colors.danger} fill={colors.danger} />
        </View>
        <SafeAreaView edges={['top']} style={styles.mapTop}>
          <Pressable onPress={onClose} style={styles.round}>
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <T v="h3" style={{ flex: 1 }}>
            {title || 'Pick location'}
          </T>
        </SafeAreaView>
        <SafeAreaView edges={['bottom']} style={styles.mapSheet}>
          <Row gap={10} style={{ marginBottom: space.md }}>
            <Navigation size={18} color={colors.primary} />
            <T style={{ flex: 1 }} lines={2}>
              {busy ? 'Finding address…' : address || 'Move the map to place the pin'}
            </T>
          </Row>
          <Button title="Confirm location" disabled={!center || busy} onPress={() => center && onConfirm({ address, coords: center })} />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** One location field + full-screen search (used by parcel, outstation, rental…). */
export function PlaceField({
  label,
  value,
  near,
  onChange,
  placeholder,
  icon,
}: {
  label: string;
  value?: PickedPlace | null;
  near?: LngLat | null;
  onChange: (p: PickedPlace) => void;
  placeholder?: string;
  icon?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [mapOpen, setMapOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.field}>
        {icon || <MapPin size={18} color={colors.primary} />}
        <View style={{ flex: 1 }}>
          <T v="tiny">{label}</T>
          <T bold={!!value} lines={1} color={value ? colors.text : colors.textFaint}>
            {value?.address || placeholder || 'Search location'}
          </T>
        </View>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
          <Row style={{ padding: space.lg, gap: space.md }}>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <ArrowLeft size={22} color={colors.text} />
            </Pressable>
            <View style={styles.input}>
              <TextInput value={query} onChangeText={setQuery} autoFocus placeholder={placeholder || `Search ${label.toLowerCase()}`} placeholderTextColor={colors.textFaint} style={{ flex: 1, fontSize: 15, paddingVertical: 10, color: colors.text }} />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </Row>
          <PlaceResults
            query={query}
            near={near}
            onPick={(p) => {
              onChange(p);
              setOpen(false);
            }}
            onPickOnMap={() => setMapOpen(true)}
          />
        </SafeAreaView>
        <MapPinPicker
          visible={mapOpen}
          start={value?.coords || near || null}
          title={label}
          onClose={() => setMapOpen(false)}
          onConfirm={(p) => {
            setMapOpen(false);
            setOpen(false);
            onChange(p);
          }}
        />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pin: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  centerPin: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 },
  mapTop: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: space.lg },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  mapSheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: space.xl },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 14, marginBottom: space.md },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12 },
});

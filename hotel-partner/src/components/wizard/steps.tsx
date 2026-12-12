import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { Crosshair, ImagePlus, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react-native';
import { Button, Card, Field, Img, InfoRow, Row, T } from '../ui';
import Select from '../Select';
import ImageSlot, { useUploader } from '../ImageSlot';
import { CheckGrid, Label, Segmented, StepProps } from './common';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { Nearby } from '@/lib/propertyForm';
import { CANCELLATION_SUGGESTIONS, HOUSE_RULES_OPTIONS, NEARBY_TYPES, SUITABILITY } from '@/lib/propertyTypes';

/* ---------- 1. Basic info ---------- */
export function StepBasic({ cfg, form, set }: StepProps) {
  return (
    <>
      <Field label="Property name *" value={form.propertyName} onChangeText={(v) => set({ propertyName: v })} placeholder={`e.g. Sunrise ${cfg.label}`} />
      <Field label="Short description *" value={form.shortDescription} onChangeText={(v) => set({ shortDescription: v })} placeholder="One line guests see in search" maxLength={160} />
      <Field label="Description" value={form.description} onChangeText={(v) => set({ description: v })} multiline placeholder="Tell guests what makes your property special" />
      <Field
        label="Property contact number"
        value={form.contactNumber}
        onChangeText={(v) => set({ contactNumber: v.replace(/\D/g, '').slice(0, 10) })}
        keyboardType="phone-pad"
        maxLength={10}
        placeholder="10-digit number"
      />
      {cfg.typeField ? (
        <>
          <Label>{cfg.typeField.label} *</Label>
          <Segmented options={cfg.typeField.options} value={form[cfg.typeField.key]} onChange={(v) => set({ [cfg.typeField!.key]: v } as any)} />
        </>
      ) : null}
      {cfg.activities ? (
        <View style={{ marginBottom: space.md }}>
          <Label>Activities</Label>
          <CheckGrid options={cfg.activities} value={form.activities} onChange={(activities) => set({ activities })} />
        </View>
      ) : null}
      {cfg.hostToggle ? (
        <>
          <Label>Host</Label>
          <Segmented
            options={[
              { value: 'yes', label: 'Lives on property' },
              { value: 'no', label: 'Does not live' },
            ]}
            value={form.hostLivesOnProperty ? 'yes' : 'no'}
            onChange={(v) => set({ hostLivesOnProperty: v === 'yes' })}
          />
        </>
      ) : null}
      <Select label="Suitability" value={form.suitability} options={SUITABILITY} onChange={(suitability) => set({ suitability })} />
    </>
  );
}

/* ---------- 2. Location ---------- */
export function StepLocation({ form, set, setError }: StepProps) {
  const [locating, setLocating] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<any[]>([]);

  const applyCoords = async (lat: number, lng: number) => {
    const res = await req.post('/hotels/location/address', { lat, lng });
    set({
      coordinates: [String(lng), String(lat)],
      address: {
        country: res?.country || '',
        state: res?.state || '',
        city: res?.city || '',
        area: res?.area || '',
        fullAddress: res?.fullAddress || '',
        pincode: res?.pincode || '',
      },
    });
  };

  const useCurrent = async () => {
    setError('');
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error('Location permission denied. Please allow it in settings.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await applyCoords(pos.coords.latitude, pos.coords.longitude);
    } catch (e) {
      setError(errorMessage(e, 'Failed to fetch address from your location'));
    } finally {
      setLocating(false);
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    setError('');
    setSearching(true);
    try {
      const res = await req.get('/hotels/location/search', { params: { query: query.trim() } });
      setResults(Array.isArray(res?.results) ? res.results : []);
    } catch {
      setError('Failed to search location');
    } finally {
      setSearching(false);
    }
  };

  const pick = async (place: any) => {
    if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return;
    setResults([]);
    setQuery(place.name || '');
    try {
      await applyCoords(place.lat, place.lng);
    } catch {
      setError('Failed to use selected location');
    }
  };

  const addr = form.address;
  const setAddr = (k: keyof typeof addr, v: string) => set({ address: { ...addr, [k]: v } });

  return (
    <>
      <Button title={locating ? 'Getting location…' : 'Use current location'} loading={locating} icon={<Crosshair size={16} color={colors.white} />} onPress={useCurrent} />
      <T v="tiny" center style={{ marginVertical: space.md }}>— or search for your property —</T>
      <Field
        value={query}
        onChangeText={setQuery}
        placeholder="Search property, area or landmark"
        returnKeyType="search"
        onSubmitEditing={search}
        left={<Search size={16} color={colors.textMuted} />}
        right={searching ? <ActivityIndicator color={colors.primary} /> : <T v="small" bold color={colors.primary} onPress={search}>Search</T>}
      />
      {results.length ? (
        <Card padded={false} style={{ marginBottom: space.md }}>
          {results.slice(0, 8).map((r, i) => (
            <Pressable key={`${r.name}-${i}`} onPress={() => pick(r)} style={[styles.result, i > 0 && styles.divider]}>
              <MapPin size={14} color={colors.primary} />
              <T style={{ flex: 1 }} lines={2}>{r.name}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {form.coordinates[0] ? (
        <View style={styles.coords}>
          <MapPin size={14} color={colors.success} />
          <T v="tiny" bold color={colors.success}>
            Pinned at {Number(form.coordinates[1]).toFixed(5)}, {Number(form.coordinates[0]).toFixed(5)}
          </T>
        </View>
      ) : null}
      <Field label="Full address *" value={addr.fullAddress} onChangeText={(v) => setAddr('fullAddress', v)} multiline placeholder="Building, street, locality" />
      <Row gap={space.md}>
        <Field label="Area" value={addr.area} onChangeText={(v) => setAddr('area', v)} style={{ flex: 1 }} />
        <Field label="City *" value={addr.city} onChangeText={(v) => setAddr('city', v)} style={{ flex: 1 }} />
      </Row>
      <Row gap={space.md}>
        <Field label="State" value={addr.state} onChangeText={(v) => setAddr('state', v)} style={{ flex: 1 }} />
        <Field label="Pincode" value={addr.pincode} onChangeText={(v) => setAddr('pincode', v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" style={{ flex: 1 }} />
      </Row>
      <Field label="Country" value={addr.country} onChangeText={(v) => setAddr('country', v)} />
    </>
  );
}

/* ---------- 3. Amenities ---------- */
export function StepAmenities({ cfg, form, set }: StepProps) {
  return (
    <>
      <T v="small" style={{ marginBottom: space.md }}>Select everything your property offers.</T>
      <CheckGrid options={cfg.amenities} value={form.amenities} onChange={(amenities) => set({ amenities })} />
    </>
  );
}

/* ---------- 4. Nearby places ---------- */
export function StepNearby({ form, set, setError }: StepProps) {
  const [editing, setEditing] = useState<number | null>(null); // -1 = new
  const [draft, setDraft] = useState<Nearby>({ name: '', type: 'tourist', distanceKm: '' });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const start = (i: number) => {
    if (i === -1 && form.nearbyPlaces.length >= 5) return setError('Maximum 5 nearby places allowed');
    setError('');
    setEditing(i);
    setDraft(i === -1 ? { name: '', type: 'tourist', distanceKm: '' } : { ...form.nearbyPlaces[i] });
    setQuery('');
    setResults([]);
  };

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true);
    try {
      const res = await req.get('/hotels/location/search', { params: { query: query.trim() } });
      setResults(Array.isArray(res?.results) ? res.results : []);
    } catch {
      setError('Failed to search places');
    } finally {
      setBusy(false);
    }
  };

  const pick = async (place: any) => {
    setResults([]);
    setQuery('');
    let km = '';
    const [lng, lat] = form.coordinates.map(Number);
    if (lat && lng && place.lat && place.lng) {
      try {
        const d = await req.get('/hotels/location/distance', { params: { originLat: lat, originLng: lng, destLat: place.lat, destLng: place.lng } });
        km = d?.distanceKm ? String(d.distanceKm) : '';
      } catch {
        // distance stays editable
      }
    }
    setDraft((p) => ({ ...p, name: place.name || '', type: place.type || p.type, distanceKm: km }));
  };

  const save = () => {
    if (!draft.name.trim()) return setError('Place name is required');
    if (draft.distanceKm === '' || Number.isNaN(Number(draft.distanceKm))) return setError('Enter the distance in km');
    const list = [...form.nearbyPlaces];
    if (editing === -1) list.push(draft);
    else if (editing !== null) list[editing] = draft;
    set({ nearbyPlaces: list });
    setEditing(null);
    setError('');
  };

  if (editing !== null) {
    return (
      <Card>
        <T v="h3" style={{ marginBottom: space.md }}>{editing === -1 ? 'Add nearby place' : 'Edit nearby place'}</T>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder="Search a place to fill name & distance"
          returnKeyType="search"
          onSubmitEditing={search}
          left={<Search size={16} color={colors.textMuted} />}
          right={busy ? <ActivityIndicator color={colors.primary} /> : <T v="small" bold color={colors.primary} onPress={search}>Search</T>}
        />
        {results.slice(0, 6).map((r, i) => (
          <Pressable key={`${r.name}-${i}`} onPress={() => pick(r)} style={[styles.result, styles.divider]}>
            <MapPin size={14} color={colors.primary} />
            <T style={{ flex: 1 }} lines={1}>{r.name}</T>
          </Pressable>
        ))}
        <Field label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} style={{ marginTop: space.md }} />
        <Select label="Type" value={draft.type} options={NEARBY_TYPES} onChange={(type) => setDraft({ ...draft, type })} />
        <Field label="Distance (km)" value={draft.distanceKm} onChangeText={(v) => setDraft({ ...draft, distanceKm: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" />
        <Row>
          <Button title="Cancel" variant="secondary" onPress={() => setEditing(null)} style={{ flex: 1 }} />
          <Button title="Save place" onPress={save} style={{ flex: 1 }} />
        </Row>
      </Card>
    );
  }

  return (
    <>
      <T v="small" style={{ marginBottom: space.md }}>Add up to 5 landmarks near your property (at least 1).</T>
      {form.nearbyPlaces.map((p, i) => (
        <Card key={`${p.name}-${i}`} style={{ marginBottom: space.sm, padding: space.md }}>
          <Row>
            <MapPin size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T bold>{p.name}</T>
              <T v="tiny">{NEARBY_TYPES.find((t) => t.value === p.type)?.label || p.type} · {p.distanceKm || 0} km</T>
            </View>
            <Pressable onPress={() => start(i)} hitSlop={8} style={{ padding: 6 }}>
              <Pencil size={16} color={colors.textMuted} />
            </Pressable>
            <Pressable onPress={() => set({ nearbyPlaces: form.nearbyPlaces.filter((_, x) => x !== i) })} hitSlop={8} style={{ padding: 6 }}>
              <Trash2 size={16} color={colors.danger} />
            </Pressable>
          </Row>
        </Card>
      ))}
      {form.nearbyPlaces.length < 5 ? <Button title="Add nearby place" variant="outline" icon={<Plus size={16} color={colors.primary} />} onPress={() => start(-1)} /> : null}
    </>
  );
}

/* ---------- 5. Images ---------- */
export function Gallery({ images, onChange, max = 20 }: { images: string[]; onChange: (next: string[]) => void; max?: number }) {
  const { busy, run } = useUploader('property');
  return (
    <View style={styles.gallery}>
      {images.map((u, i) => (
        <View key={`${u}-${i}`} style={styles.thumb}>
          <Img uri={u} style={StyleSheet.absoluteFill} />
          <Pressable onPress={() => onChange(images.filter((_, x) => x !== i))} style={styles.thumbX} hitSlop={6} accessibilityLabel="Remove image">
            <X size={12} color={colors.white} />
          </Pressable>
        </View>
      ))}
      {images.length < max ? (
        <Pressable
          disabled={busy}
          onPress={async () => {
            const f = await run();
            if (f) onChange([...images, f.url]);
          }}
          style={[styles.thumb, styles.addThumb]}
        >
          {busy ? <ActivityIndicator color={colors.primary} /> : <ImagePlus size={22} color={colors.textMuted} />}
          {!busy ? <T v="tiny" bold>{Platform.OS === 'web' ? 'Add' : 'Add photo'}</T> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

export function StepImages({ form, set }: StepProps) {
  return (
    <>
      <ImageSlot label="Cover image *" value={form.coverImage} onChange={(coverImage) => set({ coverImage })} height={180} />
      <View style={{ height: space.lg }} />
      <Label>Property photos * (at least 4) · {form.propertyImages.length} added</Label>
      <Gallery images={form.propertyImages} onChange={(propertyImages) => set({ propertyImages })} />
    </>
  );
}

/* ---------- 7. Rules ---------- */
export function StepRules({ form, set }: StepProps) {
  const custom = form.houseRules.filter((r) => !HOUSE_RULES_OPTIONS.includes(r));
  const [customText, setCustomText] = useState(custom.join(', '));
  const setCustom = (text: string) => {
    setCustomText(text);
    const parsed = text.split(',').map((s) => s.trim()).filter(Boolean);
    set({ houseRules: [...form.houseRules.filter((r) => HOUSE_RULES_OPTIONS.includes(r)), ...parsed] });
  };
  return (
    <>
      <Row gap={space.md}>
        <Field label="Check-in time *" value={form.checkInTime} onChangeText={(checkInTime) => set({ checkInTime })} placeholder="12:00 PM" style={{ flex: 1 }} />
        <Field label="Check-out time *" value={form.checkOutTime} onChangeText={(checkOutTime) => set({ checkOutTime })} placeholder="11:00 AM" style={{ flex: 1 }} />
      </Row>
      <Field
        label="Cancellation policy *"
        value={form.cancellationPolicy}
        onChangeText={(cancellationPolicy) => set({ cancellationPolicy })}
        multiline
        placeholder="e.g. Free cancellation up to 24 hours before check-in..."
      />
      <View style={[styles.gallery, { marginTop: -space.sm, marginBottom: space.lg }]}>
        {CANCELLATION_SUGGESTIONS.map((s) => (
          <Pressable key={s} onPress={() => set({ cancellationPolicy: s })} style={styles.suggest}>
            <T v="tiny" bold color={colors.primary}>{s}</T>
          </Pressable>
        ))}
      </View>
      <Label>House rules</Label>
      <View style={{ marginBottom: space.md }}>
        <CheckGrid
          options={HOUSE_RULES_OPTIONS}
          value={form.houseRules}
          onChange={(next) => {
            const picked = next.filter((r) => HOUSE_RULES_OPTIONS.includes(r));
            set({ houseRules: [...picked, ...custom] });
          }}
        />
      </View>
      <Field label="Other rules (comma separated)" value={customText} onChangeText={setCustom} placeholder="e.g. Quiet hours after 10 PM" />
    </>
  );
}

/* ---------- 8. Documents ---------- */
export function StepDocuments({ form, set }: StepProps) {
  return (
    <>
      <T v="small" style={{ marginBottom: space.md }}>Upload clear photos. Required documents are marked *.</T>
      <View style={{ gap: space.lg }}>
        {form.documents.map((d, i) => (
          <ImageSlot
            key={d.type}
            label={`${d.name}${d.required ? ' *' : ' (optional)'}`}
            value={d.fileUrl}
            height={150}
            onChange={(fileUrl) => set({ documents: form.documents.map((x, j) => (j === i ? { ...x, fileUrl } : x)) })}
          />
        ))}
      </View>
    </>
  );
}

/* ---------- 9. Review ---------- */
export function StepReview({ cfg, form, rooms }: StepProps) {
  return (
    <>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <Img uri={form.coverImage} style={{ width: '100%', height: 160 }} />
        <View style={{ padding: space.lg }}>
          <T v="tiny" bold color={colors.primary}>{cfg.label.toUpperCase()}</T>
          <T v="h3">{form.propertyName}</T>
          <T v="small">{form.shortDescription}</T>
          <T v="tiny" style={{ marginTop: 4 }}>{form.address.fullAddress}</T>
        </View>
      </Card>
      <Card style={{ marginTop: space.md }}>
        <InfoRow label="Photos" value={`${form.propertyImages.length + (form.coverImage ? 1 : 0)}`} />
        <InfoRow label="Amenities" value={`${form.amenities.length}`} />
        <InfoRow label="Nearby places" value={`${form.nearbyPlaces.length}`} />
        <InfoRow label="Check-in / out" value={`${form.checkInTime} / ${form.checkOutTime}`} />
        <InfoRow label="Documents" value={`${form.documents.filter((d) => d.fileUrl).length} of ${form.documents.length}`} />
      </Card>
      <T v="h3" style={{ marginTop: space.lg, marginBottom: space.sm }}>{rooms.length} {cfg.inventory === 'bed' ? 'bed type(s)' : 'room type(s)'}</T>
      {rooms.map((r) => (
        <Card key={r.key} style={{ marginBottom: space.sm, padding: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold style={{ flex: 1 }}>{r.name}</T>
            <T bold color={colors.primary}>{rupees(r.pricePerNight)}/night</T>
          </Row>
          <T v="tiny">{r.totalInventory || (r.inventoryType === 'entire' ? 1 : 0)} {r.inventoryType === 'bed' ? 'beds' : r.inventoryType === 'entire' ? 'unit(s)' : 'rooms'} · up to {r.maxAdults || '-'} adults · {r.images.length} photos</T>
        </Card>
      ))}
      <T v="tiny" center style={{ marginTop: space.md }}>
        After you submit, our team verifies the property before it goes live.
      </T>
    </>
  );
}


const styles = StyleSheet.create({
  result: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  coords: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.successSoft, borderRadius: radius.sm, padding: space.sm, marginBottom: space.md },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: '31.5%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.primarySoft },
  addThumb: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', gap: 4 },
  thumbX: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  suggest: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
});

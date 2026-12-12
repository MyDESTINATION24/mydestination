import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { BedDouble, Pencil, Plus, Trash2, Users, X } from 'lucide-react-native';
import { Button, Card, Field, Img, Row, T } from '../ui';
import { CheckGrid, Label, Segmented, StepProps } from './common';
import { Gallery } from './steps';
import { colors, rupees, space } from '@/theme';
import { blankRoom, RoomType } from '@/lib/propertyForm';
import { TypeConfig } from '@/lib/propertyTypes';

const digits = (v: string) => v.replace(/\D/g, '');

/** Step 6: room / bed / unit types (website "Room Types" step + its editor). */
export function StepRooms({ cfg, rooms, setRooms }: StepProps) {
  const [editing, setEditing] = useState<RoomType | null>(null);
  const noun = cfg.inventory === 'bed' ? 'bed type' : cfg.inventory === 'entire' ? 'unit' : 'room type';

  const save = (r: RoomType) => {
    const exists = rooms.some((x) => x.key === r.key);
    setRooms(exists ? rooms.map((x) => (x.key === r.key ? r : x)) : [...rooms, r]);
    setEditing(null);
  };

  const remove = (r: RoomType) =>
    Alert.alert(`Remove ${r.name || noun}?`, r.backendId ? 'It is deleted when you submit the property.' : undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setRooms(rooms.filter((x) => x.key !== r.key)) },
    ]);

  return (
    <>
      <T v="small" style={{ marginBottom: space.md }}>
        Add each {noun} guests can book, with its price, capacity and at least 3 photos.
      </T>
      {rooms.map((r) => (
        <Card key={r.key} style={{ marginBottom: space.sm, padding: space.md }}>
          <Row style={{ alignItems: 'flex-start' }} gap={space.md}>
            <Img uri={r.images[0]} style={{ width: 60, height: 60, borderRadius: 12 }} />
            <View style={{ flex: 1 }}>
              <T bold lines={1}>{r.name || 'Untitled'}</T>
              <Row gap={space.md}>
                <Row gap={4}><BedDouble size={12} color={colors.textMuted} /><T v="tiny">{r.totalInventory || '0'} {r.inventoryType === 'bed' ? 'beds' : r.inventoryType === 'entire' ? 'unit(s)' : 'rooms'}</T></Row>
                <Row gap={4}><Users size={12} color={colors.textMuted} /><T v="tiny">{r.maxAdults || '-'} adults</T></Row>
              </Row>
              <T bold color={colors.primary}>{r.pricePerNight ? `${rupees(r.pricePerNight)} / night` : 'No price yet'}</T>
              {r.images.length < 3 ? <T v="tiny" color={colors.danger}>Needs {3 - r.images.length} more photo(s)</T> : null}
            </View>
            <Pressable onPress={() => setEditing({ ...r, images: [...r.images], amenities: [...r.amenities] })} hitSlop={8} style={{ padding: 6 }}>
              <Pencil size={16} color={colors.textMuted} />
            </Pressable>
            <Pressable onPress={() => remove(r)} hitSlop={8} style={{ padding: 6 }}>
              <Trash2 size={16} color={colors.danger} />
            </Pressable>
          </Row>
        </Card>
      ))}
      <Button title={`Add ${noun}`} variant="outline" icon={<Plus size={16} color={colors.primary} />} onPress={() => setEditing(blankRoom(cfg))} />
      {editing ? <RoomEditor cfg={cfg} initial={editing} onCancel={() => setEditing(null)} onSave={save} /> : null}
    </>
  );
}

function RoomEditor({ cfg, initial, onCancel, onSave }: { cfg: TypeConfig; initial: RoomType; onCancel: () => void; onSave: (r: RoomType) => void }) {
  const [r, setR] = useState<RoomType>(initial);
  const [error, setError] = useState('');
  const set = (patch: Partial<RoomType>) => setR((p) => ({ ...p, ...patch }));
  const bed = r.inventoryType === 'bed';
  const entire = r.inventoryType === 'entire';

  const save = () => {
    if (!r.name.trim()) return setError('Name is required');
    if (!Number(r.pricePerNight)) return setError('Price per night is required');
    if (!Number(r.maxAdults)) return setError('Max adults is required');
    if (!entire && !Number(r.totalInventory)) return setError(`Total ${bed ? 'beds' : 'rooms'} is required`);
    if (bed && !Number(r.bedsPerRoom)) return setError('Beds per room is required');
    if (r.images.length < 3) return setError('Add at least 3 photos');
    onSave(r);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Row style={styles.head}>
          <Pressable onPress={onCancel} hitSlop={10} accessibilityLabel="Close">
            <X size={22} color={colors.text} />
          </Pressable>
          <T v="h3" style={{ flex: 1 }}>{initial.name ? `Edit ${initial.name}` : `New ${bed ? 'bed type' : entire ? 'unit' : 'room type'}`}</T>
        </Row>
        <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }}>
          {cfg.inventory === 'choice' ? (
            <>
              <Label>Inventory type</Label>
              <Segmented
                options={[
                  { value: 'room', label: 'Private rooms' },
                  { value: 'entire', label: 'Entire homestay' },
                ]}
                value={r.inventoryType}
                onChange={(v) => {
                  const fresh = blankRoom(cfg, v as 'room' | 'entire');
                  set({ ...fresh, key: r.key, backendId: r.backendId, images: r.images, amenities: r.amenities, name: v === 'entire' ? 'Entire Homestay' : 'Deluxe Private Room' });
                }}
              />
            </>
          ) : null}
          {bed ? (
            <>
              <Label>Room category</Label>
              <Segmented
                options={[
                  { value: 'shared', label: 'Shared dorm' },
                  { value: 'private', label: 'Private room' },
                ]}
                value={r.roomCategory}
                onChange={(roomCategory) => set({ roomCategory })}
              />
            </>
          ) : null}
          <Field label="Name *" value={r.name} onChangeText={(name) => set({ name })} placeholder={bed ? 'e.g. 6-Bed Mixed Dorm' : entire ? 'e.g. Entire Villa' : 'e.g. Deluxe Room'} />
          <Row gap={space.md}>
            <Field label={entire ? 'Units' : bed ? 'Total beds *' : 'Total rooms *'} value={r.totalInventory} onChangeText={(v) => set({ totalInventory: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
            {bed ? <Field label="Beds per room *" value={r.bedsPerRoom} onChangeText={(v) => set({ bedsPerRoom: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} /> : null}
          </Row>
          {cfg.sendsBase && !entire ? (
            <Row gap={space.md}>
              <Field label="Base adults" value={r.baseAdults} onChangeText={(v) => set({ baseAdults: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
              <Field label="Base children" value={r.baseChildren} onChangeText={(v) => set({ baseChildren: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
            </Row>
          ) : null}
          <Row gap={space.md}>
            <Field label="Max adults *" value={r.maxAdults} onChangeText={(v) => set({ maxAdults: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
            <Field label="Max children" value={r.maxChildren} onChangeText={(v) => set({ maxChildren: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
          <Row gap={space.md}>
            <Field label="Price / night (₹) *" value={r.pricePerNight} onChangeText={(v) => set({ pricePerNight: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
            <Field label="Original price (₹)" value={r.originalPrice} onChangeText={(v) => set({ originalPrice: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
          <Row gap={space.md}>
            <Field label="Extra adult (₹)" value={r.extraAdultPrice} onChangeText={(v) => set({ extraAdultPrice: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
            <Field label="Extra child (₹)" value={r.extraChildPrice} onChangeText={(v) => set({ extraChildPrice: digits(v) })} keyboardType="number-pad" style={{ flex: 1 }} />
          </Row>
          <Label>Amenities</Label>
          <View style={{ marginBottom: space.lg }}>
            <CheckGrid options={cfg.roomAmenities} value={r.amenities} onChange={(amenities) => set({ amenities })} />
          </View>
          <Label>Photos * (at least 3) · {r.images.length} added</Label>
          <Gallery images={r.images} onChange={(images) => set({ images })} max={10} />
          {error ? <T v="small" color={colors.danger} bold style={{ marginTop: space.lg }}>{error}</T> : null}
        </KeyboardAwareScrollView>
        <Row style={styles.foot}>
          <Button title="Cancel" variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
          <Button title="Save" onPress={save} style={{ flex: 1 }} />
        </Row>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { padding: space.lg, gap: space.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  foot: { padding: space.lg, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
});

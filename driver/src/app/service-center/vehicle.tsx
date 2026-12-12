import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import { Button, Card, Chip, Field, Header, Img, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { loadVehicles } from '@/lib/serviceCenter';
import { pickImage } from '@/lib/pickImage';
import { uploadImage } from '@/lib/documents';

type Pkg = { id: string; label: string; durationHours: string; price: string; includedKm: string; extraHourPrice: string; extraKmPrice: string; active: boolean };
const DEFAULT_PKGS: Pkg[] = [
  { id: 'pkg-6h', label: '6 Hours', durationHours: '6', price: '799', includedKm: '60', extraHourPrice: '120', extraKmPrice: '12', active: true },
  { id: 'pkg-12h', label: '12 Hours', durationHours: '12', price: '1299', includedKm: '120', extraHourPrice: '110', extraKmPrice: '11', active: true },
  { id: 'pkg-24h', label: '24 Hours', durationHours: '24', price: '1999', includedKm: '240', extraHourPrice: '95', extraKmPrice: '10', active: true },
];
const blank = () => ({
  name: '',
  short_description: '',
  description: '',
  vehicleCategory: 'Car',
  capacity: '4',
  luggageCapacity: '2',
  coverImage: '',
  galleryImages: [] as string[],
  amenities: 'AC, GPS, Charging Port',
  pricing: DEFAULT_PKGS,
  status: 'active',
});
const fromVehicle = (v: any) => ({
  name: v?.name || '',
  short_description: v?.short_description || '',
  description: v?.description || '',
  vehicleCategory: v?.vehicleCategory || 'Car',
  capacity: String(v?.capacity ?? 4),
  luggageCapacity: String(v?.luggageCapacity ?? 0),
  coverImage: v?.coverImage || v?.image || '',
  galleryImages: Array.isArray(v?.galleryImages) ? v.galleryImages.filter(Boolean) : [],
  amenities: Array.isArray(v?.amenities) ? v.amenities.join(', ') : '',
  pricing: (Array.isArray(v?.pricing) && v.pricing.length ? v.pricing : DEFAULT_PKGS).map((p: any, i: number) => ({
    id: String(p.id || `pkg-${i + 1}`),
    label: String(p.label || ''),
    durationHours: String(p.durationHours ?? ''),
    price: String(p.price ?? 0),
    includedKm: String(p.includedKm ?? 0),
    extraHourPrice: String(p.extraHourPrice ?? 0),
    extraKmPrice: String(p.extraKmPrice ?? 0),
    active: p.active !== false,
  })),
  status: v?.status === 'inactive' ? 'inactive' : 'active',
});

/** Website ServiceCenterVehicleDetails: create/edit/delete a rental vehicle and its pricing packages. */
export default function ServiceCenterVehicle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [form, setForm] = useState(blank());
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    loadVehicles()
      .then((list) => {
        const v = list.find((x: any) => String(x.id || x._id) === String(id));
        if (v) setForm(fromVehicle(v));
        else setError('Vehicle not found');
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const set = <K extends keyof ReturnType<typeof blank>>(k: K, v: ReturnType<typeof blank>[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setPkg = (i: number, k: keyof Pkg, v: any) => setForm((f) => ({ ...f, pricing: f.pricing.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const num = (v: string) => v.replace(/[^\d.]/g, '');

  const upload = async (target: 'cover' | 'gallery') => {
    try {
      const img = await pickImage(false, { quality: 0.7 });
      if (!img) return;
      setUploading(target);
      const url = await uploadImage(img.dataUrl, 'service-center-vehicles');
      if (target === 'cover') set('coverImage', url);
      else set('galleryImages', [...form.galleryImages, url]);
    } catch (e) {
      setError(errorMessage(e, 'Upload failed'));
    } finally {
      setUploading('');
    }
  };

  const save = async () => {
    if (!form.name.trim()) return setError('Vehicle name is required');
    const pricing = form.pricing
      .map((p, i) => ({
        id: String(p.id || `pkg-${Date.now()}-${i}`),
        label: p.label.trim(),
        durationHours: Number(p.durationHours || 0),
        price: Number(p.price || 0),
        includedKm: Number(p.includedKm || 0),
        extraHourPrice: Number(p.extraHourPrice || 0),
        extraKmPrice: Number(p.extraKmPrice || 0),
        active: p.active !== false,
      }))
      .filter((p) => p.label && p.durationHours > 0);
    if (!pricing.length) return setError('Every pricing package needs a label and valid duration');
    const payload = {
      transport_type: 'rental',
      name: form.name.trim(),
      short_description: form.short_description.trim(),
      description: form.description.trim(),
      vehicleCategory: form.vehicleCategory.trim() || 'Car',
      image: form.coverImage.trim(),
      coverImage: form.coverImage.trim(),
      galleryImages: form.galleryImages.filter(Boolean),
      capacity: Number(form.capacity || 4),
      luggageCapacity: Number(form.luggageCapacity || 0),
      amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
      pricing,
      status: form.status,
    };
    setSaving(true);
    setError('');
    try {
      if (id) await req.patch(`/drivers/service-center/vehicles/${id}`, payload);
      else await req.post('/drivers/service-center/vehicles', payload);
      router.back();
    } catch (e) {
      setError(errorMessage(e, id ? 'Unable to update vehicle' : 'Unable to create vehicle'));
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete this rental vehicle?', form.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete(`/drivers/service-center/vehicles/${id}`);
            router.back();
          } catch (e) {
            setError(errorMessage(e, 'Unable to delete vehicle'));
          }
        },
      },
    ]);

  if (loading) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={id ? 'Edit vehicle' : 'New rental vehicle'}
        right={
          id ? (
            <Pressable onPress={remove} hitSlop={10}>
              <Trash2 size={20} color={colors.danger} />
            </Pressable>
          ) : undefined
        }
      />
      <Screen contentStyle={{ padding: space.lg, gap: space.md }} footer={<Button title={id ? 'Save vehicle' : 'Create vehicle'} loading={saving} disabled={!!uploading} onPress={save} />}>
        <Card>
          <Pressable onPress={() => upload('cover')} style={{ height: 150, borderRadius: radius.md, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: space.md }}>
            {form.coverImage ? <Img uri={form.coverImage} style={{ width: '100%', height: '100%' }} /> : <ImagePlus size={30} color={colors.textFaint} />}
            {uploading === 'cover' ? <ActivityIndicator color={colors.white} size="large" style={{ position: 'absolute' }} /> : null}
          </Pressable>
          <Field label="Vehicle name" value={form.name} onChangeText={(v) => set('name', v)} />
          <Field label="Category" value={form.vehicleCategory} onChangeText={(v) => set('vehicleCategory', v)} placeholder="Car, SUV, Bike" />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.md }}>
            <T style={{ flex: 1 }}>Active</T>
            <Switch value={form.status === 'active'} onValueChange={(on) => set('status', on ? 'active' : 'inactive')} trackColor={{ true: colors.success }} />
          </View>
          <Field label="Short description" value={form.short_description} onChangeText={(v) => set('short_description', v)} />
          <Field label="Description" value={form.description} multiline onChangeText={(v) => set('description', v)} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Field label="Capacity" style={{ flex: 1 }} value={form.capacity} keyboardType="number-pad" onChangeText={(v) => set('capacity', num(v))} />
            <Field label="Luggage" style={{ flex: 1 }} value={form.luggageCapacity} keyboardType="number-pad" onChangeText={(v) => set('luggageCapacity', num(v))} />
          </View>
          <Field label="Amenities (comma separated)" value={form.amenities} onChangeText={(v) => set('amenities', v)} />
        </Card>

        <Card>
          <SectionTitle title="Gallery" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
            {form.galleryImages.map((g, i) => (
              <View key={g + i}>
                <Img uri={g} style={{ width: 80, height: 64, borderRadius: radius.md }} />
                <Pressable onPress={() => set('galleryImages', form.galleryImages.filter((_, j) => j !== i))} style={{ position: 'absolute', top: 2, right: 2, backgroundColor: colors.white, borderRadius: 10 }}>
                  <X size={14} color={colors.danger} />
                </Pressable>
              </View>
            ))}
            <Pressable onPress={() => upload('gallery')} style={{ width: 80, height: 64, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              {uploading === 'gallery' ? <ActivityIndicator color={colors.primary} /> : <Plus size={20} color={colors.textMuted} />}
            </Pressable>
          </View>
        </Card>

        <SectionTitle title="Pricing packages" action="Add" onAction={() => set('pricing', [...form.pricing, { id: `pkg-${Date.now()}`, label: '', durationHours: '', price: '', includedKm: '', extraHourPrice: '', extraKmPrice: '', active: true }])} />
        {form.pricing.map((p, i) => (
          <Card key={p.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm }}>
              <Chip label={p.active ? 'Active' : 'Hidden'} active={p.active} onPress={() => setPkg(i, 'active', !p.active)} />
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => set('pricing', form.pricing.filter((_, j) => j !== i))} hitSlop={8}>
                <Trash2 size={18} color={colors.textFaint} />
              </Pressable>
            </View>
            <Field label="Label" value={p.label} onChangeText={(v) => setPkg(i, 'label', v)} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Field label="Hours" style={{ flex: 1 }} value={p.durationHours} keyboardType="decimal-pad" onChangeText={(v) => setPkg(i, 'durationHours', num(v))} />
              <Field label="Price ₹" style={{ flex: 1 }} value={p.price} keyboardType="decimal-pad" onChangeText={(v) => setPkg(i, 'price', num(v))} />
              <Field label="Incl. KM" style={{ flex: 1 }} value={p.includedKm} keyboardType="decimal-pad" onChangeText={(v) => setPkg(i, 'includedKm', num(v))} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Field label="Extra hour ₹" style={{ flex: 1 }} value={p.extraHourPrice} keyboardType="decimal-pad" onChangeText={(v) => setPkg(i, 'extraHourPrice', num(v))} />
              <Field label="Extra KM ₹" style={{ flex: 1 }} value={p.extraKmPrice} keyboardType="decimal-pad" onChangeText={(v) => setPkg(i, 'extraKmPrice', num(v))} />
            </View>
          </Card>
        ))}
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

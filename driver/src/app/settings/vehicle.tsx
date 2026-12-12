import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Camera, Car, ImagePlus } from 'lucide-react-native';
import { Button, Card, ErrorView, Field, Header, Img, Loading, Screen, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, listOf, req, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { pickImage } from '@/lib/pickImage';
import { uploadImage } from '@/lib/documents';
import { VEHICLE_NUMBER_REGEX, normalizeVehicleNumber } from '@/lib/vehicleForm';

type Form = { vehicleTypeId: string; vehicleMake: string; vehicleModel: string; vehicleNumber: string; vehicleColor: string; vehicleImage: string };
const typeId = (d: any) => String(d?.vehicleTypeId?._id || d?.vehicleTypeId || '');
const build = (d: any): Form => ({
  vehicleTypeId: typeId(d),
  vehicleMake: d?.vehicleMake || '',
  vehicleModel: d?.vehicleModel || '',
  vehicleNumber: d?.vehicleNumber || '',
  vehicleColor: d?.vehicleColor || '',
  vehicleImage: d?.vehicleImage || '',
});
const typeName = (t: any) => String(t?.name || t?.vehicle_type_name || '');

async function loadTypes() {
  try {
    return listOf(await req.get('/admin/types/vehicle-types'));
  } catch {
    return listOf(await req.get('/users/vehicle-types'));
  }
}

/** Website VehicleFleet: view and edit the driver's vehicle (PATCH /drivers/vehicle; changes need re-approval). */
export default function Vehicle() {
  const { refreshMe } = useAuth();
  const { data, loading, error, reload } = useApi(
    () => Promise.all([req.get('/drivers/me'), loadTypes()]).then(([b, types]) => ({ driver: unwrap(b)?.driver || unwrap(b), types })),
    [],
  );
  const driver = data?.driver;
  const types = (data?.types || []).filter((t: any) => t.active !== false && t.status !== 0 && t.status !== 'inactive');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form>(build(null));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (driver) setForm(build(driver));
  }, [driver]);

  const set = (k: keyof Form, v: string) =>
    setForm((f) => (k === 'vehicleTypeId' && v !== f.vehicleTypeId ? { ...build(null), vehicleTypeId: v } : { ...f, [k]: v }));

  const photo = async (camera: boolean) => {
    try {
      const img = await pickImage(camera, { quality: 0.7 });
      if (!img) return;
      setUploading(true);
      set('vehicleImage', await uploadImage(img.dataUrl, 'driver-vehicles'));
    } catch (e) {
      Alert.alert('Photo', errorMessage(e, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form.vehicleTypeId) return setMsg('Select a vehicle type first.');
    const number = normalizeVehicleNumber(form.vehicleNumber);
    if (number && !VEHICLE_NUMBER_REGEX.test(number)) return setMsg('Enter a valid vehicle number, e.g. MH12AB1234');
    const changed = JSON.stringify({ ...build(driver), vehicleImage: '' }) !== JSON.stringify({ ...form, vehicleNumber: number, vehicleImage: '' });
    setSaving(true);
    setMsg('');
    try {
      const body: any = await req.patch('/drivers/vehicle', { ...form, vehicleNumber: number });
      const next = unwrap(body)?.driver || unwrap(body);
      await refreshMe();
      setEditing(false);
      if (next?.status === 'pending' || next?.approve === false || next?.vehicleApprovalRequested || changed) {
        Alert.alert('Sent for approval', body?.message || 'Vehicle updated and sent to admin for approval. Your status is now pending.');
        router.replace('/register/status');
        return;
      }
      setMsg(body?.message || 'Vehicle updated successfully.');
      reload();
    } catch (e) {
      setMsg(errorMessage(e, 'Could not update vehicle'));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <Loading />;
  if (error) return <ErrorView message={error} onRetry={reload} />;

  const current = types.find((t: any) => String(t._id || t.id) === form.vehicleTypeId);
  const title = [driver?.vehicleMake, driver?.vehicleModel].filter(Boolean).join(' ') || typeName(current) || driver?.vehicleType || 'Vehicle';

  return (
    <View style={{ flex: 1 }}>
      <Header title="Vehicle details" />
      <Screen
        contentStyle={{ padding: space.lg, gap: space.lg }}
        footer={
          editing ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => (setEditing(false), setForm(build(driver)))} />
              <Button title="Save" style={{ flex: 1 }} loading={saving} disabled={uploading} onPress={save} />
            </View>
          ) : (
            <Button title="Edit vehicle" onPress={() => setEditing(true)} />
          )
        }
      >
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: space.sm }}>
          <View style={{ height: 130, borderRadius: radius.md, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}>
            {form.vehicleImage || current?.image ? (
              <Img uri={form.vehicleImage || current?.image} style={{ width: '100%', height: '100%' }} fit={form.vehicleImage ? 'cover' : 'contain'} />
            ) : (
              <Car size={48} color={colors.accent} />
            )}
            {uploading ? <ActivityIndicator color={colors.white} size="large" style={{ position: 'absolute' }} /> : null}
          </View>
          <T v="h2" color={colors.white}>
            {title}
          </T>
          <T bold color={colors.accent}>
            {driver?.vehicleNumber || 'Number not set'}
          </T>
          <T v="small" color="#94A3B8">
            {typeName(current) || driver?.vehicleType || 'Type'} • {driver?.vehicleColor || 'Color not set'}
          </T>
        </View>

        {editing ? (
          <Card>
            <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
              Vehicle type
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md }}>
              {types.map((t: any) => {
                const id = String(t._id || t.id);
                const on = form.vehicleTypeId === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => set('vehicleTypeId', id)}
                    style={{ width: '31%', alignItems: 'center', padding: space.sm, borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : colors.card }}
                  >
                    <Img uri={t.image || t.icon || t.map_icon} style={{ width: 52, height: 40 }} fit="contain" />
                    <T v="tiny" bold center lines={1} color={colors.text}>
                      {typeName(t).toUpperCase()}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <Field label="Make" value={form.vehicleMake} onChangeText={(v) => set('vehicleMake', v)} placeholder="e.g. Maruti Suzuki" />
            <Field label="Model" value={form.vehicleModel} onChangeText={(v) => set('vehicleModel', v)} placeholder="e.g. Dzire" />
            <Field label="Vehicle number" value={form.vehicleNumber} autoCapitalize="characters" onChangeText={(v) => set('vehicleNumber', v.toUpperCase())} placeholder="MH12AB1234" />
            <Field label="Color" value={form.vehicleColor} onChangeText={(v) => set('vehicleColor', v)} placeholder="e.g. White" />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button small variant="secondary" title="Gallery" icon={<ImagePlus size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={uploading} onPress={() => photo(false)} />
              <Button small variant="secondary" title="Camera" icon={<Camera size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={uploading} onPress={() => photo(true)} />
            </View>
            <T v="tiny" style={{ marginTop: space.sm }}>
              Changing vehicle details sends your profile back to the admin for approval.
            </T>
          </Card>
        ) : null}
        {msg ? (
          <T v="small" color={colors.textMuted}>
            {msg}
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

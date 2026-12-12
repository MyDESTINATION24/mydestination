import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Camera, CheckCircle2, ImagePlus } from 'lucide-react-native';
import { Button, Card, Field, Header, Img, Loading, Screen, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { fleetVehicles, toVehicle, vehicleTypes } from '@/lib/owner';
import { fetchTemplates, uploadImage } from '@/lib/documents';
import { pickImage } from '@/lib/pickImage';
import { VEHICLE_NUMBER_REGEX, normalizeVehicleNumber } from '@/lib/vehicleForm';

/**
 * Website AddVehicle (POST /drivers/fleet/vehicles with fleet documents) and the
 * OwnerVehicleFleet edit (PATCH /drivers/fleet/vehicles/:id with rcFile).
 */
export default function VehicleForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [types, setTypes] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ vehicleTypeId: '', make: '', model: '', number: '', color: '' });
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([vehicleTypes().catch(() => []), fetchTemplates('fleet').catch(() => []), id ? fleetVehicles() : Promise.resolve([])])
      .then(([t, tpl, list]) => {
        setTypes(t.filter((x: any) => x.active !== false && x.status !== 0 && x.status !== 'inactive'));
        setTemplates(tpl);
        const v = id ? list.map(toVehicle).find((x) => x.id === id) : null;
        if (v) {
          setForm({ vehicleTypeId: v.vehicleTypeId, make: v.make, model: v.model, number: v.number, color: v.color });
          if (v.rc) setDocs({ rc: typeof v.rc === 'string' ? v.rc : '' });
        }
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  // Edit mode keeps the website's single RC upload; add mode uses the fleet document templates.
  const fields = useMemo(
    () => (id ? [{ key: 'rc', label: 'RC document', isRequired: false }] : templates.flatMap((t: any) => t.fields.map((f: any) => ({ key: f.key, label: f.label || f.key, isRequired: f.required ?? t.is_required ?? false })))),
    [id, templates],
  );

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (key: string, camera: boolean) => {
    try {
      const img = await pickImage(camera);
      if (!img) return;
      setUploading(key);
      const url = await uploadImage(img.dataUrl, 'fleet-vehicle-documents');
      setDocs((d) => ({ ...d, [key]: url }));
    } catch (e) {
      setError(errorMessage(e, 'Upload failed'));
    } finally {
      setUploading('');
    }
  };

  const submit = async () => {
    const number = normalizeVehicleNumber(form.number);
    if (!form.vehicleTypeId) return setError('Select a vehicle type');
    if (!form.make.trim() || !form.model.trim()) return setError('Enter the vehicle make and model');
    if (!VEHICLE_NUMBER_REGEX.test(number)) return setError('Enter a valid vehicle number, e.g. MH12AB1234');
    const missing = fields.find((f) => f.isRequired && !docs[f.key]);
    if (missing) return setError(`Upload ${missing.label}`);
    setSaving(true);
    setError('');
    try {
      if (id) {
        await req.patch(`/drivers/fleet/vehicles/${id}`, {
          vehicleTypeId: form.vehicleTypeId,
          vehicleMake: form.make.trim(),
          vehicleModel: form.model.trim(),
          vehicleNumber: number,
          vehicleColor: form.color.trim(),
          rcFile: docs.rc || undefined,
        });
      } else {
        const documents = Object.fromEntries(Object.entries(docs).map(([k, url]) => [k, { previewUrl: url, secureUrl: url, uploaded: true }]));
        await req.post('/drivers/fleet/vehicles', { vehicleTypeId: form.vehicleTypeId, make: form.make.trim(), model: form.model.trim(), number, color: form.color.trim(), documents });
      }
      setDone(true);
    } catch (e) {
      setError(errorMessage(e, 'Failed to submit vehicle'));
    } finally {
      setSaving(false);
    }
  };

  const title = id ? 'Edit vehicle' : 'Add vehicle';
  if (done)
    return (
      <View style={{ flex: 1 }}>
        <Header title={title} />
        <Screen contentStyle={{ padding: space.xl, alignItems: 'center', gap: space.md }} footer={<Button title="Back to fleet" onPress={() => router.back()} />}>
          <CheckCircle2 size={64} color={colors.success} style={{ marginTop: space.xxl }} />
          <T v="h2" center>
            Sent for approval
          </T>
          <T v="small" center>
            The admin reviews the vehicle and its documents. You can track the status in your fleet.
          </T>
        </Screen>
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <Header title={title} />
      {loading ? (
        <Loading />
      ) : (
        <Screen contentStyle={{ padding: space.lg, gap: space.md }} footer={<Button title={id ? 'Save & resubmit' : 'Submit vehicle'} loading={saving} disabled={!!uploading} onPress={submit} />}>
          <Card>
            <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
              Vehicle type
            </T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md }}>
              {types.map((t: any) => {
                const tid = String(t._id || t.id);
                const on = form.vehicleTypeId === tid;
                return (
                  <Pressable
                    key={tid}
                    onPress={() => set('vehicleTypeId')(tid)}
                    style={{ width: '31%', alignItems: 'center', padding: space.sm, borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : colors.card }}
                  >
                    <Img uri={t.image || t.icon || t.map_icon} style={{ width: 52, height: 40 }} fit="contain" />
                    <T v="tiny" bold center lines={1} color={colors.text}>
                      {String(t.name || t.vehicle_type_name || '').toUpperCase()}
                    </T>
                  </Pressable>
                );
              })}
            </View>
            <Field label="Make" value={form.make} onChangeText={set('make')} placeholder="e.g. Maruti Suzuki" />
            <Field label="Model" value={form.model} onChangeText={set('model')} placeholder="e.g. Ertiga" />
            <Field label="Vehicle number" value={form.number} autoCapitalize="characters" onChangeText={(v) => set('number')(v.toUpperCase())} placeholder="MH12AB1234" />
            <Field label="Color" value={form.color} onChangeText={set('color')} placeholder="e.g. White" />
          </Card>
          {fields.map((f) => (
            <Card key={f.key} style={{ gap: space.sm }}>
              <T bold>
                {f.label}
                {f.isRequired ? <T color={colors.danger}> *</T> : null}
              </T>
              <View style={{ height: 130, borderRadius: radius.md, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {docs[f.key] ? <Img uri={docs[f.key]} style={{ position: 'absolute', width: '100%', height: '100%' }} /> : <ImagePlus size={28} color={colors.textFaint} />}
                {uploading === f.key ? <ActivityIndicator color={colors.white} size="large" style={{ position: 'absolute' }} /> : null}
              </View>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button small variant="secondary" title="Gallery" icon={<ImagePlus size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!uploading} onPress={() => upload(f.key, false)} />
                <Button small variant="secondary" title="Camera" icon={<Camera size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!uploading} onPress={() => upload(f.key, true)} />
              </View>
            </Card>
          ))}
          {error ? (
            <T v="small" color={colors.danger}>
              {error}
            </T>
          ) : null}
        </Screen>
      )}
    </View>
  );
}

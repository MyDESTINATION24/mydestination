import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Button, Field, Header, Loading, Screen, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { fleetDrivers } from '@/lib/owner';

const NAME = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Website AddDriver: POST /drivers/fleet/drivers or PATCH /drivers/fleet/drivers/:id. */
export default function DriverForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', salary: '' });
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    fleetDrivers()
      .then((list) => {
        const d = list.find((x: any) => String(x.id || x._id) === String(id));
        if (d) setForm({ name: d.name || '', phone: String(d.phone || ''), email: d.email || '', address: d.address || d.city || '', salary: d.salary ? String(d.salary) : '' });
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const name = form.name.trim();
    const phone = form.phone.replace(/\D/g, '');
    if (!NAME.test(name)) return setError('Enter a valid name (letters only)');
    if (!/^[6-9]\d{9}$/.test(phone)) return setError('Enter a valid 10-digit mobile number');
    if (form.email.trim() && !EMAIL.test(form.email.trim())) return setError('Enter a valid email address');
    setSaving(true);
    setError('');
    const payload = { name, phone, email: form.email.trim(), address: form.address.trim(), city: form.address.trim(), salary: Number(form.salary || 0) };
    try {
      if (id) await req.patch(`/drivers/fleet/drivers/${id}`, payload);
      else await req.post('/drivers/fleet/drivers', payload);
      setDone(true);
    } catch (e) {
      setError(errorMessage(e, 'Failed to submit driver request'));
    } finally {
      setSaving(false);
    }
  };

  if (done)
    return (
      <View style={{ flex: 1 }}>
        <Header title={id ? 'Edit driver' : 'Add driver'} />
        <Screen contentStyle={{ padding: space.xl, alignItems: 'center', gap: space.md }} footer={<Button title="Back to drivers" onPress={() => router.back()} />}>
          <CheckCircle2 size={64} color={colors.success} style={{ marginTop: space.xxl }} />
          <T v="h2" center>
            {id ? 'Driver updated' : 'Request sent'}
          </T>
          <T v="small" center>
            {id ? 'Driver details updated successfully.' : 'Driver details sent to admin. Status will update in 24-48 hours.'}
          </T>
        </Screen>
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <Header title={id ? 'Edit driver' : 'Add driver'} />
      {loading ? (
        <Loading />
      ) : (
        <Screen contentStyle={{ padding: space.xl }} footer={<Button title={id ? 'Save changes' : 'Submit for approval'} loading={saving} onPress={submit} />}>
          <Field label="Full name" value={form.name} onChangeText={set('name')} placeholder="Enter driver's name" />
          <Field label="Mobile number" value={form.phone} onChangeText={(v) => set('phone')(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" placeholder="10-digit mobile number" />
          <Field label="Email (optional)" value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" placeholder="driver@example.com" />
          <Field label="Address" value={form.address} onChangeText={set('address')} placeholder="Full residential address" />
          <Field label="Monthly salary (₹)" value={form.salary} onChangeText={(v) => set('salary')(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="Enter monthly salary" />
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

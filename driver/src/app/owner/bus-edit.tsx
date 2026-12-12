import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, ErrorView, Field, Header, Loading, Screen, T } from '@/components/ui';
import Select from '@/components/Select';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { busServices, fleetDrivers } from '@/lib/owner';

/** Edit a bus's basic details (PATCH /drivers/fleet/bus-services/:id); layout and routes stay on the website. */
export default function BusEdit() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const [bus, setBus] = useState<any>(null);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ operatorName: '', busName: '', serviceNumber: '', registrationNumber: '', coachType: '', seatPrice: '', ownerDriverId: '', originCity: '', destinationCity: '' });

  useEffect(() => {
    Promise.all([busServices(), fleetDrivers().catch(() => [])])
      .then(([list, d]) => {
        const b = list.find((x: any) => String(x.id || x._id) === String(id));
        if (!b) return setError('Bus not found');
        setBus(b);
        setDrivers(d);
        setForm({
          operatorName: b.operatorName || '',
          busName: b.busName || '',
          serviceNumber: b.serviceNumber || '',
          registrationNumber: b.registrationNumber || '',
          coachType: b.coachType || '',
          seatPrice: b.seatPrice != null ? String(b.seatPrice) : '',
          ownerDriverId: String(b.ownerDriverId || ''),
          originCity: b.route?.originCity || '',
          destinationCity: b.route?.destinationCity || '',
        });
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.operatorName.trim() || !form.busName.trim()) return setError('Operator and bus name are required');
    if (!form.originCity.trim() || !form.destinationCity.trim()) return setError('Origin and destination are required');
    setSaving(true);
    setError('');
    try {
      await req.patch(`/drivers/fleet/bus-services/${id}`, {
        ...bus,
        operatorName: form.operatorName.trim(),
        busName: form.busName.trim(),
        serviceNumber: form.serviceNumber.trim(),
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        coachType: form.coachType.trim(),
        seatPrice: Number(form.seatPrice || 0),
        ownerDriverId: form.ownerDriverId,
        route: { ...(bus.route || {}), originCity: form.originCity.trim(), destinationCity: form.destinationCity.trim() },
      });
      router.back();
    } catch (e) {
      setError(errorMessage(e, 'Could not save bus'));
    } finally {
      setSaving(false);
    }
  };

  if (error && !bus) return <ErrorView message={error} onRetry={() => router.back()} />;
  if (!bus) return <Loading />;

  return (
    <View style={{ flex: 1 }}>
      <Header title="Edit bus" subtitle={bus.busName} />
      <Screen contentStyle={{ padding: space.lg, gap: space.md }} footer={<Button title="Save changes" loading={saving} onPress={save} />}>
        <Card>
          <Field label="Operator name" value={form.operatorName} onChangeText={set('operatorName')} />
          <Field label="Bus name" value={form.busName} onChangeText={set('busName')} />
          <Field label="Service number" value={form.serviceNumber} onChangeText={set('serviceNumber')} />
          <Field label="Registration number" value={form.registrationNumber} autoCapitalize="characters" onChangeText={set('registrationNumber')} />
          <Field label="Coach type" value={form.coachType} onChangeText={set('coachType')} placeholder="AC Sleeper" />
          <Field label="Base seat price (₹)" value={form.seatPrice} keyboardType="number-pad" onChangeText={(v) => set('seatPrice')(v.replace(/\D/g, ''))} />
        </Card>
        <Card>
          <Field label="From city" value={form.originCity} onChangeText={set('originCity')} />
          <Field label="To city" value={form.destinationCity} onChangeText={set('destinationCity')} />
          <Select
            label="Assigned bus driver"
            value={form.ownerDriverId}
            options={[{ label: 'Not assigned', value: '' }, ...drivers.map((d: any) => ({ label: `${d.name || 'Driver'} • ${d.phone || ''}`, value: String(d.id || d._id) }))]}
            onChange={set('ownerDriverId')}
          />
        </Card>
        <T v="tiny">Seat layout, stops, schedules and cancellation rules are edited in the owner panel on the website.</T>
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

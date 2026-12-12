import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button, Card, Chip, Field, Loading, SectionTitle, T } from '@/components/ui';
import BusPicker from '@/components/BusPicker';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useBusDesk } from '@/lib/busDesk';

function Deck({ title, rows, picked, onToggle }: { title: string; rows: any[]; picked: string[]; onToggle: (s: any) => void }) {
  if (!rows?.length) return null;
  return (
    <Card>
      <SectionTitle title={title} />
      <View style={{ gap: 8, marginTop: space.sm }}>
        {rows.map((row: any[], r: number) => (
          <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
            {row.map((seat: any, c: number) => {
              if (!seat || seat.kind !== 'seat') return <View key={c} style={{ flex: 1, height: 40 }} />;
              const booked = seat.status === 'booked';
              const on = picked.includes(seat.id);
              return (
                <Pressable
                  key={seat.id}
                  disabled={booked}
                  onPress={() => onToggle(seat)}
                  style={{ flex: 1, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: booked ? '#E2E8F0' : on ? colors.primary : colors.card }}
                >
                  <T v="tiny" bold color={booked ? colors.textFaint : on ? colors.white : colors.text}>
                    {seat.label || seat.id}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Website BusDriverHome "desk": pick seats and reserve for a walk-in passenger (POST /drivers/bus/reservations). */
export default function BusDesk() {
  const { bus, scheduleId, date, layout, deskLoading, error, refresh, loading } = useBusDesk();
  const [picked, setPicked] = useState<{ id: string; label: string }[]>([]);
  const [p, setP] = useState({ name: '', age: '', gender: 'Male', phone: '', email: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const toggle = (s: any) => setPicked((cur) => (cur.some((x) => x.id === s.id) ? cur.filter((x) => x.id !== s.id) : [...cur, { id: s.id, label: s.label || s.id }]));

  const reserve = async () => {
    if (!picked.length) return Alert.alert('Seats', 'Pick at least one seat');
    if (!p.name.trim()) return Alert.alert('Passenger', 'Enter the passenger name');
    if (p.phone && !/^\d{10}$/.test(p.phone)) return Alert.alert('Passenger', 'Enter a valid 10-digit phone number');
    setSaving(true);
    try {
      await req.post('/drivers/bus/reservations', {
        scheduleId,
        travelDate: date,
        seatIds: picked.map((s) => s.id),
        passenger: { name: p.name.trim(), age: Number(p.age || 0), gender: p.gender, phone: p.phone, email: p.email.trim() },
        notes: p.notes,
      });
      setPicked([]);
      setP({ name: '', age: '', gender: 'Male', phone: '', email: '', notes: '' });
      await refresh();
      router.push('/bus/bookings');
    } catch (e) {
      Alert.alert('Could not reserve', errorMessage(e, 'Unable to reserve seats'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading />;
  if (!bus || !scheduleId)
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <T center>{bus ? 'Add a schedule first to open the seat desk.' : 'No coach assigned yet.'}</T>
      </SafeAreaView>
    );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={deskLoading} onRefresh={refresh} tintColor={colors.primary} />}>
        <T v="h1">Seat desk</T>
        <BusPicker />
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <T v="small">{layout?.availableSeats ?? 0} available</T>
          <T v="small">{rupees(bus.seatPrice)} per seat</T>
        </View>
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
        {deskLoading && !layout ? <Loading full={false} /> : null}
        <Deck title="Lower deck" rows={layout?.blueprint?.lowerDeck || []} picked={picked.map((x) => x.id)} onToggle={toggle} />
        <Deck title="Upper deck" rows={layout?.blueprint?.upperDeck || []} picked={picked.map((x) => x.id)} onToggle={toggle} />
        {picked.length ? (
          <Card>
            <SectionTitle title={`Passenger • ${picked.map((s) => s.label).join(', ')}`} />
            <Field label="Name" value={p.name} onChangeText={(v) => setP((x) => ({ ...x, name: v }))} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Field label="Age" style={{ flex: 1 }} value={p.age} keyboardType="number-pad" onChangeText={(v) => setP((x) => ({ ...x, age: v.replace(/\D/g, '').slice(0, 3) }))} />
              <Field label="Phone" style={{ flex: 2 }} value={p.phone} keyboardType="phone-pad" onChangeText={(v) => setP((x) => ({ ...x, phone: v.replace(/\D/g, '').slice(0, 10) }))} />
            </View>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: space.md }}>
              {['Male', 'Female', 'Other'].map((g) => (
                <Chip key={g} label={g} active={p.gender === g} onPress={() => setP((x) => ({ ...x, gender: g }))} />
              ))}
            </View>
            <Field label="Email (optional)" value={p.email} autoCapitalize="none" keyboardType="email-address" onChangeText={(v) => setP((x) => ({ ...x, email: v }))} />
            <Field label="Notes" value={p.notes} onChangeText={(v) => setP((x) => ({ ...x, notes: v }))} />
            <Button title={`Reserve ${picked.length} seat${picked.length > 1 ? 's' : ''} • ${rupees(Number(bus.seatPrice || 0) * picked.length)}`} loading={saving} onPress={reserve} />
          </Card>
        ) : (
          <T v="small" center>
            Tap free seats to reserve them for a passenger.
          </T>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

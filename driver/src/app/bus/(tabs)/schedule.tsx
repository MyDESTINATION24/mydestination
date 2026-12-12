import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Trash2 } from 'lucide-react-native';
import { Button, Card, Chip, Field, Loading, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { DAYS, useBusDesk } from '@/lib/busDesk';

type Draft = { id: string; label: string; departureTime: string; arrivalTime: string; activeDays: string[]; status: string };
const newId = () => `schedule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toDraft = (s: any): Draft => ({
  id: String(s.id || newId()),
  label: s.label || '',
  departureTime: s.departureTime || '',
  arrivalTime: s.arrivalTime || '',
  activeDays: Array.isArray(s.activeDays) ? s.activeDays : [...DAYS],
  status: ['active', 'paused', 'draft'].includes(s.status) ? s.status : 'active',
});

/** Website BusDriverHome "schedule": edit run timings and days (PATCH /drivers/bus/schedules). */
export default function BusSchedule() {
  const { bus, schedules, loading, reloadProfile } = useBusDesk();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDrafts(schedules.length ? schedules.map(toDraft) : [toDraft({})]);
  }, [schedules]);

  const upd = (id: string, patch: Partial<Draft>) => setDrafts((d) => d.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const save = async () => {
    const cleaned = drafts.map((s) => ({ ...s, label: s.label.trim(), departureTime: s.departureTime.trim(), arrivalTime: s.arrivalTime.trim(), activeDays: DAYS.filter((d) => s.activeDays.includes(d)) }));
    if (cleaned.some((s) => !s.label || !s.departureTime || !s.arrivalTime)) return Alert.alert('Schedules', 'Each schedule needs a label, departure time, and arrival time');
    if (cleaned.some((s) => !TIME.test(s.departureTime) || !TIME.test(s.arrivalTime))) return Alert.alert('Schedules', 'Use 24-hour times like 21:30');
    setSaving(true);
    try {
      await req.patch('/drivers/bus/schedules', { schedules: cleaned });
      await reloadProfile();
      Alert.alert('Saved', 'Schedules updated for driver and admin');
    } catch (e) {
      Alert.alert('Could not save', errorMessage(e, 'Unable to save schedules'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading />;
  if (!bus)
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <T center>A coach must be assigned before you can set schedules.</T>
      </SafeAreaView>
    );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 110 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="h1" style={{ flex: 1 }}>
            Schedules
          </T>
          <Pressable onPress={() => setDrafts((d) => [...d, toDraft({})])} hitSlop={8} accessibilityLabel="Add schedule">
            <Plus size={24} color={colors.primary} />
          </Pressable>
        </View>
        {drafts.map((s) => (
          <Card key={s.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm }}>
              <View style={{ flexDirection: 'row', gap: 6, flex: 1 }}>
                {['active', 'paused', 'draft'].map((st) => (
                  <Chip key={st} label={st[0].toUpperCase() + st.slice(1)} active={s.status === st} onPress={() => upd(s.id, { status: st })} />
                ))}
              </View>
              {drafts.length > 1 ? (
                <Pressable onPress={() => setDrafts((d) => d.filter((x) => x.id !== s.id))} hitSlop={8}>
                  <Trash2 size={18} color={colors.textFaint} />
                </Pressable>
              ) : null}
            </View>
            <Field label="Label" value={s.label} onChangeText={(v) => upd(s.id, { label: v })} placeholder="Night run" />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Field label="Departure" style={{ flex: 1 }} value={s.departureTime} placeholder="21:30" keyboardType="numbers-and-punctuation" onChangeText={(v) => upd(s.id, { departureTime: v })} />
              <Field label="Arrival" style={{ flex: 1 }} value={s.arrivalTime} placeholder="06:15" keyboardType="numbers-and-punctuation" onChangeText={(v) => upd(s.id, { arrivalTime: v })} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {DAYS.map((d) => (
                <Chip key={d} label={d} active={s.activeDays.includes(d)} onPress={() => upd(s.id, { activeDays: s.activeDays.includes(d) ? s.activeDays.filter((x) => x !== d) : [...s.activeDays, d] })} />
              ))}
            </View>
          </Card>
        ))}
        <Button title="Save schedules" loading={saving} onPress={save} />
      </ScrollView>
    </SafeAreaView>
  );
}

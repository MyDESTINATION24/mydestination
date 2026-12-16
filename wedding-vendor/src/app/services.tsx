import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Edit3, Plus, Sparkles, Trash2 } from 'lucide-react-native';
import { Button, Card, Empty, Field, Header, Row, Screen, T } from '@/components/ui';
import { confirmRemove, useProfileSave } from '@/components/Gallery';
import ProfileGate from '@/components/ProfileGate';
import { colors, space } from '@/theme';
import { Profile } from '@/lib/profile';

/** Website VendorServices: add, edit and delete services. */
export default function Services() {
  return (
    <>
      <Header title="Services" subtitle="What you offer to couples" />
      <ProfileGate>{(p) => <List profile={p} />}</ProfileGate>
    </>
  );
}

function List({ profile }: { profile: Profile }) {
  const { saving, run } = useProfileSave();
  /** null = closed, -1 = new, otherwise the index being edited. */
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const start = (i: number) => {
    const s = profile.services[i];
    setForm({ name: s?.name || '', description: s?.description || '' });
    setEditing(i);
  };
  const submit = async () => {
    const next = { name: form.name.trim(), description: form.description.trim() };
    const ok = await run(
      (p) => ({ services: editing === -1 ? [...p.services, next] : p.services.map((s, i) => (i === editing ? { ...s, ...next } : s)) }),
      editing === -1 ? 'Service added' : 'Service updated',
    );
    if (ok) setEditing(null);
  };

  const editor = (
    <Card style={{ marginBottom: space.md }}>
      <Field label="Service name *" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="e.g. Candid Photography" />
      <Field label="Description" value={form.description} onChangeText={(description) => setForm((f) => ({ ...f, description }))} multiline placeholder="What does this service include?" />
      <Row gap={space.md}>
        <Button title="Cancel" small variant="secondary" onPress={() => setEditing(null)} disabled={saving} style={{ flex: 1 }} />
        <Button title={editing === -1 ? 'Add Service' : 'Save'} small onPress={submit} loading={saving} disabled={!form.name.trim()} style={{ flex: 1 }} />
      </Row>
    </Card>
  );

  return (
    <Screen>
      {editing === -1 ? editor : <Button title="Add New Service" variant="outline" icon={<Plus size={16} color={colors.primary} />} onPress={() => start(-1)} disabled={saving} style={{ borderStyle: 'dashed', marginBottom: space.lg }} />}
      {profile.services.map((s, i) =>
        editing === i ? (
          <View key={s._id || i}>{editor}</View>
        ) : (
          <Card key={s._id || i} style={{ marginBottom: space.md, flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <T bold>{s.name}</T>
              {s.description ? <T v="small" style={{ marginTop: 2 }}>{s.description}</T> : null}
            </View>
            <Pressable hitSlop={8} disabled={saving} onPress={() => start(i)} accessibilityRole="button" accessibilityLabel={`Edit ${s.name}`}><Edit3 size={18} color={colors.primary} /></Pressable>
            <Pressable hitSlop={8} disabled={saving} onPress={() => confirmRemove('service', () => run((p) => ({ services: p.services.filter((_, x) => x !== i) }), 'Service removed'))} accessibilityRole="button" accessibilityLabel={`Remove ${s.name}`}><Trash2 size={18} color={colors.danger} /></Pressable>
          </Card>
        ),
      )}
      {!profile.services.length && editing === null ? <Empty title="No services yet" message="Add the services you offer so couples know what to book." icon={<Sparkles size={28} color={colors.primary} />} /> : null}
    </Screen>
  );
}

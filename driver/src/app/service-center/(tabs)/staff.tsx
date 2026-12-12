import React, { useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pencil, Phone, Send, Trash2, Users } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Field, Loading, SectionTitle, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { loadStaff } from '@/lib/serviceCenter';

/** Website ServiceCenterDashboard "staff": team list, invite (preferred), add, edit, remove. */
export default function ServiceCenterStaff() {
  const { data, loading, error, reload, refresh, refreshing } = useApi(
    () => Promise.all([loadStaff(), req.get('/drivers/service-center/staff-invites').then((b) => listOf(b)).catch(() => [])]).then(([staff, invites]) => ({ staff, invites })),
    [],
  );
  const [form, setForm] = useState({ id: '', name: '', phone: '' });
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const valid = () => {
    if (!form.name.trim()) return setMsg('Staff name is required'), false;
    if (form.phone.replace(/\D/g, '').length !== 10) return setMsg('Enter a valid 10-digit mobile number'), false;
    return true;
  };
  const body = () => ({ name: form.name.trim(), phone: form.phone.replace(/\D/g, '').slice(-10) });

  const invite = async () => {
    if (!valid()) return;
    setBusy('invite');
    setMsg('');
    try {
      await req.post('/drivers/service-center/staff-invites', body());
      Alert.alert('Invite sent', `${body().phone} can now sign in as Staff with this number.`);
      setForm({ id: '', name: '', phone: '' });
      reload();
    } catch (e) {
      setMsg(errorMessage(e, 'Unable to send invite'));
    } finally {
      setBusy('');
    }
  };
  const save = async () => {
    if (!valid()) return;
    setBusy('save');
    setMsg('');
    try {
      if (form.id) await req.patch(`/drivers/service-center/staff/${form.id}`, body());
      else await req.post('/drivers/service-center/staff', body());
      setForm({ id: '', name: '', phone: '' });
      reload();
    } catch (e) {
      setMsg(errorMessage(e, `Unable to ${form.id ? 'update' : 'add'} staff`));
    } finally {
      setBusy('');
    }
  };
  const remove = (m: any) =>
    Alert.alert('Remove staff?', m.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete(`/drivers/service-center/staff/${m.id || m._id}`);
            reload();
          } catch (e) {
            Alert.alert('Could not remove', errorMessage(e));
          }
        },
      },
    ]);
  const revoke = async (inv: any) => {
    try {
      await req.delete(`/drivers/service-center/staff-invites/${inv.id || inv._id}`);
      reload();
    } catch (e) {
      Alert.alert('Could not revoke', errorMessage(e));
    }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;
  const pending = (data?.invites || []).filter((i: any) => !i.status || i.status === 'pending');

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
        <T v="h1">Team</T>
        <Card>
          <SectionTitle title={form.id ? 'Edit staff member' : 'Add staff member'} />
          <Field label="Name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
          <Field label="Mobile number" value={form.phone} keyboardType="phone-pad" onChangeText={(v) => setForm((f) => ({ ...f, phone: v.replace(/\D/g, '').slice(0, 10) }))} />
          {form.id ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => setForm({ id: '', name: '', phone: '' })} />
              <Button title="Save" style={{ flex: 1 }} loading={busy === 'save'} onPress={save} />
            </View>
          ) : (
            <View style={{ gap: space.sm }}>
              <Button title="Send invite" icon={<Send size={16} color={colors.white} />} loading={busy === 'invite'} onPress={invite} />
              <Button title="Add directly" variant="ghost" loading={busy === 'save'} onPress={save} />
            </View>
          )}
          {msg ? (
            <T v="small" color={colors.danger} style={{ marginTop: space.sm }}>
              {msg}
            </T>
          ) : null}
        </Card>

        {pending.length ? (
          <Card>
            <SectionTitle title="Pending invites" />
            {pending.map((inv: any) => (
              <View key={String(inv.id || inv._id)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: space.sm }}>
                <View style={{ flex: 1 }}>
                  <T bold>{inv.name}</T>
                  <T v="small">{inv.phone}</T>
                </View>
                <Button small variant="ghost" title="Revoke" onPress={() => revoke(inv)} />
              </View>
            ))}
          </Card>
        ) : null}

        <SectionTitle title={`Staff members (${(data?.staff || []).length})`} />
        {(data?.staff || []).length === 0 ? (
          <Empty title="No staff yet" message="Invite your team so they can manage bookings." icon={<Users size={28} color={colors.textFaint} />} />
        ) : (
          (data?.staff || []).map((m: any) => (
            <Card key={String(m.id || m._id)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <T bold>{m.name}</T>
                <T v="small">{m.phone}</T>
                {m.status ? (
                  <View style={{ flexDirection: 'row', marginTop: 4 }}>
                    <Badge label={m.status} tone={m.status === 'active' ? 'success' : 'neutral'} />
                  </View>
                ) : null}
              </View>
              <Pressable onPress={() => Linking.openURL(`tel:${m.phone}`)} hitSlop={8}>
                <Phone size={18} color={colors.success} />
              </Pressable>
              <Pressable onPress={() => setForm({ id: String(m.id || m._id), name: m.name || '', phone: String(m.phone || '') })} hitSlop={8}>
                <Pencil size={18} color={colors.textMuted} />
              </Pressable>
              <Pressable onPress={() => remove(m)} hitSlop={8}>
                <Trash2 size={18} color={colors.textFaint} />
              </Pressable>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

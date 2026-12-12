import React, { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { Phone, Plus, ShieldAlert, Trash2, UserRound } from 'lucide-react-native';
import { Button, Card, Empty, Field, Header, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { currentCoords } from '@/lib/location';

const MAX = 5;
const NAME = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const digits = (v: string) => String(v || '').replace(/\D/g, '').slice(-10);

/** Website SecuritySOS: SOS alert (POST /drivers/sos) + call 112, and emergency contacts. */
export default function Security() {
  const { data, setData, loading, reload } = useApi(() => req.get('/drivers/emergency-contacts').then((b) => listOf(b, 'contacts', 'emergencyContacts')), []);
  const contacts: any[] = data || [];
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sosSent, setSosSent] = useState(false);

  const sos = () =>
    Alert.alert('Send SOS?', 'We will alert the safety team with your location and call 112.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send SOS',
        style: 'destructive',
        onPress: async () => {
          setSosSent(true);
          try {
            const coords = await currentCoords({ fast: true }).catch(() => null);
            await req.post('/drivers/sos', { serviceType: 'general', location: coords ? { coordinates: coords } : null });
          } catch (e) {
            setError(errorMessage(e, 'Unable to alert safety center'));
          }
          setTimeout(() => Linking.openURL('tel:112'), 250);
        },
      },
    ]);

  const add = async () => {
    const n = name.trim().replace(/\s+/g, ' ');
    const p = digits(phone);
    if (!NAME.test(n)) return setError('Enter a valid name (letters only)');
    if (p.length !== 10) return setError('Enter a valid 10-digit phone number');
    if (contacts.some((c) => digits(c.phone) === p)) return setError('This contact is already added');
    if (contacts.length >= MAX) return setError(`You can add up to ${MAX} emergency contacts`);
    setSaving(true);
    setError('');
    try {
      await req.post('/drivers/emergency-contacts', { name: n, phone: p });
      setName('');
      setPhone('');
      reload();
    } catch (e) {
      setError(errorMessage(e, 'Unable to add contact'));
    } finally {
      setSaving(false);
    }
  };

  const remove = (c: any) =>
    Alert.alert('Remove contact?', c.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const id = String(c._id || c.id);
          setData(contacts.filter((x) => String(x._id || x.id) !== id));
          req.delete(`/drivers/emergency-contacts/${id}`).catch(() => reload());
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Header title="Security & SOS" />
      <Screen contentStyle={{ padding: space.lg, gap: space.lg }}>
        <Pressable onPress={sos} style={{ backgroundColor: colors.danger, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: space.sm }}>
          <ShieldAlert size={40} color={colors.white} />
          <T v="h2" color={colors.white}>
            SOS emergency
          </T>
          <T v="small" center color="#FECACA">
            {sosSent ? 'Safety team alerted. Calling 112…' : 'Tap to alert our safety team and call 112'}
          </T>
        </Pressable>

        <SectionTitle title={`Emergency contacts (${contacts.length}/${MAX})`} />
        {loading && !data ? (
          <Loading full={false} />
        ) : contacts.length === 0 ? (
          <Empty title="No emergency contacts added yet" icon={<UserRound size={28} color={colors.textFaint} />} />
        ) : (
          contacts.map((c) => (
            <Card key={String(c._id || c.id || c.phone)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <T bold>{c.name}</T>
                <T v="small">+91 {digits(c.phone)}</T>
              </View>
              <Pressable onPress={() => Linking.openURL(`tel:+91${digits(c.phone)}`)} hitSlop={8}>
                <Phone size={18} color={colors.success} />
              </Pressable>
              <Pressable onPress={() => remove(c)} hitSlop={8}>
                <Trash2 size={18} color={colors.textFaint} />
              </Pressable>
            </Card>
          ))
        )}

        {contacts.length < MAX ? (
          <Card>
            <Field label="Name" value={name} onChangeText={setName} placeholder="Contact name" />
            <Field label="Phone" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" placeholder="10-digit number" />
            <Button title="Add contact" loading={saving} icon={<Plus size={18} color={colors.white} />} onPress={add} />
          </Card>
        ) : null}
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </Screen>
    </View>
  );
}

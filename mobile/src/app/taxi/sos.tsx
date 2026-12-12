import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { Phone, Plus, ShieldAlert, Trash2, UserPlus } from 'lucide-react-native';
import { Button, Card, Field, Header, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { storage } from '@/lib/storage';
import { taxi } from '@/lib/taxi/api';
import { getCurrentRide } from '@/lib/taxi/store';
import { colors, radius, space } from '@/theme';

const KEY = 'md_sos_contacts';
const MAX = 5;
const SERVICES = [
  { id: 'police', label: 'Police', phone: '100', color: '#2563EB' },
  { id: 'ambulance', label: 'Ambulance', phone: '108', color: '#059669' },
  { id: 'fire', label: 'Fire brigade', phone: '101', color: '#EA580C' },
];
type Contact = { id: string; name: string; phone: string };

export default function SOS() {
  const toast = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    storage.getJSON<Contact[]>(KEY).then((c) => setContacts(c || []));
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const persist = (next: Contact[]) => {
    setContacts(next);
    storage.setJSON(KEY, next);
  };

  const add = () => {
    if (!name.trim()) return toast('Enter a name', 'error');
    if (!/^[6-9]\d{9}$/.test(phone)) return toast('Enter a valid 10-digit mobile number', 'error');
    if (contacts.some((c) => c.phone === phone)) return toast('This number is already added', 'error');
    persist([...contacts, { id: String(Date.now()), name: name.trim(), phone }]);
    setName('');
    setPhone('');
    setAdding(false);
  };

  const fire = async () => {
    setSending(true);
    try {
      const ride = (await getCurrentRide()) || ({} as any);
      let coords: number[] | null = ride.pickupCoords || ride.dropCoords || null;
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          coords = [pos.coords.longitude, pos.coords.latitude];
        }
      } catch {
        // use the trip location
      }
      await taxi.sos({
        rideId: String(ride.rideId || ''),
        deliveryId: String(ride.deliveryId || ''),
        serviceType: String(ride.serviceType || 'general').toLowerCase(),
        tripCode: String(ride.rideId || ''),
        pickupAddress: String(ride.pickup || ''),
        dropAddress: String(ride.drop || ''),
        vehicleLabel: String(ride.vehicle?.name || ride.driver?.vehicle || ''),
        locationLabel: String(ride.pickup || ride.drop || ''),
        location: coords ? { coordinates: coords } : null,
      });
      toast('SOS sent to the safety center', 'success');
      if (contacts.length) {
        const where = coords ? `https://maps.google.com/?q=${coords[1]},${coords[0]}` : '';
        const body = encodeURIComponent(`EMERGENCY: I need help. ${ride.rideId ? `I'm on a MY DESTINATION ride (${ride.pickup} to ${ride.drop}). ` : ''}${where}`);
        Linking.openURL(`sms:${contacts.map((c) => c.phone).join(',')}?body=${body}`).catch(() => {});
      }
    } catch (e) {
      toast(errorMessage(e, 'Unable to send SOS right now'), 'error');
    } finally {
      setSending(false);
    }
  };

  const trigger = () => {
    if (countdown !== null || sending) return;
    setCountdown(3);
    timer.current = setInterval(() => {
      setCountdown((c) => {
        if (c === null) return null;
        if (c <= 1) {
          if (timer.current) clearInterval(timer.current);
          fire();
          return null;
        }
        return c - 1;
      });
    }, 1000);
  };

  const abort = () => {
    if (timer.current) clearInterval(timer.current);
    setCountdown(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Safety & SOS" />
      <Screen>
        <Pressable onPress={countdown !== null ? abort : trigger} style={[styles.sos, countdown !== null && { backgroundColor: '#991B1B' }]}>
          <ShieldAlert size={44} color={colors.white} />
          <T v="h2" color={colors.white}>
            {sending ? 'Sending…' : countdown !== null ? `Sending in ${countdown} · tap to cancel` : 'Send SOS'}
          </T>
          <T v="small" color="#FECACA" center>
            Alerts our safety team with your live location{contacts.length ? ' and texts your emergency contacts' : ''}
          </T>
        </Pressable>

        <SectionTitle title="Emergency services" />
        <Row>
          {SERVICES.map((s) => (
            <Pressable key={s.id} onPress={() => Linking.openURL(`tel:${s.phone}`)} style={[styles.service, { borderColor: `${s.color}40` }]}>
              <Phone size={20} color={s.color} />
              <T bold color={s.color}>
                {s.label}
              </T>
              <T v="tiny">{s.phone}</T>
            </Pressable>
          ))}
        </Row>

        <SectionTitle title={`Emergency contacts (${contacts.length}/${MAX})`} action={contacts.length < MAX && !adding ? 'Add' : undefined} onAction={() => setAdding(true)} />
        {contacts.length === 0 && !adding ? (
          <Card style={{ alignItems: 'center', gap: 6 }}>
            <UserPlus size={26} color={colors.primary} />
            <T bold>Add emergency contacts to stay safe</T>
            <Button title="Add contact" small icon={<Plus size={15} color={colors.white} />} onPress={() => setAdding(true)} />
          </Card>
        ) : null}
        {contacts.map((c) => (
          <Card key={c.id} style={{ marginBottom: space.sm }}>
            <Row>
              <View style={{ flex: 1 }}>
                <T bold>{c.name}</T>
                <T v="small">+91 {c.phone}</T>
              </View>
              <Pressable onPress={() => Linking.openURL(`tel:+91${c.phone}`)} hitSlop={10} style={{ marginRight: 16 }}>
                <Phone size={19} color={colors.primary} />
              </Pressable>
              <Pressable
                hitSlop={10}
                onPress={() =>
                  Alert.alert('Remove contact?', c.name, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => persist(contacts.filter((x) => x.id !== c.id)) },
                  ])
                }
              >
                <Trash2 size={18} color={colors.danger} />
              </Pressable>
            </Row>
          </Card>
        ))}
        {adding ? (
          <Card>
            <Field label="Name" value={name} onChangeText={setName} />
            <Field label="Mobile number" keyboardType="number-pad" value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))} left={<T bold>+91</T>} />
            <Row>
              <Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => setAdding(false)} />
              <Button title="Save" style={{ flex: 1 }} onPress={add} />
            </Row>
          </Card>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  sos: { backgroundColor: colors.danger, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: 8 },
  service: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, borderRadius: radius.md, borderWidth: 1.5, backgroundColor: colors.card },
});

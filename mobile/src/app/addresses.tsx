import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Briefcase, Home as HomeIcon, MapPin, Plus, Trash2 } from 'lucide-react-native';
import { Button, Card, Chip, Empty, Field, Header, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { storage } from '@/lib/storage';
import { colors, space } from '@/theme';

type Saved = { id: string; title: string; address: string; landmark?: string };
const KEY = 'md_saved_addresses';
const TYPES = ['Home', 'Work', 'Other'];

/** Saved addresses live on the device, as they do on the website. */
export default function Addresses() {
  const toast = useToast();
  const [list, setList] = useState<Saved[]>([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: 'Home', address: '', landmark: '' });

  useEffect(() => {
    storage.getJSON<Saved[]>(KEY).then((v) => setList(v || []));
  }, []);

  const persist = (next: Saved[]) => {
    setList(next);
    storage.setJSON(KEY, next);
  };

  const add = () => {
    if (!form.address.trim()) return toast('Please enter the address', 'error');
    persist([...list, { id: String(Date.now()), ...form, address: form.address.trim(), landmark: form.landmark.trim() }]);
    setForm({ title: 'Home', address: '', landmark: '' });
    setAdding(false);
    toast('Address saved', 'success');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Saved addresses" />
      <Screen>
        {list.length === 0 && !adding ? <Empty title="No saved addresses" message="Save places you visit often for faster bookings." icon={<MapPin size={28} color={colors.primary} />} /> : null}
        {list.map((a) => {
          const Icon = a.title === 'Home' ? HomeIcon : a.title === 'Work' ? Briefcase : MapPin;
          return (
            <Card key={a.id} style={{ marginBottom: space.md }}>
              <Row gap={12} style={{ alignItems: 'flex-start' }}>
                <Icon size={20} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <T bold>{a.title}</T>
                  <T v="small">{a.address}</T>
                  {a.landmark ? <T v="tiny">Near {a.landmark}</T> : null}
                </View>
                <Pressable
                  hitSlop={10}
                  onPress={() =>
                    Alert.alert('Remove address?', a.address, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: () => persist(list.filter((x) => x.id !== a.id)) },
                    ])
                  }
                >
                  <Trash2 size={18} color={colors.danger} />
                </Pressable>
              </Row>
            </Card>
          );
        })}
        {adding ? (
          <Card>
            <Row style={{ marginBottom: space.md }}>
              {TYPES.map((t) => (
                <Chip key={t} label={t} active={form.title === t} onPress={() => setForm((f) => ({ ...f, title: t }))} />
              ))}
            </Row>
            <Field label="Address" value={form.address} onChangeText={(v) => setForm((f) => ({ ...f, address: v }))} multiline placeholder="House no., street, area, city" />
            <Field label="Landmark (optional)" value={form.landmark} onChangeText={(v) => setForm((f) => ({ ...f, landmark: v }))} />
            <Row>
              <Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => setAdding(false)} />
              <Button title="Save" style={{ flex: 1 }} onPress={add} />
            </Row>
          </Card>
        ) : (
          <Button title="Add new address" icon={<Plus size={18} color={colors.white} />} onPress={() => setAdding(true)} style={{ marginTop: space.md }} />
        )}
      </Screen>
    </View>
  );
}

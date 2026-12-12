import React, { useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClipboardList, Phone } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, Field, T, statusTone } from '@/components/ui';
import BusPicker from '@/components/BusPicker';
import { colors, rupees, space } from '@/theme';
import { useBusDesk } from '@/lib/busDesk';

const FILTERS = [
  ['all', 'All'],
  ['confirmed', 'Confirmed'],
  ['bus_driver', 'Manual'],
  ['cancelled', 'Cancelled'],
];

/** Website BusDriverHome "bookings": passengers for the selected run and date. */
export default function BusBookings() {
  const { bookings, deskLoading, refresh } = useBusDesk();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const list = bookings.filter((b: any) => {
    if (filter !== 'all' && b.status !== filter && b.bookingSource !== filter) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return [b.bookingCode, b.passenger?.name, b.passenger?.phone, b.passenger?.email, (b.seatLabels || []).join(' '), b.notes].some((x) => String(x || '').toLowerCase().includes(s));
  });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, gap: space.sm }}>
        <T v="h1">Bookings</T>
        <BusPicker />
        <Field placeholder="Search passenger, seat or code" value={q} onChangeText={setQ} style={{ marginBottom: 0 }} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {FILTERS.map(([v, l]) => (
            <Chip key={v} label={l} active={filter === v} onPress={() => setFilter(v)} />
          ))}
        </View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(b: any) => String(b.id || b._id || b.bookingCode)}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.sm }}
        refreshControl={<RefreshControl refreshing={deskLoading} onRefresh={refresh} tintColor={colors.primary} />}
        ListEmptyComponent={<Empty title="No bookings for this run" icon={<ClipboardList size={28} color={colors.textFaint} />} />}
        renderItem={({ item: b }: any) => (
          <Card style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <T v="tiny" bold style={{ flex: 1 }}>
                {b.bookingCode}
              </T>
              <Badge label={b.bookingSource === 'bus_driver' ? 'Manual reserve' : b.status} tone={b.bookingSource === 'bus_driver' ? 'brand' : statusTone(b.status)} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T bold>{b.passenger?.name || 'Passenger'}</T>
                <T v="small">
                  Seats {(b.seatLabels || []).join(', ') || '-'} • {rupees(b.amount)}
                </T>
              </View>
              {b.passenger?.phone ? (
                <Pressable onPress={() => Linking.openURL(`tel:${b.passenger.phone}`)} hitSlop={8}>
                  <Phone size={18} color={colors.success} />
                </Pressable>
              ) : null}
            </View>
            {b.notes ? <T v="tiny">{b.notes}</T> : null}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

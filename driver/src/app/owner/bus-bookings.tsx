import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { ClipboardList } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Field, Header, Loading, T, statusTone } from '@/components/ui';
import Select from '@/components/Select';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const STATUSES = ['all', 'confirmed', 'pending', 'cancelled', 'failed', 'expired'];

/** Website OwnerBusBookingsPage: GET /drivers/fleet/bus-bookings, cancel seats or the whole booking. */
export default function OwnerBusBookings() {
  const days = useMemo(() => Array.from({ length: 21 }, (_, i) => new Date(Date.now() + (i - 3) * 86400000)), []);
  const [busId, setBusId] = useState('');
  const [date, setDate] = useState(ymd(new Date()));
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');

  const { data, loading, error, reload, refresh, refreshing } = useApi(
    () =>
      req.get('/drivers/fleet/bus-bookings', { params: { busServiceId: busId, travelDate: date, status, search } }).then((b: any) => {
        const d = b?.data || {};
        if (!busId && d.buses?.[0]?.id) setBusId(String(d.buses[0].id));
        return d;
      }),
    [busId, date, status, search],
  );
  const buses: any[] = data?.buses || [];
  const bookings: any[] = data?.bookings || [];
  const summary = data?.summary || {};

  const cancel = (bookingId: string, seatIds: string[] = [], label = 'this booking') =>
    Alert.alert('Cancel seats?', `Cancel ${label}? Refunds follow the bus cancellation rules.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel',
        style: 'destructive',
        onPress: async () => {
          setBusy(bookingId);
          try {
            await req.post(`/drivers/fleet/bus-bookings/${bookingId}/cancel`, {
              seatIds,
              ownerNote: seatIds.length ? 'Seat cancelled by owner panel' : 'Booking cancelled by owner panel',
            });
            reload();
          } catch (e) {
            Alert.alert('Could not cancel', errorMessage(e));
          } finally {
            setBusy('');
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Bus bookings" />
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm }}>
        {buses.length ? <Select value={busId} options={buses.map((b) => ({ value: String(b.id), label: b.busName || b.name || 'Bus' }))} onChange={setBusId} /> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {days.map((d) => {
            const v = ymd(d);
            const on = v === date;
            return (
              <Pressable key={v} onPress={() => setDate(v)} style={{ width: 52, paddingVertical: 8, alignItems: 'center', borderRadius: radius.md, backgroundColor: on ? colors.primary : colors.card, borderWidth: 1, borderColor: on ? colors.primary : colors.border }}>
                <T v="tiny" color={on ? colors.accent : colors.textMuted}>
                  {d.toLocaleDateString('en-IN', { weekday: 'short' })}
                </T>
                <T bold color={on ? colors.white : colors.text}>
                  {d.getDate()}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {STATUSES.map((s) => (
            <Chip key={s} label={s[0].toUpperCase() + s.slice(1)} active={status === s} onPress={() => setStatus(s)} />
          ))}
        </ScrollView>
        <Field placeholder="Search passenger, phone or code" value={search} onChangeText={setSearch} style={{ marginBottom: 0 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="small">{summary.totalBookings || 0} bookings</T>
          <T v="small">{summary.totalSeats || 0} seats</T>
          <T v="small" bold>
            {rupees(summary.totalAmount || 0)}
          </T>
        </View>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(b) => String(b.id)}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty title="No bookings for this day" icon={<ClipboardList size={28} color={colors.textFaint} />} />}
          renderItem={({ item: b }) => (
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <T bold style={{ flex: 1 }}>
                  {b.bookingCode || b.id}
                </T>
                <Badge label={b.status || 'pending'} tone={statusTone(b.status)} />
              </View>
              <T>
                {b.passenger?.name || b.user?.name || 'Unknown'} • {b.passenger?.phone || b.user?.phone || 'No phone'}
              </T>
              <T v="small">
                {b.routeSnapshot?.originCity || 'Origin'} → {b.routeSnapshot?.destinationCity || 'Destination'} • {b.travelDate}
              </T>
              <T v="small">
                {rupees(b.amount)} • Payment {b.payment?.status || 'pending'} • {b.seatSummary?.active || 0}/{b.seatSummary?.total || 0} seats active
              </T>
              {(b.activeSeats || []).length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {b.activeSeats.map((s: any) => (
                    <Pressable key={s.seatId} disabled={!!busy} onPress={() => cancel(String(b.id), [s.seatId], `seat ${s.seatLabel}`)} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.dangerSoft }}>
                      <T v="tiny" bold color={colors.danger}>
                        Cancel {s.seatLabel}
                      </T>
                    </Pressable>
                  ))}
                  <Pressable disabled={!!busy} onPress={() => cancel(String(b.id))} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.danger }}>
                    <T v="tiny" bold color={colors.white}>
                      {busy === String(b.id) ? 'Processing…' : 'Cancel full booking'}
                    </T>
                  </Pressable>
                </View>
              ) : null}
              {(b.cancelledSeats || []).map((s: any) => (
                <T key={`r-${s.seatId}`} v="tiny" color={colors.success}>
                  {s.seatLabel}: {rupees(s.refundAmount)} refunded
                </T>
              ))}
            </Card>
          )}
        />
      )}
    </View>
  );
}

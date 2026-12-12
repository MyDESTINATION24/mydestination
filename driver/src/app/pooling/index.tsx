import React, { useState } from 'react';
import { Alert, FlatList, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Car, Clock, LogOut, MapPin, Phone, Route } from 'lucide-react-native';
import { Badge, Button, Card, Chip, Empty, ErrorView, InfoRow, Loading, SectionTitle, T, statusTone } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Tab = 'bookings' | 'routes' | 'vehicle';

/** Website PoolingDriverHome: GET /drivers/pooling/dashboard, PATCH /drivers/pooling/bookings/:id {status}. */
export default function PoolingHome() {
  const { token, role, driver: me, approved, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('bookings');
  const [updating, setUpdating] = useState('');
  const { data, loading, error, reload, refresh, refreshing } = useApi(() => req.get('/drivers/pooling/dashboard').then((b: any) => unwrap(b) || {}), [], { enabled: !!token && role === 'pooling' });

  if (!token) return <Redirect href="/welcome" />;
  if (role !== 'pooling') return <Redirect href="/" />;
  if (me && !approved) return <Redirect href="/register/status" />;
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const d: any = data || {};
  const driver = d.driver || me || {};
  const vehicle = d.vehicle;
  const routes: any[] = d.routes || [];
  const bookings: any[] = d.bookings || [];

  const logout = () =>
    Alert.alert('Log out?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/welcome');
        },
      },
    ]);

  const setStatus = (b: any, status: string, label: string) =>
    Alert.alert(`Mark as ${label}?`, `${b.user?.name || 'Customer'} • ${b.bookingId}`, [
      { text: 'Back', style: 'cancel' },
      {
        text: label,
        style: status === 'completed' ? 'default' : 'destructive',
        onPress: async () => {
          setUpdating(b.id);
          try {
            await req.patch(`/drivers/pooling/bookings/${b.id}`, { status });
            await refresh();
          } catch (e) {
            Alert.alert('Could not update', errorMessage(e, 'Failed to update booking status'));
          } finally {
            setUpdating('');
          }
        },
      },
    ]);

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="tiny" bold color={colors.accent} style={{ flex: 1 }}>
            POOLING CAPTAIN
          </T>
          <Pressable onPress={logout} hitSlop={10} accessibilityLabel="Log out">
            <LogOut size={18} color="#94A3B8" />
          </Pressable>
        </View>
        <T v="h1" color={colors.white}>
          {driver.name || 'Driver'}
        </T>
        <T v="small" color="#94A3B8">
          {vehicle ? `${vehicle.name} • ${vehicle.vehicleNumber}` : 'No vehicle assigned'}
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[
          ['Earnings', rupees(d.totalEarnings || 0)],
          ['Completed', String(d.completedTripsCount || 0)],
          ['Bookings', String(d.totalBookingsCount || 0)],
        ].map(([l, v]) => (
          <Card key={l} style={{ flex: 1, alignItems: 'center' }}>
            <T v="h3">{v}</T>
            <T v="tiny">{l}</T>
          </Card>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Chip label="Reservations" active={tab === 'bookings'} onPress={() => setTab('bookings')} />
        <Chip label="Routes" active={tab === 'routes'} onPress={() => setTab('routes')} />
        <Chip label="Vehicle" active={tab === 'vehicle'} onPress={() => setTab('vehicle')} />
      </View>
    </View>
  );

  const rc = <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      {tab === 'bookings' ? (
        <FlatList
          data={bookings}
          keyExtractor={(b) => String(b.id)}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          refreshControl={rc}
          ListEmptyComponent={<Empty title="No reservations yet" message="Passenger bookings on your routes show here." />}
          renderItem={({ item: b }) => (
            <Card style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <T v="tiny" bold style={{ flex: 1 }}>
                  {b.bookingId}
                </T>
                <Badge label={b.paymentStatus || 'pending'} tone={b.paymentStatus === 'paid' ? 'success' : 'warning'} />
                <Badge label={String(b.bookingStatus || '').replace('_', ' ')} tone={b.bookingStatus === 'no_show' ? 'danger' : statusTone(b.bookingStatus)} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <T bold>{b.user?.name || 'Customer'}</T>
                  <T v="small">
                    {b.travelDate ? new Date(b.travelDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'} • Seats {b.seatsBooked} ({(b.selectedSeats || []).join(', ')})
                  </T>
                </View>
                <T v="h3">{rupees(b.fare)}</T>
              </View>
              <T v="small">
                <T v="small" color={colors.info}>
                  {b.pickupLabel}
                </T>{' '}
                →{' '}
                <T v="small" color={colors.success}>
                  {b.dropLabel}
                </T>
              </T>
              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 6, alignItems: 'center' }}>
                {b.user?.phone ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${b.user.phone}`)} style={{ padding: 8, borderRadius: 18, backgroundColor: colors.successSoft }}>
                    <Phone size={16} color={colors.success} />
                  </Pressable>
                ) : null}
                {b.bookingStatus === 'confirmed' ? (
                  <>
                    <Button small title="Complete" style={{ flex: 1 }} loading={updating === b.id} onPress={() => setStatus(b, 'completed', 'Complete')} />
                    <Button small title="No-show" variant="outline" style={{ flex: 1 }} disabled={!!updating} onPress={() => setStatus(b, 'no_show', 'No-show')} />
                    <Button small title="Cancel" variant="ghost" disabled={!!updating} onPress={() => setStatus(b, 'cancelled', 'Cancel')} />
                  </>
                ) : null}
              </View>
            </Card>
          )}
        />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} refreshControl={rc}>
          {header}
          {tab === 'routes' ? (
            routes.length === 0 ? (
              <Empty title="No assigned routes" icon={<Route size={28} color={colors.textFaint} />} />
            ) : (
              routes.map((r) => (
                <Card key={String(r.id)} style={{ gap: 6 }}>
                  <T v="h3">{r.routeName}</T>
                  <T v="small">
                    {r.originLabel} → {r.destinationLabel} • {r.routeCode || 'N/A'}
                  </T>
                  <SectionTitle title="Schedules" />
                  {(r.schedules || []).length === 0 ? <T v="small">No schedules.</T> : null}
                  {(r.schedules || []).map((s: any, i: number) => (
                    <View key={String(s.id || i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} color={colors.textMuted} />
                      <T v="small">
                        {s.label || `Schedule ${i + 1}`} • {s.departureTime} → {s.arrivalTime}
                      </T>
                    </View>
                  ))}
                  {(r.stops || []).length ? <SectionTitle title="Route stations" /> : null}
                  {(r.stops || []).map((s: any, i: number) => (
                    <View key={String(s.id || i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color={colors.info} />
                      <T v="small" style={{ flex: 1 }}>
                        {s.name}
                      </T>
                      {s.etaMinutes != null ? <T v="tiny">+{s.etaMinutes} min</T> : null}
                    </View>
                  ))}
                </Card>
              ))
            )
          ) : !vehicle ? (
            <Empty title="No vehicle assigned" icon={<Car size={28} color={colors.textFaint} />} />
          ) : (
            <Card>
              <T v="h3" style={{ marginBottom: space.sm }}>
                {vehicle.name}
              </T>
              <InfoRow label="Plate number" value={vehicle.vehicleNumber} />
              <InfoRow label="Model" value={vehicle.vehicleModel || '-'} />
              <InfoRow label="Color" value={vehicle.color || 'N/A'} />
              <InfoRow label="Capacity" value={String(vehicle.capacity ?? '-')} />
              <InfoRow label="Status" value={vehicle.status || '-'} />
            </Card>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

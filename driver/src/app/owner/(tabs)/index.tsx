import React from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bus, Car, ChevronRight, IndianRupee, ListChecks, Users } from 'lucide-react-native';
import { Badge, Card, ErrorView, Loading, SectionTitle, T, statusTone } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { req, unwrap } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useBusEnabled } from '@/lib/owner';
import { formatDateTime } from '@/lib/jobs';

function Stat({ label, value, sub, bg, Icon }: { label: string; value: string; sub?: string; bg: string; Icon: any }) {
  return (
    <View style={{ width: '48.5%', backgroundColor: bg, borderRadius: radius.lg, padding: space.lg, gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="tiny" bold color="rgba(255,255,255,0.75)">
          {label.toUpperCase()}
        </T>
        <Icon size={18} color="rgba(255,255,255,0.85)" />
      </View>
      <T style={{ fontSize: 24, fontFamily: 'Inter_900Black' }} color={colors.white}>
        {value}
      </T>
      {sub ? (
        <T v="tiny" color="rgba(255,255,255,0.8)">
          {sub}
        </T>
      ) : null}
    </View>
  );
}

function Row({ title, sub, status, onPress }: { title: string; sub?: string; status?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
      <View style={{ flex: 1 }}>
        <T bold lines={1}>
          {title}
        </T>
        {sub ? (
          <T v="tiny" lines={1}>
            {sub}
          </T>
        ) : null}
      </View>
      {status ? <Badge label={status} tone={statusTone(status)} /> : null}
    </Pressable>
  );
}

/** Website OwnerDashboard: GET /drivers/fleet/dashboard. */
export default function OwnerDashboard() {
  const busEnabled = useBusEnabled();
  const { data, loading, error, reload, refresh, refreshing } = useApi(() => req.get('/drivers/fleet/dashboard').then((b: any) => unwrap(b) || {}), []);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const d: any = data || {};
  const profile = d.profile || {};
  const fleet = d.fleet || {};
  const bookings = d.bookings || {};
  const earnings = d.earnings || {};
  const bus = d.busOverview || {};
  const area = d.serviceLocation?.name || profile.city || 'Service area';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: 6 }}>
          <T v="tiny" bold color={colors.accent}>
            OWNER DASHBOARD
          </T>
          <T v="h1" color={colors.white}>
            {profile.companyName || profile.ownerName || 'Fleet Business'}
          </T>
          <T v="small" color="#94A3B8">
            {profile.ownerName || profile.companyName || 'Owner'} • {area}
          </T>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' }}>
          <Stat label="Fleet drivers" value={String(fleet.totalDrivers || 0)} sub={`${fleet.onlineDrivers || 0} online • ${fleet.busyDrivers || 0} on trip`} bg="#0F172A" Icon={Users} />
          <Stat label="Fleet vehicles" value={String(fleet.totalVehicles || 0)} sub={`${fleet.approvedVehicles || 0} approved • ${fleet.pendingVehicles || 0} pending`} bg="#2563EB" Icon={Car} />
          <Stat label="Total bookings" value={String(bookings.total || 0)} sub={`${bookings.active || 0} active • ${bookings.completed || 0} done`} bg="#D97706" Icon={ListChecks} />
          <Stat label="Gross revenue" value={rupees(earnings.grossRevenue || earnings.totalRevenue || 0)} sub={`${rupees(earnings.ownerEarnings)} owner share`} bg="#059669" Icon={IndianRupee} />
        </View>

        <Card>
          <SectionTitle title="Live business snapshot" />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
            {[
              ['Cash trips', earnings.cashTrips],
              ['Online trips', earnings.onlineTrips],
              ['Cancelled', bookings.cancelled],
            ].map(([l, v]) => (
              <View key={String(l)} style={{ alignItems: 'center', flex: 1 }}>
                <T v="h2">{String(v || 0)}</T>
                <T v="tiny">{String(l)}</T>
              </View>
            ))}
          </View>
        </Card>

        {busEnabled ? (
          <Card>
            <SectionTitle title="Owner bus snapshot" action="Manage" onAction={() => router.push('/owner/bus')} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
              {[
                ['Buses', `${bus.activeBuses || 0}/${bus.totalBuses || 0}`],
                ['Bookings', bus.totalBookings],
                ['Upcoming', bus.upcomingBookings],
              ].map(([l, v]) => (
                <View key={String(l)} style={{ alignItems: 'center', flex: 1 }}>
                  <T v="h2">{String(v || 0)}</T>
                  <T v="tiny">{String(l)}</T>
                </View>
              ))}
            </View>
            <Pressable onPress={() => router.push('/owner/bus-bookings')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md, gap: 6 }}>
              <Bus size={16} color={colors.primary} />
              <T bold style={{ flex: 1 }}>
                Seat reservations
              </T>
              <ChevronRight size={16} color={colors.textMuted} />
            </Pressable>
            {(d.recentBusBookings || []).slice(0, 4).map((b: any) => (
              <Row
                key={String(b.id)}
                title={`${b.passenger?.name || 'Passenger'} • ${b.seatLabels?.length || b.seatIds?.length || 0} seats`}
                sub={`${b.routeSnapshot?.originCity || 'Origin'} → ${b.routeSnapshot?.destinationCity || 'Destination'} • ${b.travelDate || '-'}`}
                status={b.status || 'pending'}
              />
            ))}
          </Card>
        ) : null}

        {(d.transportBreakdown || []).length ? (
          <Card>
            <SectionTitle title="Bookings by module" />
            {(d.transportBreakdown || []).map((t: any) => (
              <Row key={String(t.transportType)} title={String(t.transportType || 'taxi').toUpperCase()} sub={`${t.trips || 0} trips • ${t.completedTrips || 0} completed`} />
            ))}
          </Card>
        ) : null}

        <Card>
          <SectionTitle title="Fleet team" action="Manage" onAction={() => router.push('/owner/drivers')} />
          {(d.recentDrivers || []).length ? (
            (d.recentDrivers || []).slice(0, 5).map((r: any) => (
              <Row key={String(r.id)} title={r.name || 'Driver'} sub={`${r.phone || '-'} • ${r.isOnRide ? 'On trip' : r.isOnline ? 'Online' : 'Offline'}`} status={r.status || 'pending'} />
            ))
          ) : (
            <T v="small">No fleet drivers yet.</T>
          )}
        </Card>

        <Card>
          <SectionTitle title="Fleet inventory" action="Manage" onAction={() => router.push('/owner/vehicles')} />
          {(d.recentVehicles || []).length ? (
            (d.recentVehicles || []).slice(0, 5).map((v: any) => (
              <Row key={String(v.id)} title={v.number || '-'} sub={`${String(v.transportType || 'taxi').toUpperCase()} • ${v.color || 'No color'}`} status={v.status || 'pending'} />
            ))
          ) : (
            <T v="small">No fleet vehicles yet.</T>
          )}
        </Card>

        <Card>
          <SectionTitle title="Latest ride activity" />
          {(d.recentRides || []).length ? (
            (d.recentRides || []).slice(0, 6).map((r: any) => (
              <Row key={String(r.id)} title={`${r.pickupAddress || '-'} → ${r.dropAddress || '-'}`} sub={`${r.driver?.name || 'Driver not assigned'} • ${formatDateTime(r.createdAt)}`} status={r.status || 'pending'} />
            ))
          ) : (
            <T v="small">No rides yet.</T>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

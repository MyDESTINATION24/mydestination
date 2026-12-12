import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ClipboardList } from 'lucide-react-native';
import { Badge, Card, ErrorView, Loading, SectionTitle, T, statusTone } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { loadBookings, loadVehicles, statusLabel } from '@/lib/serviceCenter';

/** Website ServiceCenterDashboard "overview": queue counts and the latest jobs. */
export default function ServiceCenterHome() {
  const { driver, role } = useAuth();
  const staff = role === 'service_center_staff';
  const { data, loading, error, reload, refresh, refreshing } = useApi(() => Promise.all([loadBookings(), staff ? Promise.resolve([]) : loadVehicles()]).then(([b, v]) => ({ ...b, vehicles: v })), [staff]);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  const bookings = data?.bookings || [];
  const count = (s: string) => bookings.filter((b: any) => String(b.status || '').toLowerCase() === s).length;
  const stats: [string, number, string][] = [
    ['Pending', count('pending'), '#D97706'],
    ['Assigned', count('assigned') + count('confirmed'), '#2563EB'],
    ['End requested', count('end_requested'), '#7C3AED'],
    ['Completed', count('completed'), '#059669'],
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
        <View style={{ backgroundColor: '#065F46', borderRadius: radius.xl, padding: space.xl, gap: 6 }}>
          <T v="tiny" bold color="#A7F3D0">
            {staff ? 'SERVICE CENTER STAFF' : 'SERVICE CENTER'}
          </T>
          <T v="h1" color={colors.white}>
            {driver?.vehicleMake || driver?.ownerName || driver?.name || 'Service center'}
          </T>
          <T v="small" color="#D1FAE5">
            {driver?.serviceLocation?.name || 'No service location'} • {bookings.length} bookings{staff ? '' : ` • ${(data?.vehicles || []).length} vehicles`}
          </T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' }}>
          {stats.map(([label, value, bg]) => (
            <View key={label} style={{ width: '48.5%', backgroundColor: bg, borderRadius: radius.lg, padding: space.lg }}>
              <T v="tiny" bold color="rgba(255,255,255,0.8)">
                {label.toUpperCase()}
              </T>
              <T style={{ fontSize: 26, fontFamily: 'Inter_900Black' }} color={colors.white}>
                {value}
              </T>
            </View>
          ))}
        </View>
        <Card>
          <SectionTitle title="Pending queue" action="All jobs" onAction={() => router.push('/service-center/bookings')} />
          {bookings.filter((b: any) => !['completed', 'cancelled'].includes(String(b.status))).slice(0, 6).length === 0 ? (
            <View style={{ alignItems: 'center', padding: space.lg, gap: 6 }}>
              <ClipboardList size={28} color={colors.textFaint} />
              <T v="small">No open jobs right now.</T>
            </View>
          ) : (
            bookings
              .filter((b: any) => !['completed', 'cancelled'].includes(String(b.status)))
              .slice(0, 6)
              .map((b: any) => (
                <Card key={String(b.id || b._id)} padded={false} onPress={() => router.push({ pathname: '/service-center/booking', params: { id: String(b.id || b._id) } })} style={{ paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border, borderRadius: 0, shadowOpacity: 0, elevation: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <View style={{ flex: 1 }}>
                      <T bold lines={1}>
                        {b.vehicleName || 'Vehicle'} • {b.customer?.name || 'Customer'}
                      </T>
                      <T v="tiny">
                        {b.pickupDateTime ? new Date(b.pickupDateTime).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'} • {rupees(b.totalCost)}
                      </T>
                    </View>
                    <Badge label={statusLabel(b.status)} tone={statusTone(b.status)} />
                  </View>
                </Card>
              ))
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ClipboardList, Search } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Field, Loading, T, statusTone } from '@/components/ui';
import { colors, rupees, space } from '@/theme';
import { useApi } from '@/lib/useApi';
import { BOOKING_STATUSES, loadBookings, statusLabel } from '@/lib/serviceCenter';

/** Website ServiceCenterDashboard "bookings": the rental job queue. */
export default function ServiceCenterBookings() {
  const { data, loading, error, reload, refresh, refreshing } = useApi(loadBookings, []);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  useFocusEffect(useCallback(() => void refresh(), [])); // eslint-disable-line react-hooks/exhaustive-deps

  const list = (data?.bookings || []).filter((b: any) => {
    if (filter !== 'all' && String(b.status) !== filter) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return [b.bookingReference, b.customer?.name, b.customer?.phone, b.vehicleName].some((x) => String(x || '').toLowerCase().includes(s));
  });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, gap: space.sm }}>
        <T v="h1">Jobs</T>
        <Field placeholder="Search reference, customer or vehicle" value={q} onChangeText={setQ} style={{ marginBottom: 0 }} left={<Search size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
        <FlatList
          horizontal
          data={['all', ...BOOKING_STATUSES]}
          keyExtractor={(s) => s}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
          renderItem={({ item }) => <Chip label={item === 'all' ? 'All' : statusLabel(item)} active={filter === item} onPress={() => setFilter(item)} />}
        />
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(b: any) => String(b.id || b._id)}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty title="No bookings" icon={<ClipboardList size={28} color={colors.textFaint} />} />}
          renderItem={({ item: b }: any) => (
            <Card onPress={() => router.push({ pathname: '/service-center/booking', params: { id: String(b.id || b._id) } })} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <T bold style={{ flex: 1 }} lines={1}>
                  {b.vehicleName || 'Vehicle'}
                </T>
                <Badge label={statusLabel(b.status)} tone={statusTone(b.status)} />
              </View>
              <T v="small">
                {b.customer?.name || 'Customer'} • {b.customer?.phone || '-'}
              </T>
              <T v="tiny">
                {b.bookingReference || String(b.id || b._id).slice(-8)} • {b.pickupDateTime ? new Date(b.pickupDateTime).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'} • {rupees(b.totalCost)}
                {b.assignedStaff?.name ? ` • ${b.assignedStaff.name}` : ''}
              </T>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

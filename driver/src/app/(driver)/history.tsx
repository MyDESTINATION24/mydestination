import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, MapPin, Package, Car } from 'lucide-react-native';
import { Badge, Card, Chip, Empty, ErrorView, Loading, T } from '@/components/ui';
import { colors, rupees, space } from '@/theme';
import { listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { formatPoint, jobType } from '@/lib/jobs';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'ride', label: 'Rides' },
  { id: 'parcel', label: 'Deliveries' },
];
const STATUS = [
  { id: 'all', label: 'All statuses' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'active', label: 'Active' },
];

const earnings = (r: any) => {
  const stored = Number(r?.driverEarnings);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const fare = Number(r?.fare || 0);
  const c = Number(r?.commissionAmount || 0);
  return c > 0 ? Math.max(fare - c, 0) : fare;
};
const payLabel = (r: any) => {
  const v = String(r?.paymentMethod || r?.payment_method || r?.paymentType || '').toLowerCase();
  if (!v) return 'CASH';
  if (/online|upi|card|qr/.test(v)) return 'ONLINE';
  return v.toUpperCase();
};
const statusOf = (r: any) => {
  const s = String(r?.status || r?.liveStatus || 'searching').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const when = (r: any) => {
  const v = r.completedAt || r.startedAt || r.acceptedAt || r.createdAt || r.updatedAt;
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) : '--';
};

/** Website RideRequests (driver history): GET /rides?limit=100, type + status filters, totals. */
export default function History() {
  const [tab, setTab] = useState('all');
  const [status, setStatus] = useState('all');
  const { data, loading, error, reload, refresh, refreshing } = useApi(() => req.get('/rides', { params: { limit: 100 } }).then((b) => listOf(b)), []);

  const rows = useMemo(() => {
    const all = (data || []).map((r: any) => ({ ...r, _type: jobType(r), _status: statusOf(r) }));
    const byType = tab === 'all' ? all : all.filter((r: any) => (tab === 'parcel' ? r._type === 'parcel' : r._type !== 'parcel'));
    if (status === 'completed') return byType.filter((r: any) => ['Completed', 'Delivered'].includes(r._status));
    if (status === 'cancelled') return byType.filter((r: any) => r._status === 'Cancelled');
    if (status === 'active') return byType.filter((r: any) => !['Completed', 'Delivered', 'Cancelled'].includes(r._status));
    return byType;
  }, [data, tab, status]);

  const done = rows.filter((r: any) => ['Completed', 'Delivered'].includes(r._status));
  const total = done.reduce((s: number, r: any) => s + earnings(r), 0);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, paddingBottom: space.sm, gap: space.md }}>
        <T v="h1">Trip history</T>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Card style={{ flex: 1 }}>
            <T v="tiny">Earnings</T>
            <T v="h3">{rupees(total)}</T>
          </Card>
          <Card style={{ flex: 1 }}>
            <T v="tiny">Completed</T>
            <T v="h3">{done.length}</T>
          </Card>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {TABS.map((t) => (
            <Chip key={t.id} label={t.label} active={tab === t.id} onPress={() => setTab(t.id)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {STATUS.map((t) => (
            <Chip key={t.id} label={t.label} active={status === t.id} onPress={() => setStatus(t.id)} />
          ))}
        </View>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r: any) => String(r.rideId || r._id || r.id)}
          contentContainerStyle={{ padding: space.lg, paddingTop: space.sm, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty title="No trips yet" message="Completed and cancelled trips will show here." />}
          renderItem={({ item: r }: any) => (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                {r._type === 'parcel' ? <Package size={18} color={colors.text} /> : <Car size={18} color={colors.text} />}
                <T bold style={{ flex: 1 }}>
                  {rupees(earnings(r), { decimals: true })}
                </T>
                <Badge label={r._status} tone={['Completed', 'Delivered'].includes(r._status) ? 'success' : r._status === 'Cancelled' ? 'danger' : 'warning'} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <Clock size={12} color={colors.textMuted} />
                <T v="tiny">
                  {when(r)} · {payLabel(r)}
                  {r.user?.name ? ` · ${r.user.name}` : ''}
                </T>
              </View>
              <View style={{ marginTop: space.sm, gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginTop: 5 }} />
                  <T v="small" lines={1} style={{ flex: 1 }}>
                    {r.pickupAddress || formatPoint(r.pickupLocation, 'Pickup')}
                  </T>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <MapPin size={10} color={colors.danger} style={{ marginTop: 3 }} />
                  <T v="small" lines={1} style={{ flex: 1 }}>
                    {r.dropAddress || formatPoint(r.dropLocation, 'Drop')}
                  </T>
                </View>
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

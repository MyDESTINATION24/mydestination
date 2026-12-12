import React from 'react';
import { Alert, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bus, ClipboardList, Pencil, Trash2 } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Img, Loading, T, statusTone } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { busServices } from '@/lib/owner';

/**
 * Website OwnerBusServicePage (owner side of BusServiceManager). The seat-layout
 * and route designer stays on the website; here owners see, pause, edit basics and delete.
 */
export default function OwnerBus() {
  const { data, setData, loading, error, reload, refresh, refreshing } = useApi(busServices, []);
  const buses: any[] = data || [];

  const setStatus = async (bus: any, status: string) => {
    const id = String(bus.id || bus._id);
    try {
      await req.patch(`/drivers/fleet/bus-services/${id}`, { ...bus, status });
      setData(buses.map((b) => (String(b.id || b._id) === id ? { ...b, status } : b)));
    } catch (e) {
      Alert.alert('Could not update', errorMessage(e));
    }
  };
  const remove = (bus: any) =>
    Alert.alert('Delete bus?', bus.busName, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const id = String(bus.id || bus._id);
          try {
            await req.delete(`/drivers/fleet/bus-services/${id}`);
            setData(buses.filter((b) => String(b.id || b._id) !== id));
          } catch (e) {
            Alert.alert('Could not delete', errorMessage(e));
          }
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <T v="h1">Bus services</T>
          <T v="small">{buses.length} buses</T>
        </View>
        <Button small title="Bookings" variant="secondary" icon={<ClipboardList size={16} color={colors.primary} />} onPress={() => router.push('/owner/bus-bookings')} />
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={buses}
          keyExtractor={(b) => String(b.id || b._id)}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.md }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty title="No buses yet" message="Create a bus with its seat layout, route and schedule from the owner panel on the website." icon={<Bus size={28} color={colors.textFaint} />} />}
          renderItem={({ item: b }) => {
            const id = String(b.id || b._id);
            const status = String(b.status || 'draft');
            const cover = b.coverImage || b.image;
            return (
              <Card padded={false} style={{ overflow: 'hidden' }}>
                {cover ? <Img uri={cover} style={{ width: '100%', height: 120 }} /> : null}
                <View style={{ padding: space.lg, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <View style={{ flex: 1 }}>
                      <T v="h3" lines={1}>
                        {b.busName || 'Bus'}
                      </T>
                      <T v="small" lines={1}>
                        {b.operatorName || '-'} • {b.registrationNumber || 'No reg.'}
                      </T>
                    </View>
                    <Badge label={status} tone={statusTone(status === 'paused' ? 'pending' : status)} />
                  </View>
                  <T bold>
                    {b.route?.originCity || 'Origin'} → {b.route?.destinationCity || 'Destination'}
                  </T>
                  <T v="small">
                    {b.coachType || b.busCategory || 'Coach'} • {b.capacity || 0} seats • from {rupees(b.seatPrice)}
                    {b.driverName ? ` • ${b.driverName}` : ''}
                  </T>
                  <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm, alignItems: 'center' }}>
                    <Button small style={{ flex: 1 }} variant={status === 'active' ? 'outline' : 'primary'} title={status === 'active' ? 'Pause' : 'Activate'} onPress={() => setStatus(b, status === 'active' ? 'paused' : 'active')} />
                    <Pressable onPress={() => router.push({ pathname: '/owner/bus-edit', params: { id } })} hitSlop={8} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.primarySoft }}>
                      <Pencil size={18} color={colors.primary} />
                    </Pressable>
                    <Pressable onPress={() => remove(b)} hitSlop={8} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.dangerSoft }}>
                      <Trash2 size={18} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

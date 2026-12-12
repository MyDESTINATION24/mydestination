import React from 'react';
import { Alert, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Car, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Loading, T, statusTone } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { fleetVehicles, toVehicle, vehicleTypes } from '@/lib/owner';

/** Website OwnerVehicleFleet: the owner's own vehicle plus fleet vehicles (GET/DELETE /drivers/fleet/vehicles). */
export default function OwnerVehicles() {
  const { driver } = useAuth();
  const { data, setData, loading, error, reload, refresh, refreshing } = useApi(
    () => Promise.all([fleetVehicles(), vehicleTypes().catch(() => [])]).then(([v, t]) => ({ vehicles: v.map(toVehicle), types: t })),
    [],
  );
  const typeName = (id: string) => {
    const t = (data?.types || []).find((x: any) => String(x._id || x.id) === id);
    return String(t?.name || t?.vehicle_type_name || '');
  };
  const own = driver?.vehicleNumber
    ? [{ id: 'primary', primary: true, make: driver.vehicleMake, model: driver.vehicleModel, number: driver.vehicleNumber, color: driver.vehicleColor, status: 'active', vehicleTypeId: String(driver.vehicleTypeId?._id || driver.vehicleTypeId || ''), reason: '' }]
    : [];
  const list: any[] = [...own, ...(data?.vehicles || [])];

  const remove = (v: any) =>
    Alert.alert('Delete vehicle?', v.number, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete(`/drivers/fleet/vehicles/${v.id}`);
            setData((cur) => (cur ? { ...cur, vehicles: cur.vehicles.filter((x) => x.id !== v.id) } : cur));
          } catch (e) {
            Alert.alert('Could not delete', errorMessage(e));
          }
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T v="h1">Vehicle fleet</T>
          <T v="small">{list.length} vehicles</T>
        </View>
        <Pressable onPress={() => router.push('/owner/vehicle-form')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Add vehicle">
          <Plus size={22} color={colors.accent} />
        </Pressable>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(v) => v.id}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={{ gap: space.md }}>
              <Empty title="No vehicles yet" message="Add vehicles to your fleet for admin approval." icon={<Car size={28} color={colors.textFaint} />} />
              <Button title="Add vehicle" onPress={() => router.push('/owner/vehicle-form')} />
            </View>
          }
          renderItem={({ item: v }) => (
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Car size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold>{v.number || '-'}</T>
                  <T v="small" lines={1}>
                    {[v.make, v.model].filter(Boolean).join(' ') || typeName(v.vehicleTypeId) || 'Vehicle'} • {v.color || 'No color'}
                  </T>
                </View>
                <Pressable onPress={() => (v.primary ? router.push('/settings/vehicle') : router.push({ pathname: '/owner/vehicle-form', params: { id: v.id } }))} hitSlop={8}>
                  <Pencil size={18} color={colors.textMuted} />
                </Pressable>
                {!v.primary ? (
                  <Pressable onPress={() => remove(v)} hitSlop={8}>
                    <Trash2 size={18} color={colors.textFaint} />
                  </Pressable>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {v.primary ? <Badge label="Primary" tone="brand" /> : null}
                <Badge label={v.status} tone={statusTone(v.status)} />
                {typeName(v.vehicleTypeId) ? <Badge label={typeName(v.vehicleTypeId)} /> : null}
              </View>
              {v.status === 'rejected' && v.reason ? (
                <T v="small" color={colors.danger}>
                  {v.reason}
                </T>
              ) : null}
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

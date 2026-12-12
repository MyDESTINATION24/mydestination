import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { CarFront, Plus } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Img, Loading, T } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { useApi } from '@/lib/useApi';
import { loadVehicles } from '@/lib/serviceCenter';

/** Website ServiceCenterDashboard "vehicles": rental fleet list. */
export default function ServiceCenterVehicles() {
  const { data, loading, error, reload, refresh, refreshing } = useApi(loadVehicles, []);
  useFocusEffect(useCallback(() => void refresh(), [])); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id?: string) => router.push(id ? { pathname: '/service-center/vehicle', params: { id } } : '/service-center/vehicle');

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T v="h1">Rental vehicles</T>
          <T v="small">{(data || []).length} listed</T>
        </View>
        <Pressable onPress={() => open()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Add vehicle">
          <Plus size={22} color={colors.accent} />
        </Pressable>
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={data || []}
          keyExtractor={(v: any) => String(v.id || v._id)}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={{ gap: space.md }}>
              <Empty title="No rental vehicles" icon={<CarFront size={28} color={colors.textFaint} />} />
              <Button title="Add vehicle" onPress={() => open()} />
            </View>
          }
          renderItem={({ item: v }: any) => {
            const from = Math.min(...(v.pricing || []).map((p: any) => Number(p.price) || Infinity));
            return (
              <Card onPress={() => open(String(v.id || v._id))} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                <Img uri={v.coverImage || v.image} style={{ width: 72, height: 56, borderRadius: radius.md }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T bold lines={1}>
                    {v.name}
                  </T>
                  <T v="small">
                    {v.vehicleCategory || 'Car'} • {v.capacity || 0} seats{Number.isFinite(from) ? ` • from ${rupees(from)}` : ''}
                  </T>
                </View>
                <Badge label={v.status || 'active'} tone={v.status === 'inactive' ? 'neutral' : 'success'} />
              </Card>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

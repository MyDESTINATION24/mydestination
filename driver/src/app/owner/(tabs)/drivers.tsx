import React, { useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Pencil, Phone, Plus, Search, Users } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Field, Loading, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { useApi } from '@/lib/useApi';
import { fleetDrivers, isDriverActive } from '@/lib/owner';

/** Website ManageDrivers: GET /drivers/fleet/drivers, add and edit. */
export default function OwnerDrivers() {
  const { data, loading, error, reload, refresh, refreshing } = useApi(fleetDrivers, []);
  const [q, setQ] = useState('');
  const all = data || [];
  const list = all.filter((d: any) => !q || `${d.name} ${d.phone}`.toLowerCase().includes(q.toLowerCase()));
  const active = all.filter(isDriverActive).length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T v="h1">Fleet drivers</T>
            <T v="small">
              {all.length} total • {active} active
            </T>
          </View>
          <Pressable onPress={() => router.push('/owner/driver-form')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Add driver">
            <Plus size={22} color={colors.accent} />
          </Pressable>
        </View>
        <Field placeholder="Search name or phone" value={q} onChangeText={setQ} style={{ marginBottom: 0 }} left={<Search size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(d: any) => String(d.id || d._id)}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 110, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={{ gap: space.md }}>
              <Empty title="No drivers yet" message="Add drivers to your fleet. The admin approves them before they can take rides." icon={<Users size={28} color={colors.textFaint} />} />
              <Button title="Add driver" onPress={() => router.push('/owner/driver-form')} />
            </View>
          }
          renderItem={({ item: d }: any) => {
            const on = isDriverActive(d);
            const id = String(d.id || d._id);
            return (
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: on ? colors.successSoft : colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T bold>{String(d.name || '?').charAt(0).toUpperCase()}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T bold lines={1}>
                    {d.name || '-'}
                  </T>
                  <T v="small">{d.phone || '-'}</T>
                  <View style={{ flexDirection: 'row', marginTop: 4 }}>
                    <Badge label={on ? 'Active' : 'Pending'} tone={on ? 'success' : 'warning'} />
                  </View>
                </View>
                {d.phone ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${d.phone}`)} hitSlop={8}>
                    <Phone size={18} color={colors.success} />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => router.push({ pathname: '/owner/driver-form', params: { id } })} hitSlop={8}>
                  <Pencil size={18} color={colors.textMuted} />
                </Pressable>
              </Card>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

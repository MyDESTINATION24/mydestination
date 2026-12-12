import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { Badge, Card, Empty, ErrorView, Header, Img, Loading, Row, Screen, statusTone, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { useApi } from '@/lib/useApi';
import { fetchMyProperties } from '@/lib/partner';

/** Website PartnerInventoryProperties: choose a property to manage its calendar. */
export default function InventoryProperties() {
  const { data, loading, error, refreshing, refresh, reload } = useApi(fetchMyProperties);
  return (
    <>
      <Header title="Inventory" subtitle="Pick a property to manage availability" back={false} />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen refreshing={refreshing} onRefresh={refresh}>
          {!data?.length ? (
            <Empty title="No properties yet" message="Add a property to manage its inventory." action="Add Property" onAction={() => router.push('/join')} icon={<CalendarDays size={28} color={colors.primary} />} />
          ) : (
            <View style={{ gap: space.md }}>
              {data.map((p) => (
                <Card key={p._id} onPress={() => router.push(`/inventory/${p._id}`)} style={{ padding: space.md }}>
                  <Row gap={space.md}>
                    <Img uri={p.coverImage} style={{ width: 56, height: 56, borderRadius: 12 }} />
                    <View style={{ flex: 1 }}>
                      <T bold lines={1}>{p.propertyName}</T>
                      <T v="tiny" lines={1}>{String(p.propertyType || '').toUpperCase()} · {p.address?.city || ''}</T>
                      <View style={{ marginTop: 4 }}>
                        <Badge label={p.isLive ? 'live' : p.status || 'pending'} tone={p.isLive ? 'success' : statusTone(p.status)} />
                      </View>
                    </View>
                    <ChevronRight size={18} color={colors.textFaint} />
                  </Row>
                </Card>
              ))}
            </View>
          )}
        </Screen>
      )}
    </>
  );
}

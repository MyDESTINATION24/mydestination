import React, { useMemo, useState } from 'react';
import { FlatList, Linking, View } from 'react-native';
import { BatteryCharging, Navigation, Zap } from 'lucide-react-native';
import TaxiMap from '@/components/taxi/TaxiMap';
import { Badge, Button, Card, Chip, Empty, Header, Loading, Row, T } from '@/components/ui';
import { haversineMeters, formatDistance, toLatLng } from '@/lib/taxi/geo';
import { listOf, taxi } from '@/lib/taxi/api';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const RADII = [10, 25, 50, 100];

export default function EVStations() {
  const place = useCurrentPlace();
  const [radiusKm, setRadiusKm] = useState(50);
  const lat = place.coords?.[1];
  const lng = place.coords?.[0];
  const q = useApi(() => taxi.evStations(lat!, lng!, radiusKm * 1000).then((d) => listOf(d, 'results', 'stations')), [lat, lng, radiusKm], { enabled: lat !== undefined });

  const stations = useMemo(
    () =>
      ((q.data || []) as any[])
        .map((s) => ({ ...s, dist: place.coords ? haversineMeters(place.coords, [Number(s.longitude), Number(s.latitude)]) : null }))
        .sort((a, b) => (a.dist ?? 0) - (b.dist ?? 0)),
    [q.data, place.coords],
  );

  const markers = [
    ...(place.coords ? [{ key: 'me', coordinate: toLatLng(place.coords)!, kind: 'me' as const, title: 'You' }] : []),
    ...stations.slice(0, 30).map((s) => ({ key: String(s.id), coordinate: { latitude: Number(s.latitude), longitude: Number(s.longitude) }, kind: 'stop' as const, title: s.name })),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="EV charging stations" subtitle={place.address || (place.locating ? 'Finding you…' : '')} />
      <TaxiMap style={{ height: 220 }} center={toLatLng(place.coords)} markers={markers} showsUserLocation zoomDelta={0.2} />
      <Row style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
        {RADII.map((r) => (
          <Chip key={r} label={`${r} km`} active={radiusKm === r} onPress={() => setRadiusKm(r)} />
        ))}
      </Row>
      <View style={{ flex: 1 }}>
      {place.denied ? (
        <Empty title="Location is off" message="Allow location access to find chargers near you." action="Allow location" onAction={place.locate} />
      ) : !place.coords || q.loading ? (
        <Loading />
      ) : (
        <FlatList
          data={stations}
          keyExtractor={(s) => String(s.id)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item: s }) => (
            <Card>
              <Row style={{ alignItems: 'flex-start' }}>
                <BatteryCharging size={22} color={colors.success} />
                <View style={{ flex: 1 }}>
                  <T bold>{s.name}</T>
                  <T v="small" lines={2}>
                    {s.address}
                  </T>
                  <Row gap={6} style={{ marginTop: 6, flexWrap: 'wrap' }}>
                    {s.dist !== null ? <Badge label={formatDistance(s.dist)} tone="brand" /> : null}
                    {s.powerKW ? <Badge label={`${s.powerKW} kW`} tone="info" /> : null}
                    {Number.isFinite(Number(s.stallsAvailable)) ? (
                      <Badge label={`${s.stallsAvailable}/${s.stallsTotal ?? '?'} free`} tone={Number(s.stallsAvailable) > 0 ? 'success' : 'danger'} />
                    ) : null}
                  </Row>
                  {s.connectorTypes?.length ? <T v="tiny" style={{ marginTop: 4 }}>{s.connectorTypes.slice(0, 4).join(' · ')}</T> : null}
                  {s.pricing ? (
                    <Row gap={4} style={{ marginTop: 4 }}>
                      <Zap size={12} color={colors.accent} />
                      <T v="tiny">{typeof s.pricing === 'string' ? s.pricing : s.pricing.perKwh ? `₹${s.pricing.perKwh}/kWh` : JSON.stringify(s.pricing)}</T>
                    </Row>
                  ) : null}
                </View>
              </Row>
              <Button
                title="Directions"
                small
                variant="secondary"
                icon={<Navigation size={14} color={colors.primary} />}
                style={{ marginTop: space.md }}
                onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${s.latitude},${s.longitude}`)}
              />
            </Card>
          )}
          ListEmptyComponent={<Empty title="No chargers nearby" message="Try a larger radius." icon={<BatteryCharging size={28} color={colors.primary} />} />}
        />
      )}
      </View>
      <TaxiTabBar active={null} />
    </View>
  );
}

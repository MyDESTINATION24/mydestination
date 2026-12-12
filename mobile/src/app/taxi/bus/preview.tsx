import React from 'react';
import { FlatList, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Check, Clock, MapPin } from 'lucide-react-native';
import { Button, Card, Header, Img, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { getBusFlow } from '@/lib/taxi/busStore';
import { prettyDate } from '@/lib/hotelPricing';
import { colors, rupees, space } from '@/theme';

const lines = (v: any): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' ? v.split(/\n|•/).map((s) => s.trim()).filter(Boolean) : []);

export default function BusPreview() {
  const { width } = useWindowDimensions();
  const flow = getBusFlow();
  const b = flow.bus;
  if (!b) {
    router.replace('/taxi/bus');
    return null;
  }
  const gallery = (b.galleryImages || []).filter(Boolean);
  const stops = b.route?.stops || [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={b.operator || b.busName} subtitle={`${flow.fromCity} → ${flow.toCity} · ${prettyDate(flow.date, { day: 'numeric', month: 'short' })}`} />
      <Screen footer={<Button title={`Select seats · from ${rupees(b.price)}`} onPress={() => router.push('/taxi/bus/seats')} />}>
        {gallery.length ? (
          <FlatList
            data={gallery}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${u}-${i}`}
            style={{ marginHorizontal: -space.lg, marginTop: -space.lg, marginBottom: space.lg }}
            renderItem={({ item }) => <Img uri={item} style={{ width, height: 200 }} />}
          />
        ) : null}
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <T v="h3">{b.departure}</T>
              <T v="small">{flow.fromCity}</T>
            </View>
            <Row gap={4}>
              <Clock size={14} color={colors.textMuted} />
              <T v="small">{b.duration}</T>
            </Row>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="h3">{b.arrival}</T>
              <T v="small">{flow.toCity}</T>
            </View>
          </Row>
          <InfoRow label="Bus" value={[b.busName, b.type, b.busColor].filter(Boolean).join(' · ')} />
          <InfoRow label="Seats available" value={String(b.availableSeats ?? '—')} />
          {b.driverName ? <InfoRow label="Driver" value={b.driverName} /> : null}
        </Card>

        {stops.length ? (
          <>
            <SectionTitle title="Route" />
            <Card>
              {stops.map((s: any, i: number) => (
                <Row key={i} gap={10} style={{ paddingVertical: 4 }}>
                  <MapPin size={14} color={i === 0 ? colors.success : i === stops.length - 1 ? colors.danger : colors.textMuted} />
                  <T v="small" style={{ flex: 1 }}>
                    {s.name || s.city || s.label || String(s)}
                  </T>
                  {s.time || s.arrivalTime ? <T v="tiny">{s.time || s.arrivalTime}</T> : null}
                </Row>
              ))}
            </Card>
          </>
        ) : null}

        {b.amenities?.length ? (
          <>
            <SectionTitle title="Amenities" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {b.amenities.map((a: any) => (
                <Row key={String(a)} gap={4} style={{ backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}>
                  <Check size={13} color={colors.success} />
                  <T v="small">{String(a?.label || a)}</T>
                </Row>
              ))}
            </View>
          </>
        ) : null}

        {[
          ['Boarding policy', b.boardingPolicy],
          ['Luggage policy', b.luggagePolicy],
          ['Cancellation policy', b.cancellationPolicy?.rules || b.cancellationPolicy],
        ].map(([title, v]) =>
          lines(v).length ? (
            <View key={title as string}>
              <SectionTitle title={title as string} />
              <Card>
                {lines(v).map((l, i) => (
                  <T key={i} v="small" style={{ marginBottom: 4 }}>
                    • {l}
                  </T>
                ))}
              </Card>
            </View>
          ) : null,
        )}
      </Screen>
    </View>
  );
}

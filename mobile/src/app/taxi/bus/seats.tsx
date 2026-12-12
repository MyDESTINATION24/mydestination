import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Armchair, BedSingle } from 'lucide-react-native';
import { Button, ErrorView, Header, Loading, Row, T } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { BusSeat, getBusFlow, seatPrice, setBusFlow } from '@/lib/taxi/busStore';
import { colors, radius, rupees, space } from '@/theme';

function Deck({ title, rows, selected, onToggle }: { title: string; rows: any[][]; selected: string[]; onToggle: (s: any) => void }) {
  if (!rows?.length) return null;
  return (
    <View style={styles.deck}>
      <T bold style={{ marginBottom: space.sm }}>
        {title}
      </T>
      {rows.map((row, ri) => (
        <View key={ri} style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
          {row.map((seat, ci) => {
            if (!seat || seat.kind !== 'seat') return <View key={ci} style={{ flex: 1 }} />;
            const booked = seat.status === 'booked';
            const on = selected.includes(seat.id);
            const sleeper = seat.variant === 'sleeper';
            return (
              <Pressable
                key={seat.id}
                disabled={booked}
                onPress={() => onToggle(seat)}
                style={[
                  styles.seat,
                  { minHeight: sleeper ? 60 : 44, borderRadius: sleeper ? 14 : 8 },
                  booked && styles.booked,
                  on && styles.on,
                ]}
                accessibilityLabel={booked ? `Seat ${seat.label || seat.id} sold out` : `Seat ${seat.label || seat.id}`}
              >
                {sleeper ? <BedSingle size={14} color={on ? colors.white : booked ? colors.textFaint : '#C2410C'} /> : <Armchair size={14} color={on ? colors.white : booked ? colors.textFaint : '#C2410C'} />}
                <T v="tiny" bold color={on ? colors.white : booked ? colors.textFaint : colors.text}>
                  {seat.label || seat.id}
                </T>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function BusSeats() {
  const flow = getBusFlow();
  const bus = flow.bus;
  const [layout, setLayout] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<BusSeat[]>(flow.selectedSeats || []);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setLayout(await taxi.busSeats(bus.busServiceId, bus.scheduleId, flow.date));
    } catch (e) {
      setError(errorMessage(e, 'Failed to load seat layout'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (bus) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!bus) {
    router.replace('/taxi/bus');
    return null;
  }

  const busInfo = layout?.bus || bus;
  const toggle = (seat: any) => {
    if (!seat || seat.status === 'booked') return;
    setSelected((cur) =>
      cur.some((s) => s.id === seat.id) ? cur.filter((s) => s.id !== seat.id) : [...cur, { id: seat.id, label: seat.label || seat.id, variant: seat.variant || 'seat', price: seatPrice(busInfo, seat) }],
    );
  };
  const total = selected.reduce((s, x) => s + Number(x.price || 0), 0);
  const ids = selected.map((s) => s.id);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Select seats" subtitle={`${busInfo.operator || busInfo.busName} · ${busInfo.departure}`} />
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 30 }}>
          <Row style={{ justifyContent: 'center', gap: space.lg }}>
            <Row gap={6}>
              <View style={[styles.legend, { borderColor: '#C2410C' }]} />
              <T v="tiny">Available</T>
            </Row>
            <Row gap={6}>
              <View style={[styles.legend, styles.on]} />
              <T v="tiny">Selected</T>
            </Row>
            <Row gap={6}>
              <View style={[styles.legend, styles.booked]} />
              <T v="tiny">Sold</T>
            </Row>
          </Row>
          <Deck title="Lower deck" rows={layout?.blueprint?.lowerDeck || []} selected={ids} onToggle={toggle} />
          <Deck title="Upper deck" rows={layout?.blueprint?.upperDeck || []} selected={ids} onToggle={toggle} />
        </ScrollView>
      )}
      <View style={styles.footer}>
        <Row style={{ marginBottom: space.md, justifyContent: 'space-between' }}>
          <T v="small" style={{ flex: 1 }} lines={1}>
            {selected.length ? `Seats ${selected.map((s) => s.label).join(', ')}` : 'Tap seats to select'}
          </T>
          <T v="h3">{rupees(total)}</T>
        </Row>
        <Button
          title="Proceed to payment"
          disabled={!selected.length || !!error || loading}
          onPress={() => {
            setBusFlow({ bus: busInfo, selectedSeats: selected, totalFare: total });
            router.push('/taxi/bus/checkout');
          }}
          style={{ backgroundColor: '#C2410C', borderColor: '#C2410C' }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md },
  seat: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1.5, borderColor: '#FDBA74', backgroundColor: colors.white },
  booked: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' },
  on: { backgroundColor: '#C2410C', borderColor: '#C2410C' },
  legend: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5 },
  footer: { padding: space.lg, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpDown, CalendarDays, Car, ChevronRight, Clock, Users } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import { Button, Card, Chip, Empty, Header, Loading, Row, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { prettyDate, ymd } from '@/lib/hotelPricing';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

export default function PoolingHome() {
  const toast = useToast();
  const all = useApi(() => taxi.poolingSearch({}).then((d) => listOf(d, 'results', 'routes')).catch(() => []));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(ymd(new Date()));
  const [dateOpen, setDateOpen] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [focus, setFocus] = useState<'from' | 'to' | null>(null);

  const routes = (all.data || []) as any[];
  const origins = useMemo(() => [...new Set(routes.map((r) => r.originLabel).filter(Boolean))], [routes]);
  const destinations = useMemo(() => [...new Set(routes.map((r) => r.destinationLabel).filter(Boolean))], [routes]);
  const popular = routes.filter((r) => String(r?.status || '').toLowerCase() === 'active' && r?.active !== false).slice(0, 6);
  const suggestions = (focus === 'from' ? origins : destinations).filter((s) => s.toLowerCase().includes((focus === 'from' ? from : to).toLowerCase())).slice(0, 6);

  const search = async (f = from, t = to) => {
    if (!f || !t) return toast('Please select both origin and destination', 'error');
    setFocus(null);
    setSearching(true);
    try {
      setResults(listOf(await taxi.poolingSearch({ from: f, to: t, date }), 'results', 'routes'));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const openRoute = (r: any) => router.push({ pathname: '/taxi/pooling/seats/[id]', params: { id: r._id || r.id, travelDate: date } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Cab share" subtitle="Share a cab, split the fare" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <TextInput value={from} onFocus={() => setFocus('from')} onChangeText={setFrom} placeholder="Leaving from" placeholderTextColor={colors.textFaint} style={styles.input} />
          <Pressable
            style={styles.swap}
            onPress={() => {
              setFrom(to);
              setTo(from);
            }}
          >
            <ArrowUpDown size={16} color={colors.primary} />
          </Pressable>
          <TextInput value={to} onFocus={() => setFocus('to')} onChangeText={setTo} placeholder="Going to" placeholderTextColor={colors.textFaint} style={[styles.input, { marginTop: 8 }]} />
          {focus && suggestions.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {suggestions.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  onPress={() => {
                    if (focus === 'from') setFrom(s);
                    else setTo(s);
                    setFocus(null);
                  }}
                />
              ))}
            </View>
          ) : null}
          <Pressable onPress={() => setDateOpen(true)} style={[styles.input, { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
            <CalendarDays size={16} color={colors.primary} />
            <T>{prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
          </Pressable>
          <Button title="Find shared cabs" loading={searching} style={{ marginTop: space.md }} onPress={() => search()} />
        </Card>

        {results ? (
          <>
            <SectionTitle title={`${results.length} route${results.length === 1 ? '' : 's'} found`} />
            {results.length ? results.map((r) => <RouteCard key={r._id || r.id} r={r} onPress={() => openRoute(r)} />) : <Empty title="No shared cabs on this route" message="Try another date or nearby city." />}
          </>
        ) : null}

        <SectionTitle title="Popular routes" />
        {all.loading ? <Loading full={false} /> : popular.length ? popular.map((r) => <RouteCard key={`p-${r._id || r.id}`} r={r} onPress={() => openRoute(r)} />) : <T v="small">No routes available right now.</T>}
      </ScrollView>
      <DateRangePicker visible={dateOpen} mode="single" months={2} title="Travel date" initialStart={date} onClose={() => setDateOpen(false)} onConfirm={(d) => setDate(d)} />
      <TaxiTabBar active={null} />
    </View>
  );
}

function RouteCard({ r, onPress }: { r: any; onPress: () => void }) {
  const schedule = (r.schedules || []).find((s: any) => String(s?.status || 'active') === 'active') || r.schedules?.[0];
  return (
    <Card style={{ marginBottom: space.sm }} onPress={onPress}>
      <Row>
        <Car size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <T bold>
            {r.originLabel || r.from} → {r.destinationLabel || r.to}
          </T>
          <Row gap={10}>
            {schedule?.departureTime || r.time ? (
              <Row gap={3}>
                <Clock size={12} color={colors.textMuted} />
                <T v="tiny">{schedule?.departureTime || r.time}</T>
              </Row>
            ) : null}
            {r.maxSeatsPerBooking ? (
              <Row gap={3}>
                <Users size={12} color={colors.textMuted} />
                <T v="tiny">up to {r.maxSeatsPerBooking} seats</T>
              </Row>
            ) : null}
          </Row>
        </View>
        <T bold color={colors.primary}>
          {rupees(r.farePerSeat || r.price)}
          <T v="tiny">/seat</T>
        </T>
        <ChevronRight size={18} color={colors.textFaint} />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text },
  swap: { position: 'absolute', right: 26, top: 42, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
});

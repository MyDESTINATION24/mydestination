import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowUpDown, Bus, CalendarDays, ChevronRight, MapPin, Ticket, X } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import PromoBanners from '@/components/PromoBanners';
import { Button, Card, Chip, Header, Img, Row, SectionTitle, T } from '@/components/ui';
import { listOf, taxi } from '@/lib/taxi/api';
import { setBusFlow } from '@/lib/taxi/busStore';
import { prettyDate, ymd } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const norm = (s: string) => s.trim().toLowerCase();

export default function BusHome() {
  const routes = useApi(() => taxi.busRoutes().then((d) => listOf(d, 'results', 'routes')).catch(() => []));
  const banners = useApi(() => taxi.busBanners({ type: 'banner' }).then((d) => listOf(d, 'results', 'banners')).catch(() => []));
  const offers = useApi(() => taxi.busBanners({ type: 'offer' }).then((d) => listOf(d, 'results', 'banners')).catch(() => []));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(ymd(new Date()));
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [query, setQuery] = useState('');
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState('');

  const list = (routes.data || []) as any[];
  const cities = useMemo(() => {
    const set = new Set<string>();
    list.forEach((r) => {
      if (r.fromCity) set.add(r.fromCity);
      if (r.toCity) set.add(r.toCity);
    });
    return [...set].sort();
  }, [list]);

  const go = (f = from, t = to) => {
    if (!f || !t) return setError('Choose where you are leaving from and going to.');
    if (norm(f) === norm(t)) return setError('From and to cannot be the same city.');
    if (!list.some((r) => norm(r.fromCity || '') === norm(f) && norm(r.toCity || '') === norm(t))) {
      return setError('This route is not active yet. Pick one from the available routes below.');
    }
    setError('');
    setBusFlow({ fromCity: f, toCity: t, date, bus: undefined, selectedSeats: [], booking: undefined });
    router.push('/taxi/bus/list');
  };

  const pickerCities = cities.filter((c) => !query || norm(c).includes(norm(query)));
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86400000);

  return (
    <View style={{ flex: 1, backgroundColor: '#FFF7ED' }}>
      <Header
        title="Bus tickets"
        right={
          <Pressable onPress={() => router.push('/taxi/bus/bookings')} hitSlop={10}>
            <Ticket size={20} color={colors.primary} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ padding: space.lg }}>
          <Card>
            <Pressable style={styles.city} onPress={() => setPicker('from')}>
              <MapPin size={18} color={colors.success} />
              <View style={{ flex: 1 }}>
                <T v="tiny">FROM</T>
                <T bold color={from ? colors.text : colors.textFaint}>
                  {from || 'Leaving from'}
                </T>
              </View>
            </Pressable>
            <Pressable
              style={styles.swap}
              onPress={() => {
                setFrom(to);
                setTo(from);
              }}
              accessibilityLabel="Swap cities"
            >
              <ArrowUpDown size={18} color={colors.primary} />
            </Pressable>
            <Pressable style={[styles.city, { borderTopWidth: 1, borderTopColor: colors.border }]} onPress={() => setPicker('to')}>
              <MapPin size={18} color={colors.danger} />
              <View style={{ flex: 1 }}>
                <T v="tiny">TO</T>
                <T bold color={to ? colors.text : colors.textFaint}>
                  {to || 'Going to'}
                </T>
              </View>
            </Pressable>
            <Pressable style={[styles.city, { borderTopWidth: 1, borderTopColor: colors.border }]} onPress={() => setDateOpen(true)}>
              <CalendarDays size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T v="tiny">DATE OF JOURNEY</T>
                <T bold>{prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</T>
              </View>
              <Row gap={6}>
                <Chip label="Today" active={date === ymd(today)} onPress={() => setDate(ymd(today))} />
                <Chip label="Tomorrow" active={date === ymd(tomorrow)} onPress={() => setDate(ymd(tomorrow))} />
              </Row>
            </Pressable>
            {error ? (
              <T v="small" color={colors.danger} style={{ marginTop: 8 }}>
                {error}
              </T>
            ) : null}
            <Button title="Search buses" icon={<Bus size={18} color={colors.white} />} onPress={() => go()} style={{ marginTop: space.md, backgroundColor: '#C2410C', borderColor: '#C2410C' }} />
          </Card>
        </View>

        {(banners.data || []).length ? (
          <PromoBanners banners={(banners.data as any[]).map((b) => ({ _id: b._id || b.id, image: b.image || b.imageUrl, title: b.title, link: b.linkUrl || b.link }))} height={120} />
        ) : null}

        <View style={{ paddingHorizontal: space.lg }}>
          {(offers.data || []).length ? (
            <>
              <SectionTitle title="Offers" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {(offers.data as any[]).map((o, i) => (
                  <Card key={o._id || i} style={{ width: 220 }} padded={!(o.image || o.imageUrl)}>
                    {o.image || o.imageUrl ? <Img uri={o.image || o.imageUrl} style={{ height: 110, borderRadius: 12 }} /> : null}
                    {o.title ? <T bold>{o.title}</T> : null}
                    {o.subtitle || o.description ? <T v="small">{o.subtitle || o.description}</T> : null}
                    {o.code ? <T v="small" bold color={colors.accent}>{o.code}</T> : null}
                  </Card>
                ))}
              </ScrollView>
            </>
          ) : null}

          <SectionTitle title="Available routes" />
          {list.length ? (
            list.map((r, i) => (
              <Card
                key={r._id || r.id || i}
                style={{ marginBottom: space.sm }}
                onPress={() => {
                  setFrom(r.fromCity || '');
                  setTo(r.toCity || '');
                  go(r.fromCity || '', r.toCity || '');
                }}
              >
                <Row>
                  <Bus size={18} color="#C2410C" />
                  <T bold style={{ flex: 1 }}>
                    {r.fromCity} → {r.toCity}
                  </T>
                  {r.startingPrice || r.price ? <T v="small">from ₹{Math.round(r.startingPrice || r.price)}</T> : null}
                  <ChevronRight size={18} color={colors.textFaint} />
                </Row>
              </Card>
            ))
          ) : (
            <T v="small">{routes.loading ? 'Loading routes…' : 'No bus routes are active right now.'}</T>
          )}
        </View>
      </ScrollView>

      <Modal visible={!!picker} animationType="slide" onRequestClose={() => setPicker(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
          <Row style={{ padding: space.lg }}>
            <Pressable onPress={() => setPicker(null)} hitSlop={10}>
              <X size={22} color={colors.text} />
            </Pressable>
            <TextInput autoFocus value={query} onChangeText={setQuery} placeholder={picker === 'from' ? 'Leaving from' : 'Going to'} placeholderTextColor={colors.textFaint} style={styles.search} />
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled">
            {pickerCities.map((c) => (
              <Pressable
                key={c}
                style={styles.cityRow}
                onPress={() => {
                  if (picker === 'from') setFrom(c);
                  else setTo(c);
                  setPicker(null);
                  setQuery('');
                  setError('');
                }}
              >
                <MapPin size={16} color={colors.textMuted} />
                <T>{c}</T>
              </Pressable>
            ))}
            {!pickerCities.length ? <T v="small" center style={{ marginTop: space.lg }}>No matching city on our routes</T> : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
      <DateRangePicker visible={dateOpen} mode="single" months={3} title="Date of journey" initialStart={date} onClose={() => setDateOpen(false)} onConfirm={(d) => setDate(d)} />
      <TaxiTabBar active={"Bus"} />
    </View>
  );
}

const styles = StyleSheet.create({
  city: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  swap: { position: 'absolute', right: space.lg, top: 46, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  search: { flex: 1, marginLeft: space.md, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: colors.text },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.lg, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});

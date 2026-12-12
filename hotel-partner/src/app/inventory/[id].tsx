import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ChevronLeft, ChevronRight, Minus, Plus, Trash2, X } from 'lucide-react-native';
import { Button, Card, Chip, Empty, ErrorView, Field, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import Select from '@/components/Select';
import { useToast } from '@/components/toast';
import { colors, radius, shortDate, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/**
 * Website PartnerInventory: per room type, a month calendar of free units computed
 * from the availability ledger ([start, end) blocks), plus walk-in, OTA and block
 * actions (POST /availability/partner/{walkin,external-booking,block-inventory}).
 */
type Tab = 'walk_in' | 'external' | 'block';
const TABS: { id: Tab; label: string }[] = [
  { id: 'walk_in', label: 'Walk-in' },
  { id: 'external', label: 'OTA booking' },
  { id: 'block', label: 'Block' },
];
const PLATFORMS = ['Airbnb', 'Booking.com', 'Agoda', 'Other'].map((p) => ({ value: p, label: p }));
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const SOURCE_LABEL: Record<string, string> = { platform: 'App booking', walk_in: 'Walk-in', external: 'OTA', manual_block: 'Blocked', block: 'Blocked' };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayStr = (v: any) => {
  const d = new Date(v);
  d.setHours(0, 0, 0, 0);
  return ymd(d);
};
const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
};

export default function Inventory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [sheet, setSheet] = useState<{ start: string } | null>(null);

  const prop = useApi(async () => {
    const res = await req.get(`/properties/${id}`);
    return { property: res?.property || {}, rooms: (res?.roomTypes || []) as any[] };
  }, [id]);
  const room = prop.data?.rooms.find((r) => r._id === roomId) || prop.data?.rooms[0] || null;

  const ledger = useApi(
    async () => {
      const res = await req.get('/availability/partner/ledger', {
        params: { propertyId: id, roomTypeId: room!._id, startDate: month.toISOString(), limit: 500 },
      });
      return (res?.entries || []) as any[];
    },
    [id, room?._id, month.getTime()],
    { enabled: !!room },
  );

  const year = month.getFullYear();
  const m = month.getMonth();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const firstDow = new Date(year, m, 1).getDay();
  const total = Number(room?.totalInventory || 0);

  const free = useMemo(() => {
    const map: Record<number, number> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const cur = ymd(new Date(year, m, d));
      let used = 0;
      for (const e of ledger.data || []) {
        if (!e.startDate || !e.endDate) continue;
        if (cur >= dayStr(e.startDate) && cur < dayStr(e.endDate)) used += Number(e.units || 0);
      }
      map[d] = Math.max(0, total - used);
    }
    return map;
  }, [ledger.data, daysInMonth, year, m, total]);

  const monthEntries = (ledger.data || []).filter((e) => {
    const s = dayStr(e.startDate);
    const z = dayStr(e.endDate);
    const first = ymd(new Date(year, m, 1));
    const last = ymd(new Date(year, m + 1, 1));
    return s < last && z > first;
  });

  const removeEntry = (e: any) =>
    Alert.alert('Remove this entry?', 'The units become available again on those dates.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete(`/availability/partner/ledger/${e._id}`);
            toast('Entry removed', 'success');
            ledger.refresh();
          } catch (err) {
            toast(errorMessage(err, 'Could not remove entry'), 'error');
          }
        },
      },
    ]);

  if (prop.loading && !prop.data) return <Loading />;
  if (prop.error || !prop.data) return <ErrorView message={prop.error || 'Property not found'} onRetry={prop.reload} />;
  const today = ymd(new Date());

  return (
    <>
      <Header title="Inventory" subtitle={prop.data.property.propertyName} />
      {!prop.data.rooms.length ? (
        <Empty title="No room types" message="Add room types to this property to manage inventory." />
      ) : (
        <Screen refreshing={ledger.refreshing} onRefresh={ledger.refresh} footer={<Button title="Add walk-in / block" icon={<Plus size={16} color={colors.white} />} onPress={() => setSheet({ start: today })} />}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {prop.data.rooms.map((r) => (
              <Chip key={r._id} label={`${r.name} · ${r.totalInventory ?? 0}`} active={room?._id === r._id} onPress={() => setRoomId(r._id)} />
            ))}
          </ScrollView>

          <Card style={{ marginTop: space.lg, padding: space.md }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
              <Pressable onPress={() => setMonth(new Date(year, m - 1, 1))} hitSlop={10} style={styles.nav} accessibilityLabel="Previous month">
                <ChevronLeft size={18} color={colors.primary} />
              </Pressable>
              <T v="h3">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</T>
              <Pressable onPress={() => setMonth(new Date(year, m + 1, 1))} hitSlop={10} style={styles.nav} accessibilityLabel="Next month">
                <ChevronRight size={18} color={colors.primary} />
              </Pressable>
            </Row>
            <View style={styles.grid}>
              {WEEK.map((w, i) => (
                <View key={`${w}-${i}`} style={styles.cell}>
                  <T v="tiny" bold>{w}</T>
                </View>
              ))}
              {Array.from({ length: firstDow }).map((_, i) => (
                <View key={`e${i}`} style={styles.cell} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const d = i + 1;
                const date = ymd(new Date(year, m, d));
                const n = ledger.loading ? undefined : free[d];
                const soldOut = n === 0;
                const low = n !== undefined && n > 0 && n <= 2;
                const past = date < today;
                return (
                  <Pressable key={d} onPress={() => !past && setSheet({ start: date })} style={styles.cell}>
                    <View style={[styles.day, soldOut && { backgroundColor: colors.dangerSoft }, low && { backgroundColor: colors.warningSoft }, date === today && { borderColor: colors.primary, borderWidth: 1.5 }, past && { opacity: 0.4 }]}>
                      <T v="small" bold color={colors.text}>{d}</T>
                      <T v="tiny" bold color={soldOut ? colors.danger : low ? colors.warning : colors.success}>
                        {n === undefined ? '–' : soldOut ? 'Full' : n}
                      </T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Row gap={space.md} style={{ marginTop: space.md, justifyContent: 'center' }}>
              <T v="tiny" color={colors.success}>● free units</T>
              <T v="tiny" color={colors.warning}>● 1–2 left</T>
              <T v="tiny" color={colors.danger}>● sold out</T>
            </Row>
          </Card>

          <SectionTitle title="This month's entries" />
          {monthEntries.length ? (
            <Card padded={false}>
              {monthEntries.map((e, i) => (
                <Row key={e._id} style={[styles.entry, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <T bold>{SOURCE_LABEL[e.source] || e.source} · {e.units} unit{e.units > 1 ? 's' : ''}</T>
                    <T v="tiny">{shortDate(e.startDate)} → {shortDate(e.endDate)}{e.platform ? ` · ${e.platform}` : ''}{e.referenceNo ? ` #${e.referenceNo}` : ''}</T>
                    {e.notes ? <T v="tiny">{e.notes}</T> : null}
                  </View>
                  {e.source !== 'platform' ? (
                    <Pressable onPress={() => removeEntry(e)} hitSlop={8} style={{ padding: 6 }} accessibilityLabel="Remove entry">
                      <Trash2 size={16} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </Row>
              ))}
            </Card>
          ) : (
            <Card><T v="small">No walk-ins, OTA bookings or blocks this month.</T></Card>
          )}
        </Screen>
      )}
      {sheet && room ? (
        <ActionSheet
          propertyId={String(id)}
          room={room}
          start={sheet.start}
          onClose={() => setSheet(null)}
          onDone={() => {
            setSheet(null);
            toast('Inventory updated successfully!', 'success');
            ledger.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function ActionSheet({ propertyId, room, start, onClose, onDone }: { propertyId: string; room: any; start: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('walk_in');
  const [startDate, setStartDate] = useState(start);
  const [nightsN, setNights] = useState(1);
  const [units, setUnits] = useState(1);
  const [platform, setPlatform] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const max = Math.max(1, Number(room.totalInventory || 1));
  const endDate = addDays(startDate, nightsN);

  const submit = async () => {
    if (tab === 'external' && !platform) return toast('Select the platform', 'error');
    setBusy(true);
    try {
      const body: any = { propertyId, roomTypeId: room._id, startDate, endDate, units };
      if (tab === 'walk_in') await req.post('/availability/partner/walkin', body);
      else if (tab === 'external') await req.post('/availability/partner/external-booking', { ...body, platform, referenceNo });
      else await req.post('/availability/partner/block-inventory', { ...body, notes });
      onDone();
    } catch (e) {
      toast(errorMessage(e, 'Operation failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const Stepper = ({ label, value, onChange, min = 1, top }: { label: string; value: number; onChange: (n: number) => void; min?: number; top: number }) => (
    <View style={{ flex: 1 }}>
      <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>{label}</T>
      <Row style={styles.stepper}>
        <Pressable onPress={() => onChange(Math.max(min, value - 1))} hitSlop={8} style={styles.stepBtn}><Minus size={16} color={colors.primary} /></Pressable>
        <T bold style={{ flex: 1, textAlign: 'center' }}>{value}</T>
        <Pressable onPress={() => onChange(Math.min(top, value + 1))} hitSlop={8} style={styles.stepBtn}><Plus size={16} color={colors.primary} /></Pressable>
      </Row>
    </View>
  );

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={styles.sheet}>
          <Row style={{ marginBottom: space.md }}>
            <T v="h3" style={{ flex: 1 }}>{room.name}</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><X size={20} color={colors.textMuted} /></Pressable>
          </Row>
          <Row gap={space.sm} style={{ marginBottom: space.lg }}>
            {TABS.map((t) => (
              <Chip key={t.id} label={t.label} active={tab === t.id} onPress={() => setTab(t.id)} />
            ))}
          </Row>
          <Row gap={space.md} style={{ marginBottom: space.md }}>
            <View style={{ flex: 1 }}>
              <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>From</T>
              <Row style={styles.stepper}>
                <Pressable onPress={() => setStartDate(addDays(startDate, -1))} hitSlop={8} style={styles.stepBtn}><ChevronLeft size={16} color={colors.primary} /></Pressable>
                <T bold style={{ flex: 1, textAlign: 'center' }}>{shortDate(startDate + 'T00:00:00')}</T>
                <Pressable onPress={() => setStartDate(addDays(startDate, 1))} hitSlop={8} style={styles.stepBtn}><ChevronRight size={16} color={colors.primary} /></Pressable>
              </Row>
            </View>
          </Row>
          <Row gap={space.md} style={{ marginBottom: space.sm }}>
            <Stepper label="Nights" value={nightsN} onChange={setNights} top={60} />
            <Stepper label="Units" value={units} onChange={setUnits} top={max} />
          </Row>
          <T v="tiny" style={{ marginBottom: space.md }}>Until {shortDate(endDate + 'T00:00:00')} (check-out day stays free)</T>
          {tab === 'external' ? (
            <>
              <Select label="Platform" value={platform} options={PLATFORMS} onChange={setPlatform} placeholder="Select platform" />
              <Field label="Reference no." value={referenceNo} onChangeText={setReferenceNo} placeholder="e.g. #AB12345" />
            </>
          ) : null}
          {tab === 'block' ? <Field label="Reason" value={notes} onChangeText={setNotes} placeholder="e.g. Maintenance, Painting, Personal use..." /> : null}
          <Button title={tab === 'block' ? 'Block dates' : tab === 'external' ? 'Add OTA booking' : 'Add walk-in'} onPress={submit} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  nav: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, padding: 2, alignItems: 'center' },
  day: { width: '100%', aspectRatio: 0.85, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  entry: { padding: space.md, gap: space.sm },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: 36 },
  stepper: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 6 },
  stepBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

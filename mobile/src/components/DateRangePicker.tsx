import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Button, Row, T } from './ui';
import { colors, radius, space } from '@/theme';
import { prettyDate, ymd } from '@/lib/hotelPricing';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const monthsFrom = (start: Date, count: number) =>
  Array.from({ length: count }).map((_, i) => new Date(start.getFullYear(), start.getMonth() + i, 1));

/** Full-screen calendar. mode 'range' picks check-in/out, 'single' one date. */
export default function DateRangePicker({
  visible,
  onClose,
  onConfirm,
  initialStart,
  initialEnd,
  mode = 'range',
  title,
  minDate,
  months = 12,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (start: string, end: string) => void;
  initialStart?: string;
  initialEnd?: string;
  mode?: 'range' | 'single';
  title?: string;
  minDate?: Date;
  months?: number;
}) {
  const today = useMemo(() => {
    const d = minDate ? new Date(minDate) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, [minDate]);
  const [start, setStart] = useState(initialStart || '');
  const [end, setEnd] = useState(initialEnd || '');

  const onDay = (key: string) => {
    if (mode === 'single') {
      setStart(key);
      setEnd('');
      return;
    }
    if (!start || (start && end) || key <= start) {
      setStart(key);
      setEnd('');
    } else setEnd(key);
  };

  const ready = mode === 'single' ? !!start : !!start && !!end;
  const nights = start && end ? Math.round((+new Date(end) - +new Date(start)) / 86400000) : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
        <Row style={styles.top}>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={22} color={colors.text} />
          </Pressable>
          <T v="h3">{title || (mode === 'range' ? 'Select dates' : 'Select date')}</T>
          <View style={{ width: 22 }} />
        </Row>
        {mode === 'range' ? (
          <Row style={styles.summary}>
            <View style={{ flex: 1 }}>
              <T v="tiny">CHECK-IN</T>
              <T bold>{start ? prettyDate(start, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Select'}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T v="tiny">CHECK-OUT</T>
              <T bold>{end ? prettyDate(end, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Select'}</T>
            </View>
            {nights ? <T v="small" bold color={colors.primary}>{nights} night{nights > 1 ? 's' : ''}</T> : null}
          </Row>
        ) : null}
        <Row style={styles.week}>
          {WEEK.map((d, i) => (
            <Text key={i} style={styles.weekDay}>
              {d}
            </Text>
          ))}
        </Row>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          {monthsFrom(today, months).map((m) => {
            const first = m.getDay();
            const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
            const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
            return (
              <View key={m.toISOString()} style={{ paddingHorizontal: space.md, marginTop: space.lg }}>
                <T v="h3" style={{ marginBottom: space.sm, marginLeft: 6 }}>
                  {m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                </T>
                <View style={styles.grid}>
                  {cells.map((day, i) => {
                    if (!day) return <View key={i} style={styles.cell} />;
                    const date = new Date(m.getFullYear(), m.getMonth(), day);
                    const key = ymd(date);
                    const past = date < today;
                    const isStart = key === start;
                    const isEnd = key === end;
                    const inRange = start && end && key > start && key < end;
                    return (
                      <Pressable key={i} disabled={past} onPress={() => onDay(key)} style={[styles.cell, inRange && styles.inRange]}>
                        <View style={[styles.dayDot, (isStart || isEnd) && styles.selected]}>
                          <Text style={[styles.dayText, past && { color: colors.textFaint }, (isStart || isEnd) && { color: colors.white, fontWeight: '800' }]}>
                            {day}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
        <View style={styles.footer}>
          <Button
            title={ready ? 'Confirm' : mode === 'range' ? (start ? 'Select check-out' : 'Select check-in') : 'Select a date'}
            disabled={!ready}
            onPress={() => {
              onConfirm(start, end);
              onClose();
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: { justifyContent: 'space-between', padding: space.lg },
  summary: { paddingHorizontal: space.lg, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  week: { paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: colors.bg },
  weekDay: { flex: 1, textAlign: 'center', color: colors.textMuted, fontWeight: '700', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  inRange: { backgroundColor: colors.primarySoft },
  dayDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.primary },
  dayText: { fontSize: 15, color: colors.text },
  footer: { padding: space.lg, borderTopWidth: 1, borderTopColor: colors.border },
});

export { radius };

import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { T } from './ui';
import Select from './Select';
import { colors, radius, space } from '@/theme';
import { useBusDesk, ymd } from '@/lib/busDesk';

/** Schedule select + 3-week date strip used by the desk and bookings tabs. */
export default function BusPicker() {
  const { schedules, scheduleId, setScheduleId, date, setDate } = useBusDesk();
  const days = useMemo(() => Array.from({ length: 21 }, (_, i) => new Date(Date.now() + i * 86400000)), []);
  const schedule = schedules.find((s) => s.id === scheduleId);
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <View style={{ gap: space.sm }}>
      {schedules.length > 1 ? (
        <Select value={scheduleId} options={schedules.map((s) => ({ value: s.id, label: `${s.label || 'Run'} • ${s.departureTime || ''}` }))} onChange={setScheduleId} />
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {days.map((d) => {
          const v = ymd(d);
          const on = v === date;
          const runs = !schedule?.activeDays?.length || schedule.activeDays.includes(labels[d.getDay()]);
          return (
            <Pressable key={v} onPress={() => setDate(v)} style={{ width: 52, paddingVertical: 8, alignItems: 'center', borderRadius: radius.md, backgroundColor: on ? colors.primary : colors.card, borderWidth: 1, borderColor: on ? colors.primary : colors.border, opacity: runs ? 1 : 0.45 }}>
              <T v="tiny" color={on ? colors.accent : colors.textMuted}>
                {labels[d.getDay()]}
              </T>
              <T bold color={on ? colors.white : colors.text}>
                {d.getDate()}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

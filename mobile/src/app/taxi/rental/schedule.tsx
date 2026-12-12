import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, Clock } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import { Button, Card, Divider, Header, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { prettyDate, ymd } from '@/lib/hotelPricing';
import { getRental, rentalCost, setRental } from '@/lib/taxi/rentalStore';
import { colors, radius, rupees, space } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const TIMES = Array.from({ length: 33 }, (_, i) => {
  const mins = 6 * 60 + i * 30; // 06:00 .. 22:00
  return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
});
const label12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
};

export default function RentalSchedule() {
  const flow = getRental();
  const v = flow.vehicle;
  const pkg = flow.selectedPackage;
  const start = new Date(Date.now() + 2 * 3600000);
  const firstTime = TIMES.find((t) => t >= `${pad(start.getHours())}:00`) || TIMES[0];
  const included = Math.max(1, Number(pkg?.durationHours || 1));
  const [pDate, setPDate] = useState(ymd(start));
  const [pTime, setPTime] = useState(firstTime);
  const endDefault = new Date(`${ymd(start)}T${firstTime}:00`);
  endDefault.setHours(endDefault.getHours() + included);
  const [rDate, setRDate] = useState(ymd(endDefault));
  const [rTime, setRTime] = useState(`${pad(endDefault.getHours())}:${pad(endDefault.getMinutes())}`);
  const [picker, setPicker] = useState<'p' | 'r' | null>(null);

  if (!v) {
    router.replace('/taxi/rental');
    return null;
  }
  const pickup = `${pDate}T${pTime}`;
  const ret = `${rDate}T${rTime}`;
  const c = rentalCost(pickup, ret, pkg, v, flow.duration || 'Hourly');
  const pastPickup = +new Date(pickup) < Date.now();

  const times = (value: string, set: (t: string) => void) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
      {TIMES.map((t) => (
        <Pressable key={t} onPress={() => set(t)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: value === t ? colors.primary : colors.card, borderWidth: 1, borderColor: value === t ? colors.primary : colors.border }}>
          <T v="small" bold color={value === t ? colors.white : colors.text}>
            {label12(t)}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Pickup & return" subtitle={`${v.name} · ${pkg?.label || `${included} hr package`}`} />
      <Screen
        footer={
          <Button
            title={c.valid && !pastPickup ? `Continue · ${rupees(c.cost)}` : 'Pick a valid time'}
            disabled={!c.valid || pastPickup}
            onPress={() => {
              setRental({ pickup, returnTime: ret, totalCost: c.cost });
              router.push('/taxi/rental/kyc');
            }}
          />
        }
      >
        <SectionTitle title="Pickup" />
        <Pressable onPress={() => setPicker('p')}>
          <Card>
            <Row gap={10}>
              <CalendarDays size={18} color={colors.primary} />
              <T bold>{prettyDate(pDate, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
            </Row>
          </Card>
        </Pressable>
        {times(pTime, setPTime)}

        <SectionTitle title="Return" />
        <Pressable onPress={() => setPicker('r')}>
          <Card>
            <Row gap={10}>
              <CalendarDays size={18} color={colors.primary} />
              <T bold>{prettyDate(rDate, { weekday: 'short', day: 'numeric', month: 'short' })}</T>
            </Row>
          </Card>
        </Pressable>
        {times(rTime, setRTime)}

        <Card style={{ marginTop: space.lg }}>
          <Row gap={8}>
            <Clock size={16} color={colors.primary} />
            <T bold>{c.hours.toFixed(1)} hours</T>
          </Row>
          <Divider />
          {pkg?.price ? <InfoRow label={`${pkg.label || `${included} hr block`}`} value={rupees(pkg.price)} /> : null}
          {c.extraHours > 0 ? <InfoRow label={`${Math.ceil(c.extraHours)} extra hr × ${rupees(c.extraRate)}`} value={rupees(Math.ceil(c.extraHours) * c.extraRate)} /> : null}
          <InfoRow label="Total" value={<T v="h3">{rupees(c.cost)}</T>} />
          {pastPickup ? <T v="small" color={colors.danger}>Pickup time has already passed.</T> : !c.valid ? <T v="small" color={colors.danger}>Return must be after pickup.</T> : null}
        </Card>
      </Screen>
      <DateRangePicker visible={picker === 'p'} mode="single" months={2} title="Pickup date" initialStart={pDate} onClose={() => setPicker(null)} onConfirm={(d) => setPDate(d)} />
      <DateRangePicker visible={picker === 'r'} mode="single" months={2} title="Return date" initialStart={rDate} minDate={new Date(pDate)} onClose={() => setPicker(null)} onConfirm={(d) => setRDate(d)} />
    </View>
  );
}

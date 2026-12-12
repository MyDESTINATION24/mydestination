import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Mail, Phone, User as UserIcon } from 'lucide-react-native';
import RazorpayCheckout, { RazorpayOrder } from '@/components/RazorpayCheckout';
import { Button, Card, Chip, Field, Header, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { getBusFlow, setBusFlow } from '@/lib/taxi/busStore';
import { prettyDate } from '@/lib/hotelPricing';
import { colors, rupees, space } from '@/theme';

export default function BusCheckout() {
  const { user } = useAuth();
  const flow = getBusFlow();
  const bus = flow.bus;
  const seats = flow.selectedSeats || [];
  const [mode, setMode] = useState<'self' | 'other'>('self');
  const [p, setP] = useState({ name: '', age: '', gender: 'Male', phone: '', email: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<RazorpayOrder | null>(null);

  useEffect(() => {
    if (mode === 'self') setP((x) => ({ ...x, name: user?.name || '', phone: user?.phone || '', email: user?.email || '' }));
    else setP({ name: '', age: '', gender: 'Male', phone: '', email: '' });
  }, [mode, user]);

  if (!bus || !seats.length) {
    router.replace('/taxi/bus');
    return null;
  }

  const pay = async () => {
    if (!p.name || !p.age || !p.phone || !p.email) return setError('Please fill in all passenger details.');
    if (!/^\d{1,3}$/.test(p.age)) return setError('Enter a valid age.');
    if (!/^[6-9]\d{9}$/.test(p.phone)) return setError('Enter a valid 10-digit mobile number.');
    setError('');
    setBusy(true);
    try {
      const o = await taxi.busOrder({ busServiceId: bus.busServiceId, scheduleId: bus.scheduleId, travelDate: flow.date, seatIds: seats.map((s) => s.id), passenger: p });
      if (!o?.keyId || !o?.orderId) throw { message: 'Unable to start bus payment' };
      setOrder({ keyId: o.keyId, orderId: o.orderId, amount: o.amount, currency: o.currency, name: bus.operator || 'Bus booking', description: `${flow.fromCity} to ${flow.toCity}`, prefill: { name: p.name, email: p.email, contact: p.phone } });
    } catch (e) {
      setError(errorMessage(e, 'Could not start payment'));
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Passenger & payment" />
      <Screen footer={<Button title={`Pay ${rupees(flow.totalFare)}`} loading={busy} onPress={pay} style={{ backgroundColor: '#C2410C', borderColor: '#C2410C' }} />}>
        <Card>
          <T bold>{bus.operator || bus.busName}</T>
          <T v="small">
            {flow.fromCity} → {flow.toCity} · {prettyDate(flow.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {bus.departure}
          </T>
          <InfoRow label="Seats" value={seats.map((s) => s.label).join(', ')} />
          <InfoRow label="Total" value={<T v="h3">{rupees(flow.totalFare)}</T>} />
        </Card>

        <SectionTitle title="Who is travelling?" />
        <Row style={{ marginBottom: space.md }}>
          <Chip label="Myself" active={mode === 'self'} onPress={() => setMode('self')} />
          <Chip label="Someone else" active={mode === 'other'} onPress={() => setMode('other')} />
        </Row>
        <Field label="Full name" value={p.name} onChangeText={(v) => setP((x) => ({ ...x, name: v }))} left={<UserIcon size={18} color={colors.textMuted} />} />
        <Row>
          <Field style={{ flex: 1 }} label="Age" keyboardType="number-pad" value={p.age} onChangeText={(v) => setP((x) => ({ ...x, age: v.replace(/\D/g, '').slice(0, 3) }))} />
          <View style={{ flex: 2 }}>
            <T v="small" bold style={{ marginBottom: 6 }}>
              Gender
            </T>
            <Row>
              {['Male', 'Female', 'Other'].map((g) => (
                <Chip key={g} label={g} active={p.gender === g} onPress={() => setP((x) => ({ ...x, gender: g }))} />
              ))}
            </Row>
          </View>
        </Row>
        <Field label="Mobile" keyboardType="number-pad" value={p.phone} onChangeText={(v) => setP((x) => ({ ...x, phone: v.replace(/\D/g, '').slice(0, 10) }))} left={<Phone size={18} color={colors.textMuted} />} />
        <Field label="Email (for your ticket)" keyboardType="email-address" autoCapitalize="none" value={p.email} onChangeText={(v) => setP((x) => ({ ...x, email: v }))} left={<Mail size={18} color={colors.textMuted} />} />
        {error ? <T color={colors.danger}>{error}</T> : null}
      </Screen>
      <RazorpayCheckout
        order={order}
        onDismiss={() => {
          setOrder(null);
          setBusy(false);
        }}
        onFailure={(m) => {
          setOrder(null);
          setBusy(false);
          setError(m);
        }}
        onSuccess={async (r) => {
          setOrder(null);
          try {
            const booking = await taxi.busVerify(r);
            setBusFlow({ booking });
            router.replace('/taxi/bus/confirm');
          } catch (e) {
            setError(errorMessage(e, 'Payment verification failed'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

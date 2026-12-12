import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Plus, Trash2 } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import RazorpayCheckout from '@/components/RazorpayCheckout';
import { Button, Card, Chip, ErrorView, Field, Header, InfoRow, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { prettyDate } from '@/lib/hotelPricing';
import { taxi } from '@/lib/taxi/api';
import { useGatewayCheckout } from '@/lib/taxi/gatewayCheckout';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

export default function TourBooking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const q = useApi(() => taxi.tour(String(id)), [id]);
  const pay = useGatewayCheckout();
  const [date, setDate] = useState('');
  const [dateOpen, setDateOpen] = useState(false);
  const [contact, setContact] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '' });
  const [names, setNames] = useState<string[]>([user?.name || '']);
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState<'reserve' | 'online'>('reserve');
  const [busy, setBusy] = useState(false);
  const t = q.data;

  const invoice = useMemo(() => {
    if (!t) return { subtotal: 0, tax: 0, total: 0 };
    const days = Number(t.durationDays) || 1;
    const subtotal = t.priceType === 'per_day' ? Number(t.price || 0) * days * names.length : Number(t.price || 0) * names.length;
    const tax = Math.round(subtotal * 0.05);
    return { subtotal, tax, total: subtotal + tax };
  }, [t, names.length]);

  if (q.loading) return <Loading />;
  if (q.error || !t)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Book package" />
        <ErrorView message={q.error || 'Package not found'} onRetry={q.reload} />
      </View>
    );

  const trek = t.category === 'trek';
  const submit = async () => {
    if (!date) return toast('Please select a travel date', 'error');
    if (!contact.name.trim()) return toast('Please enter the contact name', 'error');
    const cleaned = names.map((n) => n.trim()).filter(Boolean);
    if (!cleaned.length) return toast('Add at least one traveller name', 'error');
    const payload = {
      tourId: t.id || t._id,
      customerName: contact.name.trim(),
      customerPhone: contact.phone,
      customerEmail: contact.email,
      numberOfPassengers: names.length,
      travelDate: date,
      notes,
      passengerNames: cleaned,
    };
    setBusy(true);
    try {
      if (method === 'reserve') {
        const res = await taxi.bookTour({ ...payload, paymentMethod: 'reserve' });
        toast(trek ? 'Trek reserved!' : 'Yatra reservation confirmed!', 'success');
        router.replace(`/taxi/tours/confirmation/${res?.id || res?._id}`);
        return;
      }
      const r = await pay.start({
        kind: 'taxi_tours',
        createOrder: () => taxi.tourOrder(payload),
        verifyPath: '/users/tours/bookings/verify',
        verifyBody: payload,
        successRoute: '/taxi/tours/confirmation/:id',
        title: t.name,
        description: `${names.length} traveller${names.length === 1 ? '' : 's'}`,
        prefill: { name: contact.name, email: contact.email, contact: contact.phone },
      });
      if (r.error) toast(r.error, 'error');
    } catch (e) {
      toast(errorMessage(e, 'Failed to register the booking'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={trek ? 'Book trek' : 'Book yatra'} subtitle={t.name} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="h2">{rupees(invoice.total)}</T>
              <T v="tiny">incl. 5% GST · {names.length} traveller{names.length === 1 ? '' : 's'}</T>
            </View>
            <Button title={method === 'online' ? 'Pay & book' : 'Reserve now'} loading={busy} onPress={submit} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Pressable onPress={() => setDateOpen(true)}>
          <Card>
            <Row gap={10}>
              <CalendarDays size={20} color={colors.primary} />
              <View>
                <T v="tiny">DEPARTURE DATE</T>
                <T bold>{date ? prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date'}</T>
              </View>
            </Row>
          </Card>
        </Pressable>

        <SectionTitle title="Contact" />
        <Field placeholder="Full name" value={contact.name} onChangeText={(v) => setContact((c) => ({ ...c, name: v }))} />
        <Field placeholder="Mobile" keyboardType="number-pad" value={contact.phone} onChangeText={(v) => setContact((c) => ({ ...c, phone: v.replace(/\D/g, '').slice(0, 10) }))} />
        <Field placeholder="Email" keyboardType="email-address" autoCapitalize="none" value={contact.email} onChangeText={(v) => setContact((c) => ({ ...c, email: v }))} />

        <SectionTitle title="Travellers" action="Add" onAction={() => setNames((n) => [...n, ''])} />
        {names.map((n, i) => (
          <Row key={i}>
            <Field style={{ flex: 1 }} placeholder={`Traveller ${i + 1} name`} value={n} onChangeText={(v) => setNames((list) => list.map((x, j) => (j === i ? v : x)))} />
            {names.length > 1 ? (
              <Pressable hitSlop={10} onPress={() => setNames((list) => list.filter((_, j) => j !== i))} style={{ marginBottom: space.md }}>
                <Trash2 size={18} color={colors.danger} />
              </Pressable>
            ) : null}
          </Row>
        ))}
        <Button title="Add traveller" variant="ghost" small icon={<Plus size={14} color={colors.primary} />} onPress={() => setNames((n) => [...n, ''])} />

        <SectionTitle title="Notes (optional)" />
        <Field placeholder="Dietary needs, pickup preference…" value={notes} onChangeText={setNotes} multiline />

        <SectionTitle title="Payment" />
        <Row>
          <Chip label="Pay later (reserve)" active={method === 'reserve'} onPress={() => setMethod('reserve')} />
          <Chip label="Pay now" active={method === 'online'} onPress={() => setMethod('online')} />
        </Row>

        <Card style={{ marginTop: space.md }}>
          <InfoRow label={`${rupees(t.price)} × ${names.length}${t.priceType === 'per_day' ? ` × ${t.durationDays || 1} days` : ''}`} value={rupees(invoice.subtotal)} />
          <InfoRow label="GST (5%)" value={rupees(invoice.tax)} />
          <InfoRow label="Total" value={<T v="h3">{rupees(invoice.total)}</T>} />
        </Card>
      </Screen>
      <DateRangePicker visible={dateOpen} mode="single" months={6} title="Departure date" initialStart={date} onClose={() => setDateOpen(false)} onConfirm={(d) => setDate(d)} />
      <RazorpayCheckout
        order={pay.order}
        onDismiss={() => pay.onRzp?.cancel()}
        onFailure={(m) => {
          toast(m, 'error');
          pay.onRzp?.cancel();
        }}
        onSuccess={(r) => pay.onRzp?.ok(r)}
      />
    </View>
  );
}

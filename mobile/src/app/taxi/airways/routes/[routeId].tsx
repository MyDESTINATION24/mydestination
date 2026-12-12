import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CalendarDays, Check } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import RazorpayCheckout from '@/components/RazorpayCheckout';
import Stepper from '@/components/Stepper';
import { Button, Card, ErrorView, Field, Header, Img, InfoRow, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { prettyDate, ymd } from '@/lib/hotelPricing';
import { taxi } from '@/lib/taxi/api';
import { useGatewayCheckout } from '@/lib/taxi/gatewayCheckout';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

export default function AirwaysRouteBooking() {
  const params = useLocalSearchParams<{ routeId: string; travelDate?: string; airwayId?: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const pay = useGatewayCheckout();
  const q = useApi(() => taxi.airwayRoute(String(params.routeId)), [params.routeId]);
  const [airwayId, setAirwayId] = useState(String(params.airwayId || ''));
  const [seats, setSeats] = useState(1);
  const [date, setDate] = useState(String(params.travelDate || ymd(new Date(Date.now() + 86400000))));
  const [dateOpen, setDateOpen] = useState(false);
  const [contact, setContact] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', notes: '' });
  const [names, setNames] = useState<string[]>([user?.name || '']);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNames((cur) => Array.from({ length: seats }, (_, i) => cur[i] ?? (i === 0 ? contact.name : '')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats]);

  const r = q.data;
  if (q.loading) return <Loading />;
  if (q.error || !r)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Helicopter" />
        <ErrorView message={q.error || 'Route not found'} onRetry={q.reload} />
      </View>
    );

  const ways: any[] = Array.isArray(r.airways) && r.airways.length ? r.airways : r.airway ? [r.airway] : [];
  const airway = ways.find((a) => a?.id === airwayId) || ways[0] || r.airway || null;
  const subtotal = Number(airway?.basePrice || r.baseFare || 0) * seats;
  const taxPct = Number(airway?.serviceTaxPercent || r.serviceTaxPercent || 0);
  const tax = (subtotal * taxPct) / 100;
  const total = subtotal + tax;

  const book = async () => {
    if (!date) return toast('Please select a travel date.', 'error');
    if (!contact.name.trim() || !contact.phone.trim()) return toast('Contact name and phone are required.', 'error');
    if (names.some((n) => !n.trim())) return toast('Please enter every passenger name.', 'error');
    const gw = await taxi.paymentGateway().catch(() => null);
    const payload = {
      routeId: r.id,
      selectedAirwayId: airway?.id || airwayId || r.airway?.id || '',
      seatCount: seats,
      customerName: contact.name.trim(),
      customerPhone: contact.phone,
      customerEmail: contact.email,
      passengerNames: names.map((n) => n.trim()),
      notes: contact.notes,
      travelDate: date,
      subtotalFare: subtotal,
      serviceTaxPercent: taxPct,
      serviceTaxAmount: tax,
      totalFare: total,
      paymentMethod: 'online',
      paymentMethodLabel: gw?.activeGateway?.label || 'Online',
      gatewaySlug: gw?.activeGateway?.slug || '',
    };
    setBusy(true);
    const res = await pay.start({
      kind: 'taxi_airways',
      createOrder: () => taxi.airwayOrder(payload),
      verifyPath: '/users/airways/bookings/verify',
      verifyBody: payload,
      successRoute: '/taxi/airways/confirmation/:id',
      title: airway?.airlineName || 'Helicopter booking',
      description: `${seats} seat${seats > 1 ? 's' : ''} · ${r.routeName || ''}`,
      prefill: { name: contact.name, email: contact.email, contact: contact.phone },
    });
    if (res.error) toast(res.error, 'error');
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={r.routeName || 'Helicopter'} subtitle={`${r.originAirport} → ${r.destinationAirport}`} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="h2">{rupees(total)}</T>
              <T v="tiny">
                {seats} seat{seats > 1 ? 's' : ''}
                {taxPct ? ` · incl. ${taxPct}% tax` : ''}
              </T>
            </View>
            <Button title="Pay & book" loading={busy} onPress={book} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Img uri={airway?.image || airway?.gallery?.[0] || r.image} style={{ height: 180, borderRadius: radius.lg }} />

        {ways.length > 1 ? (
          <>
            <SectionTitle title="Choose operator" />
            {ways.map((a) => {
              const on = (airway?.id || '') === a.id;
              return (
                <Pressable key={a.id} onPress={() => setAirwayId(a.id)}>
                  <Card style={{ marginBottom: space.sm, borderWidth: 2, borderColor: on ? colors.primary : 'transparent' }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <View>
                        <T bold>{a.airlineName || a.name || 'Operator'}</T>
                        <T v="tiny">{[a.helicopterModel, a.seatsPerFlight ? `${a.seatsPerFlight} seats` : ''].filter(Boolean).join(' · ')}</T>
                      </View>
                      <Row gap={6}>
                        <T bold>{rupees(a.basePrice)}</T>
                        {on ? <Check size={18} color={colors.primary} /> : null}
                      </Row>
                    </Row>
                  </Card>
                </Pressable>
              );
            })}
          </>
        ) : null}

        <SectionTitle title="Trip" />
        <Card>
          <Pressable onPress={() => setDateOpen(true)}>
            <Row gap={10}>
              <CalendarDays size={18} color={colors.primary} />
              <T bold>{prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</T>
            </Row>
          </Pressable>
          <Stepper label="Seats" value={seats} min={1} max={Number(airway?.seatsPerFlight || 6)} onChange={setSeats} />
          {r.departureTime || r.arrivalTime ? <InfoRow label="Timing" value={`${r.departureTime || '—'} → ${r.arrivalTime || '—'}`} /> : null}
        </Card>

        <SectionTitle title="Contact" />
        <Field placeholder="Full name" value={contact.name} onChangeText={(v) => setContact((c) => ({ ...c, name: v }))} />
        <Field placeholder="Mobile" keyboardType="number-pad" value={contact.phone} onChangeText={(v) => setContact((c) => ({ ...c, phone: v.replace(/\D/g, '').slice(0, 10) }))} />
        <Field placeholder="Email" keyboardType="email-address" autoCapitalize="none" value={contact.email} onChangeText={(v) => setContact((c) => ({ ...c, email: v }))} />

        <SectionTitle title="Passengers" />
        {names.map((n, i) => (
          <Field key={i} placeholder={`Passenger ${i + 1} full name (as on ID)`} value={n} onChangeText={(v) => setNames((list) => list.map((x, j) => (j === i ? v : x)))} />
        ))}
        <Field placeholder="Notes (weight, medical needs…)" value={contact.notes} onChangeText={(v) => setContact((c) => ({ ...c, notes: v }))} multiline />

        <Card>
          <InfoRow label={`${seats} × ${rupees(airway?.basePrice || r.baseFare)}`} value={rupees(subtotal)} />
          {taxPct ? <InfoRow label={`Service tax (${taxPct}%)`} value={rupees(tax)} /> : null}
          <InfoRow label="Total" value={<T v="h3">{rupees(total)}</T>} />
        </Card>
      </Screen>
      <DateRangePicker visible={dateOpen} mode="single" months={6} title="Travel date" initialStart={date} onClose={() => setDateOpen(false)} onConfirm={(d) => setDate(d)} />
      <RazorpayCheckout
        order={pay.order}
        onDismiss={() => pay.onRzp?.cancel()}
        onFailure={(m) => {
          toast(m, 'error');
          pay.onRzp?.cancel();
        }}
        onSuccess={(res) => pay.onRzp?.ok(res)}
      />
    </View>
  );
}

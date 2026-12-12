import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CheckCircle2, Circle, CreditCard, Smartphone, Wallet } from 'lucide-react-native';
import RazorpayCheckout, { RazorpayOrder } from '@/components/RazorpayCheckout';
import { Button, Card, Header, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { getRental, setRental } from '@/lib/taxi/rentalStore';
import { colors, rupees, space } from '@/theme';

const METHODS = [
  { id: 'upi', label: 'UPI', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
  { id: 'wallet', label: 'Wallet', Icon: Wallet },
];
const at = (s?: string) => (s ? new Date(s).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export default function RentalDeposit() {
  const { user } = useAuth();
  const flow = getRental();
  const v = flow.vehicle;
  const [method, setMethod] = useState('upi');
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<RazorpayOrder | null>(null);
  const ref = useMemo(() => `RNT-${Date.now().toString(36).slice(-6).toUpperCase()}`, []);
  const orderRef = useRef('');

  useEffect(() => {
    taxi
      .wallet()
      .then((w) => setBalance(Number((w?.wallet || w)?.balance || 0)))
      .catch(() => setBalance(0));
  }, []);

  if (!v || !flow.pickup) {
    router.replace('/taxi/rental');
    return null;
  }
  const payable = v.advancePayment.enabled ? Number(v.advancePayment.amount || 0) : 0;
  const label = v.advancePayment.label || 'Advance booking payment';

  const save = async (paymentStatus: string, paymentMethod: string, paymentMethodLabel: string, payment: any, bookingReference: string) => {
    const s = flow.serviceLocation;
    const p = flow.selectedPackage;
    const res = await taxi.createRentalBooking({
      bookingReference,
      vehicleTypeId: v.id,
      pickupDateTime: flow.pickup,
      returnDateTime: flow.returnTime,
      totalCost: Number(flow.totalCost || 0),
      payableNow: payable,
      advancePaymentLabel: label,
      paymentStatus,
      paymentMethod,
      paymentMethodLabel,
      payment,
      kycCompleted: true,
      kycDocuments: flow.rentalKyc?.documents || null,
      selectedPackage: p ? { id: p.id || p._id || '', label: p.label || '', durationHours: Number(p.durationHours || 0), price: Number(p.price || 0) } : null,
      serviceLocation: s ? { id: s.id || '', name: s.name || '', address: s.address || '', city: s.city || '', latitude: s.latitude, longitude: s.longitude, distanceKm: s.distanceKm } : null,
    });
    setRental({ bookingRequest: res, paymentStatus, paymentMethod, deposit: payable });
    router.replace({ pathname: '/taxi/rental/confirmed', params: { id: res?.id || res?._id || '' } });
  };

  const pay = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const mLabel = METHODS.find((m) => m.id === method)?.label || 'Online';
      if (payable <= 0) {
        await save('not_required', method, mLabel, { provider: 'manual', status: 'not_required', amount: 0, currency: 'INR' }, ref);
        return;
      }
      if (method === 'wallet') {
        if (Number(balance || 0) < payable) throw { message: 'Not enough wallet balance for this advance payment' };
        const payment = await taxi.rentalAdvanceWallet({ amount: payable, bookingReference: ref, vehicleId: v.id, vehicleName: v.name });
        await save('paid', 'wallet', 'Wallet', payment, ref);
        return;
      }
      const o = await taxi.rentalAdvanceOrder({ amount: payable, vehicleId: v.id, vehicleName: v.name, pickup: flow.pickup, returnTime: flow.returnTime });
      if (!o?.keyId || !o?.orderId) throw { message: 'Unable to start rental payment' };
      orderRef.current = o.bookingReference || '';
      setOrder({ keyId: o.keyId, orderId: o.orderId, amount: o.amount, currency: o.currency, name: v.name, description: label, prefill: { name: user?.name, email: user?.email, contact: user?.phone ? `+91${user.phone}` : '' } });
      return;
    } catch (e) {
      setError(errorMessage(e, 'Unable to save rental booking'));
    }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Confirm rental" subtitle={v.name} />
      <Screen footer={<Button title={payable > 0 ? `Pay ${rupees(payable)} & confirm` : 'Confirm booking'} loading={busy} onPress={pay} />}>
        <Card>
          <InfoRow label="Vehicle" value={v.name} />
          <InfoRow label="Package" value={flow.selectedPackage?.label || '—'} />
          <InfoRow label="Pickup hub" value={flow.serviceLocation?.name || '—'} />
          <InfoRow label="Pickup" value={at(flow.pickup)} />
          <InfoRow label="Return" value={at(flow.returnTime)} />
          <InfoRow label="Rental total" value={rupees(flow.totalCost)} />
          <InfoRow label={label} value={<T v="h3">{rupees(payable)}</T>} />
          {payable > 0 ? <T v="tiny">Pay the rest at the hub when you pick up the vehicle.{v.advancePayment.notes ? ` ${v.advancePayment.notes}` : ''}</T> : <T v="tiny">No advance needed. Pay at the hub.</T>}
        </Card>
        {payable > 0 ? (
          <>
            <SectionTitle title="Pay with" />
            {METHODS.map((m) => (
              <Pressable key={m.id} onPress={() => setMethod(m.id)}>
                <Card style={{ marginBottom: space.sm, borderWidth: 1.5, borderColor: method === m.id ? colors.primary : 'transparent' }}>
                  <Row>
                    <m.Icon size={20} color={method === m.id ? colors.primary : colors.textMuted} />
                    <T bold style={{ flex: 1 }}>
                      {m.label}
                      {m.id === 'wallet' && balance !== null ? `  ·  ${rupees(balance)}` : ''}
                    </T>
                    {method === m.id ? <CheckCircle2 size={20} color={colors.primary} /> : <Circle size={20} color={colors.border} />}
                  </Row>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}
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
            const payment = await taxi.rentalAdvanceVerify(r);
            await save('paid', method, METHODS.find((m) => m.id === method)?.label || 'Online', payment, orderRef.current || payment?.bookingReference || '');
          } catch (e) {
            setError(errorMessage(e, 'Payment verification failed'));
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

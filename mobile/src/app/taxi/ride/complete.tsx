import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Banknote, CheckCircle2, CreditCard, MapPin, Star, Wallet } from 'lucide-react-native';
import RazorpayCheckout, { RazorpayOrder } from '@/components/RazorpayCheckout';
import { Button, Card, Divider, Img, InfoRow, Loading, Row, Screen, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { normalizeDriver } from '@/lib/taxi/driver';
import { clearCurrentRide, CurrentRide, getCurrentRide } from '@/lib/taxi/store';
import { colors, radius, space } from '@/theme';

const TIP_OPTIONS = [0, 20, 50, 100];
const PAID = new Set(['paid', 'captured', 'completed']);
const isPaid = (c: any) => Boolean(c?.paidAt) || PAID.has(String(c?.status || '').trim().toLowerCase());
const choiceOf = (v = '') => {
  const s = String(v).toLowerCase();
  if (s.includes('wallet')) return 'wallet';
  if (s.includes('cash') || s.includes('cod')) return 'cash';
  return 'online';
};

export default function RideComplete() {
  const { user } = useAuth();
  const [ride, setRide] = useState<CurrentRide | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [tip, setTip] = useState(0);
  const [method, setMethod] = useState<'cash' | 'online' | 'wallet'>('cash');
  const [tips, setTips] = useState({ enable_tips: '1', min_tip_amount: '10' });
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [collection, setCollection] = useState<any>(null);
  const [status, setStatus] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<RazorpayOrder | null>(null);

  useEffect(() => {
    (async () => {
      const r = await getCurrentRide();
      setRide(r);
      setLoaded(true);
      if (!r?.rideId) return;
      setMethod(choiceOf(r.paymentMethod));
      setCollection(r.driverPaymentCollection || null);
      setStatus(String(r.liveStatus || r.status || '').toLowerCase());
      const [fresh, t] = await Promise.all([taxi.ride(r.rideId).catch(() => null), taxi.tipSettings().catch(() => null)]);
      if (t) setTips((cur) => ({ ...cur, ...(t.settings || t) }));
      if (fresh) {
        setStatus(String(fresh.liveStatus || fresh.status || '').toLowerCase());
        if (fresh.driverPaymentCollection) setCollection(fresh.driverPaymentCollection);
        if (fresh.feedback?.submittedAt) {
          setRating(Number(fresh.feedback.rating || 0));
          setComment(fresh.feedback.comment || '');
          setTip(Number(fresh.feedback.tipAmount || 0));
          setSubmitted(true);
        }
        setRide((cur) => (cur ? { ...cur, fare: fresh.fare || cur.fare, driver: fresh.driver ? { ...cur.driver, ...fresh.driver } : cur.driver } : cur));
      }
    })();
  }, []);

  // Wait for the driver to finalise the trip, then unlock rating/payment.
  useEffect(() => {
    if (!ride?.rideId || ['completed', 'delivered'].includes(status) || submitted) return;
    const id = setInterval(async () => {
      const fresh = await taxi.ride(ride.rideId).catch(() => null);
      if (fresh) {
        setStatus(String(fresh.liveStatus || fresh.status || '').toLowerCase());
        if (fresh.driverPaymentCollection) setCollection(fresh.driverPaymentCollection);
      }
    }, 5000);
    return () => clearInterval(id);
  }, [ride?.rideId, status, submitted]);

  useEffect(() => {
    if (method !== 'wallet') return;
    taxi
      .wallet()
      .then((w) => setWalletBalance(Number((w?.wallet || w)?.balance || 0)))
      .catch(() => setWalletBalance(0));
  }, [method]);

  const tipsOn = String(tips.enable_tips || '1') === '1';
  const minTip = Number(tips.min_tip_amount || 0);
  const tipOptions = useMemo(() => (tipsOn ? [...new Set([0, minTip, ...TIP_OPTIONS].filter((a) => Number.isFinite(a) && a >= 0))].sort((a, b) => a - b) : [0]), [tipsOn, minTip]);

  if (!loaded) return <Loading />;
  if (!ride?.rideId) {
    return (
      <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        <T v="h2">No trip to rate</T>
        <Button title="Back to cabs" onPress={() => router.replace('/taxi')} />
      </Screen>
    );
  }

  const d = normalizeDriver(ride.driver || {});
  const fare = Number(ride.fare || 0);
  const dueFare = isPaid(collection) ? 0 : fare;
  const payableNow = dueFare + Number(tip || 0);
  const finalized = ['completed', 'delivered'].includes(status) || submitted;

  const done = (res: any) => {
    if (res?.driverPaymentCollection) setCollection(res.driverPaymentCollection);
    setSubmitted(true);
    clearCurrentRide();
  };

  const submit = async () => {
    setError('');
    if (rating < 1) return setError('Please rate your driver.');
    if (!tipsOn && tip > 0) return setError('Tips are disabled right now.');
    if (tipsOn && tip > 0 && minTip > 0 && tip < minTip) return setError(`Minimum tip amount is ₹${minTip}.`);
    setBusy(true);
    try {
      if (payableNow > 0 && method === 'online') {
        const o = await taxi.completePaymentOrder(ride.rideId, { rating, comment, tipAmount: tip || 0 });
        if (!o?.keyId || !o?.orderId) throw { message: 'Unable to start ride payment' };
        setOrder({
          keyId: o.keyId,
          orderId: o.orderId,
          amount: o.amount,
          currency: o.currency,
          description: `Ride payment for ${d.name}`,
          prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone ? `+91${user.phone}` : '' },
        });
        return;
      }
      if (payableNow > 0 && method === 'wallet') {
        done(await taxi.completePaymentWallet(ride.rideId, { rating, comment, tipAmount: tip || 0 }));
      } else {
        done(await taxi.feedback(ride.rideId, { rating, comment, tipAmount: 0 }));
      }
    } catch (e) {
      setError(errorMessage(e, 'Could not submit feedback right now.'));
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: space.xxl }}>
        <CheckCircle2 size={72} color={colors.success} />
        <T v="h1" center>
          Thanks for riding!
        </T>
        <T center color={colors.textMuted}>
          Your feedback for {d.name} has been saved.
          {tip ? ` You tipped ₹${tip}.` : ''}
        </T>
        <Button title="Back to cabs" style={{ alignSelf: 'stretch', marginTop: space.xl }} onPress={() => router.replace('/taxi')} />
        <Button title="View trip history" variant="outline" style={{ alignSelf: 'stretch' }} onPress={() => router.replace('/taxi/activity')} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', gap: 6, marginVertical: space.lg }}>
          <CheckCircle2 size={56} color={colors.success} />
          <T v="h1" center>
            {finalized ? 'You have arrived' : 'Almost there'}
          </T>
          {!finalized ? (
            <T v="small" center>
              The driver has marked arrival. Rating and payment unlock as soon as the trip is finalised.
            </T>
          ) : null}
        </View>

        <Card>
          <Row gap={12}>
            <Img uri={d.profileImage} style={{ width: 52, height: 52, borderRadius: 26 }} />
            <View style={{ flex: 1 }}>
              <T bold>{d.name}</T>
              <T v="small">
                {d.vehicle} · {d.plate}
              </T>
            </View>
          </Row>
          <Divider />
          <Row gap={8} style={{ alignItems: 'flex-start' }}>
            <MapPin size={15} color={colors.success} />
            <T v="small" style={{ flex: 1 }}>
              {ride.pickup}
            </T>
          </Row>
          <Row gap={8} style={{ alignItems: 'flex-start', marginTop: 6 }}>
            <MapPin size={15} color={colors.danger} />
            <T v="small" style={{ flex: 1 }}>
              {ride.drop}
            </T>
          </Row>
          <Divider />
          <InfoRow label="Trip fare" value={`₹${Math.round(fare)}`} />
          {tip ? <InfoRow label="Tip" value={`₹${tip}`} /> : null}
          {isPaid(collection) ? <InfoRow label="Fare paid" value={<T bold color={colors.success}>Paid</T>} /> : null}
          <InfoRow label="Pay now" value={<T v="h3">₹{Math.round(payableNow)}</T>} />
        </Card>

        <T v="h3" style={{ marginTop: space.xl }}>
          Rate your captain
        </T>
        <Row style={{ justifyContent: 'center', gap: 10, marginVertical: space.md }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} disabled={!finalized} onPress={() => setRating(n)} hitSlop={6}>
              <Star size={38} color={colors.accent} fill={n <= rating ? colors.accent : 'transparent'} />
            </Pressable>
          ))}
        </Row>
        <TextInput
          value={comment}
          onChangeText={setComment}
          editable={finalized}
          placeholder="Tell us about your trip (optional)"
          placeholderTextColor={colors.textFaint}
          multiline
          style={styles.comment}
        />

        <T v="h3" style={{ marginTop: space.lg }}>
          {tipsOn ? 'Tip your driver' : 'Driver tips disabled'}
        </T>
        {tipsOn ? (
          <Row style={{ marginTop: space.sm, flexWrap: 'wrap' }}>
            {tipOptions.map((a) => (
              <Pressable key={a} disabled={!finalized} onPress={() => setTip(a)} style={[styles.tip, tip === a && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <T bold color={tip === a ? colors.white : colors.text}>
                  {a ? `₹${a}` : 'No tip'}
                </T>
              </Pressable>
            ))}
          </Row>
        ) : null}

        {payableNow > 0 ? (
          <>
            <T v="h3" style={{ marginTop: space.lg }}>
              Pay with
            </T>
            {[
              { id: 'cash', label: 'Cash', sub: 'Pay the driver directly', Icon: Banknote },
              { id: 'online', label: 'Online', sub: 'UPI, cards, net banking', Icon: CreditCard },
              { id: 'wallet', label: 'Wallet', sub: walletBalance !== null && method === 'wallet' ? `Balance ₹${Math.round(walletBalance)}` : 'Use in-app wallet balance', Icon: Wallet },
            ].map((o) => (
              <Pressable key={o.id} onPress={() => setMethod(o.id as any)} style={[styles.pay, method === o.id && { borderColor: colors.primary }]}>
                <o.Icon size={20} color={method === o.id ? colors.primary : colors.textMuted} />
                <View style={{ flex: 1 }}>
                  <T bold>{o.label}</T>
                  <T v="tiny">{o.sub}</T>
                </View>
              </Pressable>
            ))}
          </>
        ) : null}

        {error ? (
          <T color={colors.danger} style={{ marginTop: space.md }}>
            {error}
          </T>
        ) : null}
        <Button
          title={!finalized ? 'Waiting for the driver…' : payableNow > 0 && method !== 'cash' ? `Pay ₹${Math.round(payableNow)} & submit` : 'Submit rating'}
          disabled={!finalized}
          loading={busy}
          style={{ marginTop: space.xl }}
          onPress={submit}
        />
        <Button
          title="Skip for now"
          variant="ghost"
          onPress={async () => {
            await clearCurrentRide();
            router.replace('/taxi');
          }}
        />
      </Screen>
      <RazorpayCheckout
        order={order}
        onDismiss={() => {
          setOrder(null);
          setBusy(false);
          setError('Ride payment was cancelled');
        }}
        onFailure={(m) => {
          setOrder(null);
          setBusy(false);
          setError(m);
        }}
        onSuccess={async (r) => {
          setOrder(null);
          try {
            done(await taxi.completePaymentVerify(ride.rideId, { ...r, rating, comment, tipAmount: tip || 0 }));
          } catch (e) {
            setError(errorMessage(e, 'Ride payment verification failed'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  comment: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, minHeight: 80, textAlignVertical: 'top', fontSize: 15, color: colors.text },
  tip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, marginRight: 8, marginBottom: 8 },
  pay: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, marginTop: 8 },
});

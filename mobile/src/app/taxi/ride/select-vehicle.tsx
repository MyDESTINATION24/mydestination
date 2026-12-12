import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Banknote, CalendarClock, Check, CreditCard, TicketPercent, Users, X, Zap } from 'lucide-react-native';
import TaxiMap from '@/components/taxi/TaxiMap';
import DateRangePicker from '@/components/DateRangePicker';
import { Badge, Button, Chip, Img, Row, T } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { formatDistance, toLatLng } from '@/lib/taxi/geo';
import {
  alignBidToStep,
  Availability,
  availabilityBadge,
  clampPct,
  DEFAULT_AVAILABILITY,
  estimateFare,
  findBestPricingRule,
  formatAvailability,
  formatPromoSummary,
  getSetPriceRows,
  getVehicleTypes,
  normalizeAllowedPaymentMethods,
  normalizeVehicleType,
  PAYMENT_OPTIONS,
  posInt,
  resolveTransportType,
  unwrap,
  Vehicle,
} from '@/lib/taxi/pricing';
import { getTrip, setTrip } from '@/lib/taxi/store';
import { colors, radius, shadow, space } from '@/theme';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function SelectVehicle() {
  const trip = getTrip();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [bidSettings, setBidSettings] = useState<any>({});
  const [availability, setAvailability] = useState<Record<string, Availability>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selected, setSelected] = useState('');
  const [payment, setPayment] = useState<'Cash' | 'Online Payment'>('Cash');
  const [promos, setPromos] = useState<any[]>([]);
  const [applied, setApplied] = useState<any>(null);
  const [promoInput, setPromoInput] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [applying, setApplying] = useState('');
  const [couponOpen, setCouponOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [mode, setMode] = useState<'now' | 'schedule'>(trip.rideMode === 'schedule' ? 'schedule' : 'now');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState<{ h: number; m: number }>(() => {
    const d = new Date(Date.now() + 70 * 60000);
    return { h: d.getHours(), m: Math.ceil(d.getMinutes() / 15) * 15 % 60 };
  });
  const [dateOpen, setDateOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [bidOpen, setBidOpen] = useState(false);
  const [bidSteps, setBidSteps] = useState(0);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  const serviceLocationId = trip.service_location_id || '';
  const distanceMeters = Number(trip.estimatedDistanceMeters || 0);
  const durationMinutes = Number(trip.estimatedDurationMinutes || 0);
  const isIntercity = trip.serviceType === 'intercity' || trip.transport_type === 'intercity' || !!trip.intercity;

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [vt, sp, bid] = await Promise.all([taxi.vehicleTypes(), taxi.setPrices().catch(() => null), taxi.settings('bid-ride').catch(() => null)]);
        const wanted = isIntercity ? ['intercity', 'both', 'taxi'] : ['taxi', 'both'];
        const list = getVehicleTypes(vt)
          .filter((t: any) => t.active !== false && Number(t.status ?? 1) !== 0 && wanted.includes(String(t.transport_type || 'taxi').toLowerCase()))
          .map(normalizeVehicleType);
        setVehicles(list);
        setSelected((s) => s || list[0]?.id || '');
        setRules(sp ? getSetPriceRows({ data: sp }) : []);
        setBidSettings(bid?.settings || {});
      } catch (e) {
        setLoadError(errorMessage(e, 'Could not load vehicle types.'));
      } finally {
        setLoading(false);
      }
    })();
  }, [isIntercity]);

  const priced = useMemo(
    () =>
      vehicles.map((v) => {
        const rule = findBestPricingRule({ rules, vehicleTypeId: v.vehicleTypeId, serviceLocationId, transportType: v.transportType || trip.transport_type || 'taxi' });
        return { ...v, pricingRule: rule, price: estimateFare({ vehicle: v, rule, distanceMeters, durationMinutes }) };
      }),
    [vehicles, rules, serviceLocationId, distanceMeters, durationMinutes, trip.transport_type],
  );

  // Driver availability per vehicle, then poll the selected one every 8 s.
  useEffect(() => {
    if (!vehicles.length || !trip.pickupCoords) return;
    const fetchFor = async (list: Vehicle[]) => {
      const entries = await Promise.all(
        list
          .filter((v) => v.vehicleTypeId)
          .map(async (v) => {
            try {
              const d = await taxi.availableDrivers({
                vehicleTypeId: v.vehicleTypeId,
                vehicleIconType: v.iconType,
                lng: trip.pickupCoords![0],
                lat: trip.pickupCoords![1],
                service_location_id: serviceLocationId,
                transport_type: v.transportType || trip.transport_type || 'taxi',
              });
              return [v.id, { ...DEFAULT_AVAILABILITY, ...d }] as const;
            } catch {
              return [v.id, DEFAULT_AVAILABILITY] as const;
            }
          }),
      );
      setAvailability((cur) => ({ ...cur, ...Object.fromEntries(entries) }));
    };
    fetchFor(vehicles);
    poll.current = setInterval(() => {
      const v = vehicles.find((x) => x.id === selected) || vehicles[0];
      if (v) fetchFor([v]);
    }, 8000);
    return () => {
      if (poll.current) clearInterval(poll.current);
    };
  }, [vehicles, selected, trip.pickupCoords, serviceLocationId, trip.transport_type]);

  const hasAvail = Object.keys(availability).length > 0;
  const displayed = useMemo(() => {
    if (!hasAvail) return priced;
    const ranked = [...priced].sort((a, b) => {
      const A = availability[a.id] || DEFAULT_AVAILABILITY;
      const B = availability[b.id] || DEFAULT_AVAILABILITY;
      if (!!A.totalDrivers !== !!B.totalDrivers) return A.totalDrivers ? -1 : 1;
      return (B.totalDrivers || 0) - (A.totalDrivers || 0) || (A.closestDriverEtaMinutes || Infinity) - (B.closestDriverEtaMinutes || Infinity);
    });
    return mode === 'schedule' ? ranked : ranked.filter((v) => (availability[v.id]?.totalDrivers || 0) > 0);
  }, [priced, availability, hasAvail, mode]);

  // Keep the selection on a vehicle that has drivers.
  useEffect(() => {
    if (!hasAvail || !displayed.length) return;
    const cur = availability[selected] || DEFAULT_AVAILABILITY;
    const first = displayed.find((v) => (availability[v.id]?.totalDrivers || 0) > 0);
    if (first && (!selected || !cur.totalDrivers)) setSelected(first.id);
  }, [displayed, availability, hasAvail, selected]);

  const vehicle = priced.find((v) => v.id === selected) || null;
  const avail = (vehicle && availability[vehicle.id]) || DEFAULT_AVAILABILITY;
  const transportType = resolveTransportType(trip.transport_type, vehicle?.transportType);
  const allowed = normalizeAllowedPaymentMethods(avail.allowedPaymentMethods);
  const paymentOptions = PAYMENT_OPTIONS.filter((o) => allowed.includes(o.id));

  useEffect(() => {
    const cur = payment === 'Cash' ? 'cash' : 'online';
    if (paymentOptions.length && !paymentOptions.some((o) => o.id === cur)) setPayment(paymentOptions[0].stateValue as any);
  }, [paymentOptions, payment]);

  useEffect(() => setBidSteps(0), [selected]);

  // Promos for this zone.
  useEffect(() => {
    if (!serviceLocationId) {
      setPromos([]);
      return;
    }
    taxi
      .availablePromos({ service_location_id: serviceLocationId, transport_type: transportType, limit: 20 })
      .then((d) => setPromos(Array.isArray(d) ? d : []))
      .catch(() => setPromos([]));
  }, [serviceLocationId, transportType]);

  // Re-validate an applied coupon when the fare changes.
  useEffect(() => {
    if (!applied?.promo?.code || !vehicle) return;
    taxi
      .validatePromo({ code: applied.promo.code, fare: vehicle.price, service_location_id: serviceLocationId, transport_type: transportType })
      .then((p) => {
        if (!p?.eligible) {
          setApplied(null);
          setPromoMsg({ text: p?.message || 'Coupon removed because it is no longer valid for this fare.', error: true });
        } else setApplied(p);
      })
      .catch(() => setApplied(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle?.price]);

  const applyPromo = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!serviceLocationId) return setPromoMsg({ text: 'Pickup zone is missing for this ride.', error: true });
    if (!vehicle) return setPromoMsg({ text: 'Select a vehicle before applying a coupon.', error: true });
    if (!code) return setPromoMsg({ text: 'Enter a coupon code.', error: true });
    setApplying(code);
    try {
      const p = await taxi.validatePromo({ code, fare: vehicle.price, service_location_id: serviceLocationId, transport_type: transportType });
      if (!p?.eligible) {
        setApplied(null);
        setPromoMsg({ text: p?.message || 'This coupon is not valid for this ride.', error: true });
        return;
      }
      setApplied(p);
      setPromoMsg({ text: `${code} applied. You save ₹${Math.round(p?.breakdown?.discount_amount || 0)}.` });
      setCouponOpen(false);
    } catch (e) {
      setApplied(null);
      setPromoMsg({ text: errorMessage(e, 'Could not apply this coupon right now.'), error: true });
    } finally {
      setApplying('');
    }
  };

  // Bidding (outstation rides let drivers bid; others let the rider add to the fare).
  const step = isIntercity ? posInt(bidSettings.bidding_amount_increase_or_decrease, vehicle?.bidStepAmount || 10) : vehicle?.bidStepAmount || 10;
  const low = clampPct(bidSettings.user_bidding_low_percentage, 10);
  const high = clampPct(bidSettings.user_bidding_high_percentage, 20);
  const floor = isIntercity && vehicle ? alignBidToStep({ baseFare: vehicle.price, amount: vehicle.price * (1 + Math.min(low, high) / 100), stepAmount: step }) : vehicle?.price || 0;
  const ceilingMax = isIntercity && vehicle ? alignBidToStep({ baseFare: vehicle.price, amount: vehicle.price * (1 + Math.max(low, high) / 100), stepAmount: step }) : vehicle?.price || 0;
  const maxSteps = isIntercity ? Math.max(0, Math.round((ceilingMax - floor) / step)) : vehicle?.maxBidSteps || 5;
  const increment = (vehicle?.supportsBidding ? bidSteps : 0) * step;

  const discountedFare = Math.max(0, Number(applied?.breakdown?.fare_after_discount ?? vehicle?.price ?? 0));

  const scheduledIso = () => {
    if (mode !== 'schedule' || !schedDate) return null;
    const d = new Date(`${schedDate}T${pad(schedTime.h)}:${pad(schedTime.m)}:00`);
    return isNaN(+d) ? null : d.toISOString();
  };
  const scheduleError = (() => {
    if (mode !== 'schedule') return '';
    if (!schedDate) return 'Pick a date and time';
    const iso = scheduledIso();
    if (!iso) return 'Pick a valid time';
    const t = +new Date(iso);
    if (t < Date.now() + 60 * 60000) return 'Schedule at least 1 hour from now';
    if (t > Date.now() + 7 * 86400000) return 'You can schedule up to 7 days ahead';
    return '';
  })();

  const canProceed = !!vehicle && !loading && (mode === 'schedule' ? !scheduleError : !!avail.totalDrivers);

  const proceed = () => {
    if (!vehicle) return;
    setBidOpen(false);
    const baseFare = vehicle.price;
    const finalFare = applied?.breakdown?.fare_after_discount ?? baseFare;
    setTrip({
      transport_type: transportType,
      vehicle,
      vehicleTypeId: vehicle.vehicleTypeId,
      vehicleIconType: vehicle.iconType,
      vehicleIconUrl: vehicle.vehicleIconUrl || vehicle.icon,
      paymentMethod: payment,
      fare: finalFare,
      baseFare,
      promo_code: applied?.promo?.code || '',
      bookingMode: vehicle.supportsBidding ? 'bidding' : 'normal',
      pricingNegotiationMode: vehicle.supportsBidding ? (isIntercity ? 'driver_bid' : 'user_increment_only') : 'none',
      bidStepAmount: step,
      bidFloorFare: floor,
      bidCeilingMaxFare: ceilingMax,
      userMaxBidFare: vehicle.supportsBidding && isIntercity ? floor + increment : finalFare,
      bidIncrement: vehicle.supportsBidding && isIntercity ? increment : 0,
      rideMode: mode,
      scheduledAt: scheduledIso(),
      allowedPaymentMethods: allowed,
      searchNonce: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    });
    router.push('/taxi/ride/searching');
  };

  const book = () => {
    if (!vehicle) return;
    if (vehicle.supportsBidding && isIntercity) setBidOpen(true);
    else proceed();
  };

  const markers = [
    trip.pickupCoords && { key: 'p', coordinate: toLatLng(trip.pickupCoords)!, kind: 'pickup' as const },
    trip.dropCoords && { key: 'd', coordinate: toLatLng(trip.dropCoords)!, kind: 'drop' as const },
    ...(avail.drivers || []).slice(0, 15).map((d: any, i: number) => {
      const c = toLatLng(d?.location?.coordinates);
      return c ? { key: `drv-${d?.id || d?._id || i}`, coordinate: c, kind: 'driver' as const, image: vehicle?.vehicleIconUrl, rotation: d?.heading } : null;
    }),
  ].filter(Boolean) as any[];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TaxiMap style={{ height: 230 }} center={toLatLng(trip.pickupCoords)} markers={markers} route={trip.routePath} fitToMarkers zoomDelta={0.05} />
      <SafeAreaView edges={['top']} style={styles.top}>
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityLabel="Back">
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.routePill}>
          <T v="small" bold lines={1}>
            {trip.pickup?.split(',')[0]} → {trip.drop?.split(',')[0]}
          </T>
          <T v="tiny">
            {formatDistance(distanceMeters)} · {durationMinutes || '—'} min{trip.stops?.length ? ` · ${trip.stops.length} stop${trip.stops.length > 1 ? 's' : ''}` : ''}
          </T>
        </Pressable>
      </SafeAreaView>

      <View style={styles.sheet}>
        <Row style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: 8 }}>
          <Chip label="Ride now" active={mode === 'now'} onPress={() => setMode('now')} icon={<Zap size={14} color={mode === 'now' ? colors.white : colors.primary} />} />
          <Chip label="Schedule" active={mode === 'schedule'} onPress={() => setMode('schedule')} icon={<CalendarClock size={14} color={mode === 'schedule' ? colors.white : colors.primary} />} />
        </Row>
        {mode === 'schedule' ? (
          <Row style={{ paddingHorizontal: space.lg, marginTop: space.sm, gap: 8 }}>
            <Pressable style={styles.sched} onPress={() => setDateOpen(true)}>
              <T v="tiny">DATE</T>
              <T bold>{schedDate ? new Date(schedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Pick'}</T>
            </Pressable>
            <Pressable style={styles.sched} onPress={() => setTimeOpen(true)}>
              <T v="tiny">TIME</T>
              <T bold>
                {pad(schedTime.h)}:{pad(schedTime.m)}
              </T>
            </Pressable>
            {scheduleError ? (
              <T v="tiny" color={colors.danger} style={{ flex: 1 }}>
                {scheduleError}
              </T>
            ) : null}
          </Row>
        ) : null}

        <ScrollView contentContainerStyle={{ padding: space.lg, gap: 10, paddingBottom: 20 }}>
          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} />
          ) : loadError ? (
            <T color={colors.danger}>{loadError}</T>
          ) : !displayed.length ? (
            <View style={{ alignItems: 'center', padding: space.xl, gap: 6 }}>
              <T v="h3" center>
                No drivers nearby right now
              </T>
              <T v="small" center>
                Try again in a minute or schedule your ride for later.
              </T>
              <Button title="Schedule instead" variant="outline" small onPress={() => setMode('schedule')} style={{ marginTop: 8 }} />
            </View>
          ) : (
            displayed.map((v) => {
              const a = availability[v.id] || DEFAULT_AVAILABILITY;
              const active = v.id === selected;
              const badge = availabilityBadge(a);
              const fare = active && applied ? discountedFare : v.price;
              return (
                <Pressable key={v.id} onPress={() => setSelected(v.id)} style={[styles.vehicle, active && styles.vehicleActive]}>
                  <Img uri={v.icon} style={{ width: 64, height: 48, backgroundColor: 'transparent' }} fit="contain" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row gap={6}>
                      <T bold>{v.name}</T>
                      <Row gap={2}>
                        <Users size={12} color={colors.textMuted} />
                        <T v="tiny">{v.capacity}</T>
                      </Row>
                      {badge && badge !== 'NOT AVAILABLE' ? <Badge label={badge} tone="warning" /> : null}
                    </Row>
                    <T v="tiny" lines={1}>
                      {mode === 'schedule' ? v.sublabel : formatAvailability(a)}
                    </T>
                    {v.supportsBidding ? <T v="tiny" color={colors.info}>{isIntercity ? 'Drivers bid · or book instantly' : 'Add to the fare to find a driver faster'}</T> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T v="h3">₹{Math.round(fare)}</T>
                    {active && applied && v.price > fare ? <T v="tiny" style={{ textDecorationLine: 'line-through' }}>₹{Math.round(v.price)}</T> : null}
                  </View>
                </Pressable>
              );
            })
          )}
          {promoMsg ? (
            <T v="small" color={promoMsg.error ? colors.danger : colors.success}>
              {promoMsg.text}
            </T>
          ) : null}
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Row style={{ marginBottom: space.md }}>
            <Pressable style={styles.option} onPress={() => setPaymentOpen(true)}>
              {payment === 'Cash' ? <Banknote size={18} color={colors.success} /> : <CreditCard size={18} color={colors.info} />}
              <T v="small" bold>
                {payment === 'Cash' ? 'Cash' : 'Online'}
              </T>
            </Pressable>
            <Pressable style={styles.option} onPress={() => setCouponOpen(true)}>
              <TicketPercent size={18} color={colors.accent} />
              <T v="small" bold lines={1}>
                {applied?.promo?.code || (promos.length ? `Coupons (${promos.length})` : 'Coupon')}
              </T>
            </Pressable>
          </Row>
          <Button
            title={
              !vehicle
                ? 'Select a ride'
                : mode === 'schedule'
                  ? `Schedule ${vehicle.name} · ₹${Math.round(discountedFare)}`
                  : `Book ${vehicle.name} · ₹${Math.round(discountedFare)}`
            }
            disabled={!canProceed}
            onPress={book}
          />
        </SafeAreaView>
      </View>

      {/* Payment */}
      <Modal visible={paymentOpen} transparent animationType="slide" onRequestClose={() => setPaymentOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPaymentOpen(false)}>
          <Pressable style={styles.modal} onPress={() => {}}>
            <T v="h2" style={{ marginBottom: space.md }}>
              Payment method
            </T>
            {paymentOptions.map((o) => {
              const on = (payment === 'Cash' ? 'cash' : 'online') === o.id;
              return (
                <Pressable
                  key={o.id}
                  style={[styles.payRow, on && { borderColor: colors.primary }]}
                  onPress={() => {
                    setPayment(o.stateValue as any);
                    setPaymentOpen(false);
                  }}
                >
                  {o.id === 'cash' ? <Banknote size={22} color={colors.success} /> : <CreditCard size={22} color={colors.info} />}
                  <View style={{ flex: 1 }}>
                    <T bold>{o.label}</T>
                    <T v="tiny">{o.sub}</T>
                  </View>
                  {on ? <Check size={20} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Coupons */}
      <Modal visible={couponOpen} transparent animationType="slide" onRequestClose={() => setCouponOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <Pressable style={styles.backdrop} onPress={() => setCouponOpen(false)}>
            <Pressable style={styles.modal} onPress={() => {}}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
                <T v="h2">Coupons</T>
                <Pressable onPress={() => setCouponOpen(false)} hitSlop={10}>
                  <X size={22} color={colors.text} />
                </Pressable>
              </Row>
              <Row>
                <TextInput value={promoInput} onChangeText={(t) => setPromoInput(t.toUpperCase())} placeholder="Enter coupon code" placeholderTextColor={colors.textFaint} style={styles.promoInput} autoCapitalize="characters" />
                <Button title="Apply" small loading={!!applying && applying === promoInput.trim().toUpperCase()} onPress={() => applyPromo(promoInput)} />
              </Row>
              {applied ? (
                <Pressable
                  onPress={() => {
                    setApplied(null);
                    setPromoMsg(null);
                  }}
                >
                  <T v="small" color={colors.danger} style={{ marginTop: 8 }}>
                    Remove {applied.promo?.code}
                  </T>
                </Pressable>
              ) : null}
              <ScrollView style={{ maxHeight: 300, marginTop: space.md }}>
                {promos.length ? (
                  promos.map((p) => (
                    <Pressable key={p._id || p.code} style={styles.payRow} onPress={() => applyPromo(p.code)}>
                      <TicketPercent size={20} color={colors.accent} />
                      <View style={{ flex: 1 }}>
                        <T bold>{p.code}</T>
                        <T v="tiny">{formatPromoSummary(p)}</T>
                      </View>
                      {applying === p.code ? <ActivityIndicator color={colors.primary} /> : <T v="small" bold color={colors.primary}>Apply</T>}
                    </Pressable>
                  ))
                ) : (
                  <T v="small">{serviceLocationId ? 'No coupons for this zone right now.' : 'Coupons are available for rides in a service zone.'}</T>
                )}
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Bid (outstation) */}
      <Modal visible={bidOpen} transparent animationType="slide" onRequestClose={() => setBidOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setBidOpen(false)}>
          <Pressable style={styles.modal} onPress={() => {}}>
            <T v="h2">Your offer</T>
            <T v="small" style={{ marginTop: 4 }}>
              Drivers can accept or counter. A higher offer finds a driver faster.
            </T>
            <T style={{ fontSize: 40, fontWeight: '800', textAlign: 'center', marginVertical: space.lg }}>₹{Math.round(floor + increment)}</T>
            <Row style={{ justifyContent: 'center', gap: 20 }}>
              <Button title={`- ₹${step}`} variant="outline" small disabled={bidSteps <= 0} onPress={() => setBidSteps((s) => Math.max(0, s - 1))} />
              <Button title={`+ ₹${step}`} variant="outline" small disabled={bidSteps >= maxSteps} onPress={() => setBidSteps((s) => Math.min(maxSteps, s + 1))} />
            </Row>
            <T v="tiny" center style={{ marginTop: 8 }}>
              Range ₹{Math.round(floor)} – ₹{Math.round(ceilingMax)}
            </T>
            <Button title="Find drivers" style={{ marginTop: space.xl }} onPress={proceed} />
          </Pressable>
        </Pressable>
      </Modal>

      <DateRangePicker
        visible={dateOpen}
        mode="single"
        months={1}
        title="Ride date"
        initialStart={schedDate}
        onClose={() => setDateOpen(false)}
        onConfirm={(d) => setSchedDate(d)}
      />
      <Modal visible={timeOpen} transparent animationType="fade" onRequestClose={() => setTimeOpen(false)}>
        <Pressable style={[styles.backdrop, { justifyContent: 'center', padding: space.xl }]} onPress={() => setTimeOpen(false)}>
          <Pressable style={[styles.modal, { borderRadius: radius.xl }]} onPress={() => {}}>
            <T v="h3" style={{ marginBottom: space.md }}>
              Pickup time
            </T>
            <Row style={{ alignItems: 'flex-start' }}>
              <ScrollView style={{ height: 220, flex: 1 }}>
                {HOURS.map((h) => (
                  <Pressable key={h} onPress={() => setSchedTime((t) => ({ ...t, h }))} style={[styles.timeCell, schedTime.h === h && styles.timeOn]}>
                    <T bold color={schedTime.h === h ? colors.white : colors.text}>
                      {pad(h)}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={{ flex: 1 }}>
                {[0, 15, 30, 45].map((m) => (
                  <Pressable key={m} onPress={() => setSchedTime((t) => ({ ...t, m }))} style={[styles.timeCell, schedTime.m === m && styles.timeOn]}>
                    <T bold color={schedTime.m === m ? colors.white : colors.text}>
                      :{pad(m)}
                    </T>
                  </Pressable>
                ))}
              </View>
            </Row>
            <Button title="Done" style={{ marginTop: space.md }} onPress={() => setTimeOpen(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: space.md },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow },
  routePill: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8, ...shadow },
  sheet: { flex: 1, marginTop: -18, backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  sched: { backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, borderWidth: 2, borderColor: 'transparent' },
  vehicleActive: { borderColor: colors.primary, backgroundColor: '#F2FAF6' },
  footer: { padding: space.lg, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.bg },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, marginBottom: 8 },
  promoInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, fontWeight: '700', color: colors.text },
  timeCell: { paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm, marginBottom: 4 },
  timeOn: { backgroundColor: colors.primary },
});

import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarClock, Circle, MapPin, Users, Zap } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import Stepper from '@/components/Stepper';
import { PickedPlace, PlaceField } from '@/components/taxi/PlaceSearch';
import { Badge, Button, Card, Chip, Img, InfoRow, Row, Screen, SectionTitle, T, Header } from '@/components/ui';
import { useToast } from '@/components/toast';
import { ymd } from '@/lib/hotelPricing';
import { getRoute } from '@/lib/taxi/geo';
import { alignBidToStep, clampPct, posInt, vehicleMapIcon } from '@/lib/taxi/pricing';
import { getTrip, setTrip } from '@/lib/taxi/store';
import { taxi } from '@/lib/taxi/api';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');

export default function IntercityBook() {
  const toast = useToast();
  const trip = getTrip();
  const pkg = trip.intercityPackage;
  const current = useCurrentPlace();
  const bid = useApi(() => taxi.settings('bid-ride').then((d) => d?.settings || {}).catch(() => ({})));
  const [tripType, setTripType] = useState<'One Way' | 'Round Trip'>(trip.intercityTripType || 'One Way');
  const [vehicleId, setVehicleId] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [mode, setMode] = useState<'now' | 'schedule'>('now');
  const [date, setDate] = useState(ymd(new Date(Date.now() + 86400000)));
  const [time, setTime] = useState({ h: 9, m: 0 });
  const [dateOpen, setDateOpen] = useState(false);
  const [pickup, setPickup] = useState<PickedPlace | null>(null);
  const [drop, setDrop] = useState<PickedPlace | null>(null);
  const [busy, setBusy] = useState(false);

  const vehicles = useMemo(
    () =>
      (pkg?.vehicles || []).map((v: any, i: number) => ({
        id: v.id || `${pkg.id}:${v.vehicleTypeId || i}`,
        packageId: pkg.id,
        vehicleTypeId: v.vehicleTypeId || '',
        name: v.vehicleName || 'Vehicle',
        seats: Number(v.capacity || 4) || 4,
        icon: v.icon || vehicleMapIcon({ icon_types: v.iconType || v.vehicleName }),
        iconType: v.iconType || v.vehicleName || 'car',
        supportsBidding: ['bidding', 'both'].includes(String(v.dispatchType || 'normal').toLowerCase()),
        baseFare: Number(v.basePrice || 0),
        cancellationFee: Number(v.cancellationFee || 0),
      })),
    [pkg],
  );
  const vehicle = vehicles.find((v: any) => v.id === vehicleId) || vehicles[0] || null;
  const fare = vehicle ? (tripType === 'Round Trip' ? Math.round(vehicle.baseFare * 1.8) : Math.round(vehicle.baseFare)) : 0;
  const step = posInt((bid.data as any)?.bidding_amount_increase_or_decrease, 10);
  const ceiling = alignBidToStep({ baseFare: fare, amount: fare * (1 + clampPct((bid.data as any)?.user_bidding_high_percentage, 20) / 100), stepAmount: step });
  const from = pickup || (current.coords ? { address: current.address || 'Current location', coords: current.coords } : null);

  if (!pkg) {
    router.replace('/taxi/intercity');
    return null;
  }

  const go = async () => {
    if (!vehicle) return toast('Choose a vehicle', 'error');
    if (!from) return toast('Choose your pickup', 'error');
    if (!drop) return toast(`Choose the drop point in ${pkg.destination}`, 'error');
    let scheduledAt: string | null = null;
    if (mode === 'schedule') {
      const d = new Date(`${date}T${pad(time.h)}:${pad(time.m)}:00`);
      if (isNaN(+d) || +d <= Date.now() + 60000) return toast('Schedule time must be in the future', 'error');
      if (+d > Date.now() + 7 * 86400000) return toast('Advance booking is available for up to 7 days only', 'error');
      scheduledAt = d.toISOString();
    }
    setBusy(true);
    try {
      const route = await getRoute([from.coords, drop.coords]);
      const bookingId = `IC-${Date.now().toString(36).toUpperCase()}`;
      setTrip({
        pickup: from.address,
        pickupCoords: from.coords,
        drop: drop.address,
        dropCoords: drop.coords,
        stops: [],
        routePath: route.path,
        estimatedDistanceMeters: route.distanceMeters,
        estimatedDurationMinutes: route.durationMinutes,
        vehicle: { ...vehicle, price: fare },
        vehicleTypeId: vehicle.vehicleTypeId,
        vehicleIconType: vehicle.iconType,
        vehicleIconUrl: vehicle.icon,
        paymentMethod: 'Cash',
        serviceType: 'intercity',
        transport_type: 'intercity',
        service_location_id: pkg.serviceLocationId || '',
        fare,
        baseFare: fare,
        bookingMode: vehicle.supportsBidding ? 'bidding' : 'normal',
        pricingNegotiationMode: vehicle.supportsBidding ? 'driver_bid' : 'none',
        bidStepAmount: step,
        bidCeilingMaxFare: ceiling,
        userMaxBidFare: vehicle.supportsBidding ? ceiling : fare,
        rideMode: mode,
        scheduledAt,
        intercity: {
          bookingId,
          fromCity: pkg.serviceLocationName || 'Pickup city',
          toCity: pkg.destination,
          tripType,
          travelDate: mode === 'schedule' ? date : 'Ride Now',
          passengers,
          distance: Math.round(route.distanceMeters / 1000),
          vehicleName: vehicle.name,
          packageId: vehicle.packageId,
          packageTypeName: pkg.packageTypeName || 'Intercity',
        },
        searchNonce: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
      router.push('/taxi/ride/searching');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={`${pkg.serviceLocationName || 'Your city'} → ${pkg.destination}`} subtitle={pkg.packageTypeName || 'Outstation'} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="h2">{rupees(fare)}</T>
              <T v="tiny">
                {tripType} · cash{vehicle?.supportsBidding ? ' · drivers may bid' : ''}
              </T>
            </View>
            <Button title={mode === 'schedule' ? 'Schedule' : 'Find a driver'} loading={busy} onPress={go} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Row>
          {(['One Way', 'Round Trip'] as const).map((t) => (
            <Chip key={t} label={t} active={tripType === t} onPress={() => setTripType(t)} />
          ))}
        </Row>

        <SectionTitle title="Vehicle" />
        {vehicles.map((v: any) => {
          const on = (vehicle?.id || '') === v.id;
          const f = tripType === 'Round Trip' ? Math.round(v.baseFare * 1.8) : v.baseFare;
          return (
            <Pressable key={v.id} onPress={() => setVehicleId(v.id)}>
              <Card style={{ marginBottom: space.sm, borderWidth: 2, borderColor: on ? colors.primary : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Img uri={v.icon} style={{ width: 56, height: 40, backgroundColor: 'transparent' }} fit="contain" />
                <View style={{ flex: 1 }}>
                  <T bold>{v.name}</T>
                  <Row gap={4}>
                    <Users size={12} color={colors.textMuted} />
                    <T v="tiny">{v.seats} seats</T>
                    {v.supportsBidding ? <Badge label="Bidding" tone="info" /> : null}
                  </Row>
                </View>
                <T v="h3">{rupees(f)}</T>
              </Card>
            </Pressable>
          );
        })}
        <Card>
          <Stepper label="Passengers" value={passengers} min={1} max={vehicle?.seats || 4} onChange={setPassengers} />
          {vehicle?.cancellationFee ? <InfoRow label="Cancellation fee" value={rupees(vehicle.cancellationFee)} /> : null}
        </Card>

        <SectionTitle title="When" />
        <Row>
          <Chip label="Ride now" active={mode === 'now'} onPress={() => setMode('now')} icon={<Zap size={14} color={mode === 'now' ? colors.white : colors.primary} />} />
          <Chip label="Schedule" active={mode === 'schedule'} onPress={() => setMode('schedule')} icon={<CalendarClock size={14} color={mode === 'schedule' ? colors.white : colors.primary} />} />
        </Row>
        {mode === 'schedule' ? (
          <Row style={{ marginTop: space.sm }}>
            <Pressable onPress={() => setDateOpen(true)} style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12 }}>
              <T v="tiny">DATE</T>
              <T bold>{new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</T>
            </Pressable>
            <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12 }}>
              <T v="tiny">TIME</T>
              <Row gap={6}>
                <Pressable onPress={() => setTime((t) => ({ ...t, h: (t.h + 23) % 24 }))} hitSlop={6}>
                  <T bold color={colors.primary}>−</T>
                </Pressable>
                <T bold>
                  {pad(time.h)}:{pad(time.m)}
                </T>
                <Pressable onPress={() => setTime((t) => ({ ...t, h: (t.h + 1) % 24 }))} hitSlop={6}>
                  <T bold color={colors.primary}>+</T>
                </Pressable>
                <Pressable onPress={() => setTime((t) => ({ ...t, m: (t.m + 15) % 60 }))} hitSlop={6}>
                  <T v="tiny" color={colors.primary}>
                    +15m
                  </T>
                </Pressable>
              </Row>
            </View>
          </Row>
        ) : null}

        <SectionTitle title="Pickup & drop" />
        <PlaceField label="Pickup" value={from} near={current.coords} onChange={setPickup} icon={<Circle size={14} color={colors.success} fill={colors.success} />} />
        <PlaceField label={`Drop in ${pkg.destination}`} value={drop} near={from?.coords || current.coords} onChange={setDrop} placeholder={`Search in ${pkg.destination}`} icon={<MapPin size={16} color={colors.danger} fill={colors.danger} />} />
      </Screen>
      <DateRangePicker visible={dateOpen} mode="single" months={1} title="Travel date" initialStart={date} onClose={() => setDateOpen(false)} onConfirm={(d) => setDate(d)} />
    </View>
  );
}

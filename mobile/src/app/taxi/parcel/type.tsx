import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { BadgeCheck, Clock3, Headset, PackageCheck, ShieldCheck, Truck } from 'lucide-react-native';
import { Badge, Chip, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { taxi } from '@/lib/taxi/api';
import { getVehicleTypes } from '@/lib/taxi/pricing';
import { getTrip, resetTrip } from '@/lib/taxi/store';
import { colors, radius, shadow, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const CATEGORIES = [
  { id: 'trucks', title: 'Trucks', subtitle: 'Perfect for large and heavy shipments', badge: 'Best for heavy loads', capacity: 'Up to 10,000 kg', icon: Truck, color: '#EA580C', tokens: ['truck', 'lcv', 'hcv', 'mcv', 'loader'] },
  { id: '2wheeler', title: '2 Wheeler', subtitle: 'Ideal for small parcels and documents', badge: 'Fast & affordable', capacity: 'Up to 20 kg', icon: PackageCheck, color: '#059669', tokens: ['bike', 'scooter', 'cycle', '2-wheeler'] },
  { id: 'movers', title: 'Packers & Movers', subtitle: 'Safe and reliable moving for home or office', badge: 'Door to door', capacity: 'Up to 5,000 kg', icon: BadgeCheck, color: '#7C3AED', tokens: ['mover', 'packers'] },
];
const WEIGHTS = ['Under 5kg', '5-10kg', '10-20kg', '20-50kg', '50kg+'];

export default function ParcelType() {
  const toast = useToast();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState<'city' | 'outstation'>('city');
  const [weight, setWeight] = useState(WEIGHTS[0]);

  useEffect(() => {
    taxi
      .vehicleTypes()
      .then((r) => setVehicles(getVehicleTypes(r).filter((v: any) => v.active && ['delivery', 'both'].includes(String(v.transport_type || '').toLowerCase()))))
      .catch(() => setVehicles([]))
      .finally(() => setLoading(false));
  }, []);

  const choose = (c: (typeof CATEGORIES)[number]) => {
    if (!vehicles.length) return toast('No delivery vehicles are available right now', 'error');
    const matched = vehicles.filter((v) => {
      const configured = String(v.delivery_category || '').trim().toLowerCase();
      if (configured) return configured === c.id;
      const name = String(v.name || '').toLowerCase();
      const icon = String(v.icon_types || '').toLowerCase();
      return c.tokens.some((t) => name.includes(t) || icon.includes(t));
    });
    const list = matched.length ? matched : [vehicles[0]];
    const first = list[0];
    const prev = getTrip();
    resetTrip({
      pickup: prev.pickup,
      pickupCoords: prev.pickupCoords,
      serviceType: 'delivery',
      transport_type: 'delivery',
      vehicleTypeIds: list.map((v) => v._id || v.id).filter(Boolean),
      selectedVehicles: list,
      vehicleIconType: first?.icon_types || 'bike',
      vehicleIconUrl: first?.map_icon || first?.icon || first?.image || '',
      deliveryCategory: c.id,
      parcelType: 'General Parcel',
      deliveryScope: scope,
      weight,
    });
    router.push('/taxi/parcel/details');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FFF7ED' }}>
      <Header title="Send a parcel" subtitle="Pick a vehicle size" />
      <Screen edges={[]} style={{ backgroundColor: '#FFF7ED' }}>
        <Row style={{ marginBottom: space.md }}>
          <Chip label="Within city" active={scope === 'city'} onPress={() => setScope('city')} />
          <Chip label="Outstation" active={scope === 'outstation'} onPress={() => setScope('outstation')} />
        </Row>
        {loading ? (
          <Loading full={false} />
        ) : (
          CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <Pressable key={c.id} onPress={() => choose(c)} style={styles.card}>
                <View style={[styles.icon, { backgroundColor: `${c.color}18` }]}>
                  <Icon size={30} color={c.color} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Badge label={c.badge} tone="warning" />
                  <T v="h3">{c.title}</T>
                  <T v="small">{c.subtitle}</T>
                  <T v="tiny" bold color={c.color}>
                    {c.capacity}
                  </T>
                </View>
              </Pressable>
            );
          })
        )}

        <SectionTitle title="Approximate weight" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {WEIGHTS.map((w) => (
            <Chip key={w} label={w} active={weight === w} onPress={() => setWeight(w)} />
          ))}
        </View>

        <View style={{ marginTop: space.xl, gap: space.md }}>
          {[
            { icon: ShieldCheck, title: 'Safe & secure', sub: 'Parcels are handled with extra care' },
            { icon: Clock3, title: 'On-time delivery', sub: 'Quick assignment and real-time tracking' },
            { icon: Headset, title: '24/7 support', sub: 'We stay available through the trip' },
          ].map((f) => (
            <Row key={f.title} gap={12}>
              <f.icon size={20} color={colors.accent} />
              <View>
                <T bold>{f.title}</T>
                <T v="small">{f.sub}</T>
              </View>
            </Row>
          ))}
        </View>
      </Screen>
      <TaxiTabBar active={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, ...shadow },
  icon: { width: 62, height: 62, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

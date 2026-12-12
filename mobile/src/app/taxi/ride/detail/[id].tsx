import React, { useEffect, useState } from 'react';
import { Linking, Share, View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { HelpCircle, MapPin, Package, Phone, RotateCcw, Share2, Star } from 'lucide-react-native';
import TaxiMap from '@/components/taxi/TaxiMap';
import { Badge, Button, Card, Divider, ErrorView, Header, Img, InfoRow, Loading, Row, Screen, SectionTitle, statusTone, T } from '@/components/ui';
import { formatStatus } from '@/lib/taxi/activity';
import { taxi } from '@/lib/taxi/api';
import { normalizeDriver } from '@/lib/taxi/driver';
import { formatDistance, getRoute, toLatLng } from '@/lib/taxi/geo';
import { resetTrip } from '@/lib/taxi/store';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

const at = (v?: string) => (v ? new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export default function RideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(() => taxi.ride(String(id)), [id]);
  const [path, setPath] = useState<any[] | undefined>();
  const r = q.data;

  useEffect(() => {
    const a = r?.pickupLocation?.coordinates;
    const b = r?.dropLocation?.coordinates;
    if (a && b) getRoute([a, b]).then((x) => setPath(x.path));
  }, [r?.pickupLocation?.coordinates, r?.dropLocation?.coordinates]);

  if (q.loading) return <Loading />;
  if (q.error || !r)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Trip details" />
        <ErrorView message={q.error || 'Trip not found'} onRetry={q.reload} />
      </View>
    );

  const isParcel = ['parcel', 'delivery'].includes(String(r.serviceType || r.type).toLowerCase());
  const d = r.driver ? normalizeDriver(r.driver) : null;
  const status = formatStatus(r.status || r.liveStatus);
  const ps = r.pricingSnapshot || {};
  const fb = r.feedback || {};
  const pickup = r.pickupAddress || r.pickup || 'Pickup';
  const drop = r.dropAddress || r.drop || r.destinationAddress || 'Drop';
  const markers = [
    r.pickupLocation?.coordinates && { key: 'p', coordinate: toLatLng(r.pickupLocation.coordinates)!, kind: 'pickup' as const },
    r.dropLocation?.coordinates && { key: 'd', coordinate: toLatLng(r.dropLocation.coordinates)!, kind: 'drop' as const },
  ].filter(Boolean) as any[];

  const bookAgain = () => {
    resetTrip({
      pickup,
      drop,
      pickupCoords: r.pickupLocation?.coordinates || null,
      dropCoords: r.dropLocation?.coordinates || null,
      serviceType: 'ride',
      transport_type: 'taxi',
    });
    router.push(isParcel ? '/taxi/parcel/type' : '/taxi/ride/select-location');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={isParcel ? 'Parcel details' : 'Trip details'}
        subtitle={`#${String(r._id || r.rideId || id).slice(-8).toUpperCase()}`}
        right={
          <Pressable hitSlop={10} onPress={() => Share.share({ message: `MY DESTINATION ${isParcel ? 'parcel' : 'trip'}: ${pickup} → ${drop} · ${rupees(r.fare)} · ${status}` })}>
            <Share2 size={20} color={colors.text} />
          </Pressable>
        }
      />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <TaxiMap style={{ height: 180, borderRadius: 16 }} center={markers[0]?.coordinate} markers={markers} route={path} fitToMarkers zoomDelta={0.06} />
        <Row style={{ justifyContent: 'space-between', marginTop: space.lg }}>
          <View>
            <T v="h2">{rupees(r.fare)}</T>
            <T v="small">{at(r.completedAt || r.scheduledAt || r.createdAt)}</T>
          </View>
          <Badge label={status} tone={statusTone(status)} />
        </Row>

        <Card style={{ marginTop: space.md }}>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <MapPin size={16} color={colors.success} />
            <View style={{ flex: 1 }}>
              <T v="small">{pickup}</T>
              {r.startedAt ? <T v="tiny">Picked up {at(r.startedAt)}</T> : null}
            </View>
          </Row>
          <Row gap={10} style={{ alignItems: 'flex-start', marginTop: 10 }}>
            <MapPin size={16} color={colors.danger} />
            <View style={{ flex: 1 }}>
              <T v="small">{drop}</T>
              {r.completedAt ? <T v="tiny">Dropped {at(r.completedAt)}</T> : null}
            </View>
          </Row>
          {r.estimatedDistanceMeters ? (
            <T v="tiny" style={{ marginTop: 8 }}>
              {formatDistance(r.estimatedDistanceMeters)} · about {r.estimatedDurationMinutes || '—'} min
            </T>
          ) : null}
        </Card>

        {isParcel && r.parcel ? (
          <>
            <SectionTitle title="Parcel" />
            <Card>
              <Row gap={10}>
                <Package size={18} color={colors.primary} />
                <T bold>{r.parcel.category || r.parcel.type || 'Parcel'}</T>
              </Row>
              {r.parcel.weight ? <InfoRow label="Weight" value={String(r.parcel.weight)} /> : null}
              {r.parcel.senderName || r.parcel.sender?.name ? <InfoRow label="Sender" value={`${r.parcel.senderName || r.parcel.sender?.name} · ${r.parcel.senderPhone || r.parcel.sender?.phone || ''}`} /> : null}
              {r.parcel.receiverName || r.parcel.receiver?.name ? <InfoRow label="Receiver" value={`${r.parcel.receiverName || r.parcel.receiver?.name} · ${r.parcel.receiverPhone || r.parcel.receiver?.phone || ''}`} /> : null}
            </Card>
          </>
        ) : null}

        {d ? (
          <>
            <SectionTitle title={isParcel ? 'Delivery partner' : 'Captain'} />
            <Card>
              <Row gap={12}>
                <Img uri={d.profileImage} style={{ width: 50, height: 50, borderRadius: 25 }} />
                <View style={{ flex: 1 }}>
                  <T bold>{d.name}</T>
                  <T v="small">
                    {d.vehicle} · {d.plate}
                  </T>
                </View>
                {d.phone && !['Completed', 'Cancelled'].includes(status) ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${d.phone}`)} hitSlop={10}>
                    <Phone size={20} color={colors.primary} />
                  </Pressable>
                ) : null}
              </Row>
              {fb.rating ? (
                <>
                  <Divider />
                  <Row gap={4}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={16} color={colors.accent} fill={n <= Number(fb.rating) ? colors.accent : 'transparent'} />
                    ))}
                    {fb.tipAmount ? <T v="small" style={{ marginLeft: 8 }}>Tip {rupees(fb.tipAmount)}</T> : null}
                  </Row>
                  {fb.comment ? <T v="small" style={{ marginTop: 6 }}>{fb.comment}</T> : null}
                </>
              ) : null}
            </Card>
          </>
        ) : null}

        <SectionTitle title="Payment" />
        <Card>
          {ps.baseFare || r.baseFare ? <InfoRow label="Base fare" value={rupees(ps.baseFare || r.baseFare)} /> : null}
          {ps.distanceFare ? <InfoRow label="Distance" value={rupees(ps.distanceFare)} /> : null}
          {ps.timeFare ? <InfoRow label="Time" value={rupees(ps.timeFare)} /> : null}
          {ps.waitingCharge ? <InfoRow label="Waiting" value={rupees(ps.waitingCharge)} /> : null}
          {ps.discount || ps.discountAmount ? <InfoRow label="Discount" value={<T bold color={colors.success}>- {rupees(ps.discount || ps.discountAmount)}</T>} /> : null}
          {ps.tax || ps.serviceTax ? <InfoRow label="Taxes" value={rupees(ps.tax || ps.serviceTax)} /> : null}
          <InfoRow label="Total" value={<T v="h3">{rupees(r.fare)}</T>} />
          <InfoRow label="Paid by" value={String(r.paymentMethod || r.paymentType || r.payment?.method || 'Cash')} />
        </Card>

        <Row style={{ marginTop: space.xl }}>
          <Button title="Book again" style={{ flex: 1 }} icon={<RotateCcw size={16} color={colors.white} />} onPress={bookAgain} />
          <Button title="Get help" variant="outline" style={{ flex: 1 }} icon={<HelpCircle size={16} color={colors.primary} />} onPress={() => router.push({ pathname: '/taxi/support', params: { rideId: String(r._id || r.rideId) } })} />
        </Row>
      </Screen>
    </View>
  );
}

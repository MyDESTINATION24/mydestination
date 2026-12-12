import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Banknote, Clock, MapPin, Navigation, Package, Route, User, X } from 'lucide-react-native';
import { Button, T } from './ui';
import { colors, radius, rupees, space } from '@/theme';
import { RideRequest, formatDateTime } from '@/lib/jobs';

/** Website IncomingRideRequest: countdown, fare, pickup/drop, accept / decline / bid. */
export default function IncomingRequest({
  request,
  accepting,
  onAccept,
  onDecline,
  onBid,
}: {
  request: RideRequest | null;
  accepting: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onBid: (fare: number) => void;
}) {
  const [left, setLeft] = useState(15);
  const raw = request?.raw || {};

  useEffect(() => {
    if (!request?.rideId) return;
    const expiresAt = request.expiresAt > Date.now() ? request.expiresAt : request.receivedAt + request.durationSeconds * 1000;
    let done = false;
    const sync = () => {
      const s = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setLeft(s);
      if (!done && s <= 0 && !accepting) {
        done = true;
        onDecline();
      }
    };
    sync();
    const t = setInterval(sync, 250);
    return () => clearInterval(t);
  }, [request?.rideId, request?.expiresAt, request?.receivedAt, request?.durationSeconds, accepting, onDecline]);

  if (!request) return null;
  const mode = raw.pricingNegotiationMode || 'none';
  const isBidding = mode === 'driver_bid' && (Boolean(raw.bidding?.enabled) || String(raw.bookingMode || '').toLowerCase() === 'bidding');
  const base = Number(raw.bidding?.baseFare || raw.baseFare || raw.fare || request.fare || 0);
  const floor = Number(raw.bidding?.bidFloorFare || base);
  const max = Number(raw.bidding?.userMaxBidFare || raw.userMaxBidFare || base);
  const step = Number(raw.bidding?.bidStepAmount || 10) || 10;
  const bids = isBidding ? Array.from({ length: Math.max(1, Math.floor((max - floor) / step) + 1) }, (_, i) => floor + i * step).slice(0, 6) : [];
  const scheduledAt = raw.scheduledAt || raw.ride?.scheduledAt;
  const customer = raw.user?.name || raw.customer?.name;
  const pct = Math.max(0, Math.min(1, left / Math.max(1, request.durationSeconds)));
  const Icon = request.type === 'parcel' ? Package : request.type === 'intercity' ? Route : Navigation;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onDecline} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.timerTrack}>
            <View style={[styles.timerFill, { width: `${pct * 100}%`, backgroundColor: left <= 5 ? colors.danger : colors.accent }]} />
          </View>
          <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={styles.typeIcon}>
                <Icon size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="tiny" bold color={colors.textMuted}>
                  NEW {request.title.toUpperCase()}
                </T>
                <T v="h1">{rupees(request.fare)}</T>
              </View>
              <View style={styles.countdown}>
                <Clock size={14} color={left <= 5 ? colors.danger : colors.text} />
                <T bold color={left <= 5 ? colors.danger : colors.text}>
                  {left}s
                </T>
              </View>
              <Pressable onPress={onDecline} hitSlop={10} accessibilityLabel="Decline">
                <X size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              <View style={styles.pill}>
                <Banknote size={14} color={colors.text} />
                <T v="tiny" bold color={colors.text}>
                  {request.payment.toUpperCase()}
                </T>
              </View>
              {request.distance ? (
                <View style={styles.pill}>
                  <Route size={14} color={colors.text} />
                  <T v="tiny" bold color={colors.text}>
                    {request.distance}
                  </T>
                </View>
              ) : null}
              {customer ? (
                <View style={styles.pill}>
                  <User size={14} color={colors.text} />
                  <T v="tiny" bold color={colors.text}>
                    {customer}
                  </T>
                </View>
              ) : null}
            </View>

            {scheduledAt ? (
              <View style={[styles.pill, { backgroundColor: colors.infoSoft, alignSelf: 'flex-start' }]}>
                <Clock size={14} color={colors.info} />
                <T v="tiny" bold color={colors.info}>
                  Scheduled: {formatDateTime(scheduledAt)}
                </T>
              </View>
            ) : null}

            <View style={styles.route}>
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <View style={[styles.dot, { backgroundColor: colors.success }]} />
                <View style={{ flex: 1 }}>
                  <T v="tiny" bold color={colors.textMuted}>
                    PICKUP
                  </T>
                  <T bold lines={2}>
                    {request.pickup}
                  </T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.md }}>
                <MapPin size={12} color={colors.danger} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <T v="tiny" bold color={colors.textMuted}>
                    DROP
                  </T>
                  <T bold lines={2}>
                    {request.drop}
                  </T>
                </View>
              </View>
            </View>

            {request.type === 'parcel' && raw.parcel ? (
              <T v="small">
                Parcel: {raw.parcel.category || 'Package'}
                {raw.parcel.weight ? ` · ${raw.parcel.weight}` : ''}
              </T>
            ) : null}
            {request.type === 'intercity' && raw.intercity ? (
              <T v="small">
                {raw.intercity.fromCity} → {raw.intercity.toCity}
                {raw.intercity.passengers ? ` · ${raw.intercity.passengers} passengers` : ''}
              </T>
            ) : null}

            {isBidding ? (
              <View style={{ gap: space.sm }}>
                <T v="small" bold color={colors.text}>
                  Offer your fare
                </T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {bids.map((b) => (
                    <Pressable key={b} disabled={accepting} onPress={() => onBid(b)} style={styles.bid}>
                      <T bold>{rupees(b)}</T>
                    </Pressable>
                  ))}
                </View>
                <Button title={`Accept at ${rupees(base)}`} loading={accepting} onPress={() => onBid(base)} />
              </View>
            ) : (
              <Button title="Accept ride" loading={accepting} onPress={onAccept} style={{ backgroundColor: colors.success, borderColor: colors.success, height: 56 }} />
            )}
            <Button title="Decline" variant="ghost" disabled={accepting} onPress={onDecline} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, overflow: 'hidden', maxHeight: '88%' },
  timerTrack: { height: 6, backgroundColor: colors.primarySoft },
  timerFill: { height: 6 },
  typeIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  route: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.md },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 2 },
  bid: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary },
});

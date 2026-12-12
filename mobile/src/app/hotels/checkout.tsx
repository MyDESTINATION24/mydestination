import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, CheckCircle2, Circle, CreditCard, Hotel, Percent, Users, Wallet } from 'lucide-react-native';
import { Button, Card, Divider, Empty, Header, Img, InfoRow, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getHotelCheckout } from '@/lib/checkoutStore';
import { cityOf, hotelApi, titleCase } from '@/lib/hotelApi';
import { checkoutAmounts, PayMethod, prettyDate, unitLabel } from '@/lib/hotelPricing';
import { payWithPhonePe, showPaymentOutcome } from '@/lib/payments';
import { walletApi } from '@/lib/walletApi';
import { colors, radius, rupees, space } from '@/theme';

const METHODS: { id: PayMethod; title: string; text: string; icon: any }[] = [
  { id: 'pay_at_hotel', title: 'Pay at hotel', text: 'Pay the full amount at check-in. No prepayment needed.', icon: Hotel },
  { id: 'prepaid', title: 'Pay 30% now · save 5%', text: 'Pay 30% now (save 5%), remaining 70% at the hotel.', icon: Percent },
  { id: 'online', title: 'Pay full amount now', text: 'Secure online payment via UPI, cards, net banking.', icon: CreditCard },
];

export default function HotelCheckout() {
  const data = getHotelCheckout();
  const { user } = useAuth();
  const toast = useToast();
  const [method, setMethod] = useState<PayMethod>('online');
  const [balance, setBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    walletApi.balance('user').then(setBalance).catch(() => setBalance(0));
  }, []);

  if (!data) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Checkout" />
        <Empty title="Nothing to check out" message="Pick a stay and dates first." action="Browse stays" onAction={() => router.replace('/hotels')} />
      </View>
    );
  }

  const { property, room, dates, guests, breakdown, taxRate, wholeUnit } = data;
  const total = breakdown.grandTotal;
  const a = checkoutAmounts(total, method, balance, useWallet);

  const confirm = async () => {
    setLoading(true);
    const payload = {
      propertyId: property._id,
      roomTypeId: room._id,
      checkInDate: dates.checkIn,
      checkOutDate: dates.checkOut,
      guests: {
        adults: guests.adults,
        children: guests.children,
        rooms: guests.rooms || 1,
        extraAdults: breakdown.extraAdultsCount || 0,
        extraChildren: breakdown.extraChildrenCount || 0,
      },
      bookingUnit: room.inventoryType || (['hostel', 'pg'].includes(String(property.propertyType).toLowerCase()) ? 'bed' : 'room'),
      couponCode: breakdown.couponCode || null,
      paymentMethod: method === 'online' ? 'razorpay' : method,
      paymentStatus: 'pending',
      totalAmount: total,
      useWallet: useWallet && method !== 'pay_at_hotel',
      walletDeduction: method !== 'pay_at_hotel' ? a.walletDeduction : 0,
    };
    try {
      const res = await hotelApi.createBooking(payload);
      if (!res?.success) throw { message: res?.message || 'Booking failed' };
      const bookingId = res.booking?._id || res.booking?.bookingId;
      if (res.paymentRequired && res.url) {
        const outcome = await payWithPhonePe(res.url, { kind: 'hotel_booking', bookingId, amount: a.remaining, successRoute: `/bookings/${bookingId}` });
        showPaymentOutcome(outcome);
        return;
      }
      toast(method === 'pay_at_hotel' ? 'Booking confirmed!' : 'Paid via wallet! Booking confirmed.', 'success');
      router.replace(`/bookings/${bookingId}`);
    } catch (e) {
      toast(errorMessage(e, 'Booking failed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Review & pay" />
      <Screen
        footer={
          <Row style={{ flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 110 }}>
              <T v="h2" color={colors.primary}>{rupees(method === 'pay_at_hotel' ? total : a.remaining)}</T>
              <T v="tiny">{method === 'pay_at_hotel' ? 'Pay at the hotel' : a.remaining <= 0 ? 'Covered by wallet' : 'To pay now'}</T>
            </View>
            <Button title={method === 'pay_at_hotel' ? 'Confirm booking' : 'Pay & book'} onPress={confirm} loading={loading} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Card padded={false} style={{ flexDirection: 'row', overflow: 'hidden' }}>
          <Img uri={property.coverImage} style={{ width: 100, minHeight: 100 }} />
          <View style={{ flex: 1, padding: space.md, gap: 3 }}>
            <T v="tiny" bold color={colors.primary}>
              {titleCase(property.propertyType)}
            </T>
            <T bold lines={2}>
              {property.propertyName}
            </T>
            <T v="tiny" lines={1}>
              {cityOf(property)}
            </T>
            <T v="small" bold>
              {room.name}
            </T>
          </View>
        </Card>

        <SectionTitle title="Your stay" />
        <Card>
          <Row gap={10}>
            <CalendarDays size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <InfoRow label="Check-in" value={`${prettyDate(dates.checkIn, { weekday: 'short', day: 'numeric', month: 'short' })} · ${property.checkInTime || '12:00 PM'}`} />
              <InfoRow label="Check-out" value={`${prettyDate(dates.checkOut, { weekday: 'short', day: 'numeric', month: 'short' })} · ${property.checkOutTime || '11:00 AM'}`} />
            </View>
          </Row>
          <Divider />
          <Row gap={10}>
            <Users size={18} color={colors.primary} />
            <T>
              {wholeUnit ? '' : `${guests.rooms} ${unitLabel(property.propertyType).toLowerCase().replace(guests.rooms === 1 ? /s$/ : /$^/, '')} · `}
              {guests.adults} adult{guests.adults > 1 ? 's' : ''}
              {guests.children ? ` · ${guests.children} child${guests.children > 1 ? 'ren' : ''}` : ''}
            </T>
          </Row>
          <Divider />
          <InfoRow label="Guest" value={user?.name || '—'} />
          <InfoRow label="Phone" value={user?.phone ? `+91 ${user.phone}` : '—'} />
        </Card>

        <SectionTitle title="Price details" />
        <Card>
          <InfoRow label={`Room charges (${breakdown.nights} night${breakdown.nights > 1 ? 's' : ''})`} value={rupees(breakdown.totalBasePrice)} />
          {breakdown.totalExtraAdultCharge ? <InfoRow label="Extra adults" value={rupees(breakdown.totalExtraAdultCharge)} /> : null}
          {breakdown.totalExtraChildCharge ? <InfoRow label="Extra children" value={rupees(breakdown.totalExtraChildCharge)} /> : null}
          {breakdown.discountAmount ? <InfoRow label={`Coupon (${breakdown.couponCode})`} value={<T bold color={colors.success}>- {rupees(breakdown.discountAmount)}</T>} /> : null}
          {breakdown.taxAmount ? <InfoRow label={`Taxes & fees (${taxRate}%)`} value={rupees(breakdown.taxAmount)} /> : null}
          {method === 'prepaid' ? <InfoRow label="Prepaid discount (5%)" value={<T bold color={colors.success}>- {rupees(a.prepaidDiscount)}</T>} /> : null}
          <Divider />
          <InfoRow label="Total" value={<T v="h3">{rupees(method === 'prepaid' ? a.discountedTotal : total)}</T>} />
          {method === 'prepaid' ? (
            <>
              <InfoRow label="Pay now (30%)" value={rupees(a.advance)} bold />
              <InfoRow label="Pay at hotel (70%)" value={rupees(a.atHotel)} />
            </>
          ) : null}
          {a.walletDeduction > 0 ? <InfoRow label="From wallet" value={<T bold color={colors.success}>- {rupees(a.walletDeduction)}</T>} /> : null}
        </Card>

        <SectionTitle title="Payment" />
        {METHODS.map((m) => {
          const active = method === m.id;
          const Icon = m.icon;
          return (
            <Pressable
              key={m.id}
              onPress={() => {
                setMethod(m.id);
                if (m.id === 'pay_at_hotel') setUseWallet(false);
              }}
            >
              <Card style={[styles.method, active && { borderColor: colors.primary }]}>
                <Row gap={12} style={{ alignItems: 'flex-start' }}>
                  <Icon size={20} color={active ? colors.primary : colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <T bold>{m.title}</T>
                    <T v="small">{m.text}</T>
                  </View>
                  {active ? <CheckCircle2 size={20} color={colors.primary} /> : <Circle size={20} color={colors.border} />}
                </Row>
              </Card>
            </Pressable>
          );
        })}

        <Card style={{ marginTop: space.sm }}>
          <Row gap={12}>
            <Wallet size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T bold>Use wallet balance</T>
              <T v="small">
                {method === 'pay_at_hotel'
                  ? 'Choose an online option to use your wallet.'
                  : balance > 0
                    ? `Available ${rupees(balance)} · use ${rupees(Math.min(balance, a.payableNow))}`
                    : 'Your wallet is empty.'}
              </T>
            </View>
            <Switch
              value={useWallet && method !== 'pay_at_hotel'}
              disabled={balance <= 0 || method === 'pay_at_hotel'}
              onValueChange={setUseWallet}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.white}
            />
          </Row>
        </Card>
        <T v="tiny" center style={{ marginTop: space.lg }}>
          By booking you agree to the property's cancellation policy and our Terms.
        </T>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  method: { marginBottom: space.sm, borderWidth: 1.5, borderColor: 'transparent', borderRadius: radius.lg },
});

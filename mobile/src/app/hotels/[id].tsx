import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Modal, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  BadgePercent,
  CalendarDays,
  Check,
  Clock,
  Heart,
  Info,
  MapPin,
  Navigation,
  Share2,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import Stepper from '@/components/Stepper';
import { Badge, Button, Card, Divider, ErrorView, Img, InfoRow, Loading, Row, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { setHotelCheckout } from '@/lib/checkoutStore';
import { SITE_URL } from '@/lib/config';
import { cityOf, hotelApi, imageOf, Offer, RoomType, titleCase } from '@/lib/hotelApi';
import { Guests, isBedBased, isWholeUnit, nightBreakup, prettyDate, priceBreakdown, roomPrice, unitLabel } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { useSavedHotels } from '@/lib/useSaved';
import { colors, radius, rupees, shadow, space } from '@/theme';

export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const { token } = useAuth();
  const toast = useToast();
  const saved = useSavedHotels();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [tripY, setTripY] = useState(0);
  const [roomsY, setRoomsY] = useState(0);

  const detail = useApi(() => hotelApi.detail(String(id)), [id]);
  const reviews = useApi(() => hotelApi.reviews(String(id)).catch(() => []), [id]);
  const offers = useApi(() => hotelApi.offers().catch(() => [] as Offer[]));
  const tax = useApi(() => hotelApi.taxRate().catch(() => 0));

  const [room, setRoom] = useState<RoomType | null>(null);
  const [dates, setDates] = useState({ checkIn: '', checkOut: '' });
  const [guests, setGuests] = useState<Guests>({ rooms: 1, adults: 2, children: 0 });
  const [offer, setOffer] = useState<Offer | null>(null);
  const [picker, setPicker] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [allAmenities, setAllAmenities] = useState(false);
  const [booking, setBooking] = useState(false);

  const property = detail.data?.property;
  const rooms = useMemo(() => (detail.data?.roomTypes || []).filter((r: any) => r.isActive !== false), [detail.data]);
  const type = property?.propertyType || '';
  const bedBased = isBedBased(type);
  const whole = String(type).toLowerCase() === 'villa' || isWholeUnit(type, rooms.length) || (['homestay', 'apartment'].includes(String(type).toLowerCase()) && rooms.length === 1);

  // Whole-unit stays (villa, single-unit homestay) have no room choice.
  useEffect(() => {
    if (whole && rooms.length && !room) setRoom(rooms[0]);
  }, [whole, rooms, room]);

  // Bed-based stays: one guest per bed.
  useEffect(() => {
    if (bedBased) setGuests((g) => ({ ...g, adults: g.rooms, children: 0 }));
  }, [bedBased, guests.rooms]);

  const activeRoom = room || rooms[0] || null;
  const stay = nightBreakup(activeRoom, dates);
  const breakdown = priceBreakdown({ room, dates, guests, wholeUnit: whole, offer, taxRate: tax.data || 0 });
  const barPrice = stay.nights > 0 ? stay.perNight : roomPrice(activeRoom) || property?.startingPrice || 0;

  const images = useMemo(() => {
    if (room && !whole && room.images?.length) return room.images.map(imageOf).filter(Boolean);
    const list = [property?.coverImage, ...(property?.propertyImages || [])].filter(Boolean) as string[];
    return Array.from(new Set(list));
  }, [property, room, whole]);

  const maxUnits = room ? (room.inventoryType === 'bed' ? (room.totalInventory || 1) * (room.bedsPerRoom || 1) : room.totalInventory || 10) : 10;
  const maxAdults = room ? (room.maxAdults || 12) * (whole ? 1 : guests.rooms) : bedBased ? guests.rooms : guests.rooms * 3;
  const maxChildren = room && room.maxChildren !== undefined ? room.maxChildren * (whole ? 1 : guests.rooms) : bedBased ? 0 : guests.rooms * 2;

  useEffect(() => {
    setGuests((g) => ({ ...g, adults: Math.min(Math.max(1, g.adults), Math.max(1, maxAdults)), children: Math.min(g.children, Math.max(0, maxChildren)) }));
  }, [maxAdults, maxChildren]);

  if (detail.loading) return <Loading />;
  if (detail.error || !property)
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <ErrorView message={detail.error || 'Property not found'} onRetry={detail.reload} />
      </SafeAreaView>
    );

  const rating = Number(property.avgRating || 0);
  const isSaved = saved.isSaved(property._id);
  const coords = property.location?.coordinates;

  const applyOffer = (o: Offer) => {
    const gross = breakdown ? breakdown.grossAmount : barPrice;
    if (o.minBookingAmount && gross < o.minBookingAmount) {
      toast(`Min booking amount of ${rupees(o.minBookingAmount)} required`, 'error');
      return;
    }
    setOffer(o);
    toast(`'${o.code}' applied!`, 'success');
  };

  const book = async () => {
    if (!dates.checkIn || !dates.checkOut) {
      toast('Please select check-in and check-out dates', 'error');
      scrollRef.current?.scrollTo({ y: tripY - 20, animated: true });
      setPicker(true);
      return;
    }
    if (!room) {
      toast(`Please select a ${unitLabel(type).toLowerCase().replace(/s$/, '')}`, 'error');
      scrollRef.current?.scrollTo({ y: roomsY - 20, animated: true });
      return;
    }
    if (!token) {
      toast('Please log in to book');
      router.push('/login');
      return;
    }
    setBooking(true);
    try {
      const res = await hotelApi.availability({ propertyId: property._id, roomTypeId: room._id, checkIn: dates.checkIn, checkOut: dates.checkOut, rooms: guests.rooms });
      let ok = false;
      let message = 'Selected room is not available for these dates';
      if (Array.isArray(res)) {
        const match = res.find((r: any) => String(r.roomTypeId) === String(room._id));
        if (match && match.availableUnits >= (guests.rooms || 1)) ok = true;
        else message = match ? `Only ${match.availableUnits} units available` : 'Sold out for these dates';
      } else if (res?.available) ok = true;
      else if (res?.message) message = res.message;
      if (!ok) {
        toast(message, 'error');
        return;
      }
      if (!breakdown) {
        toast('Unable to calculate price. Please check dates.', 'error');
        return;
      }
      setHotelCheckout({ property, room, dates, guests, breakdown, taxRate: tax.data || 0, wholeUnit: whole });
      router.push('/hotels/checkout');
    } catch (e) {
      toast(errorMessage(e, 'Unable to verify availability'), 'error');
    } finally {
      setBooking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Gallery */}
        <View style={{ height: 300 }}>
          <FlatList
            data={images.length ? images : ['']}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${u}-${i}`}
            onMomentumScrollEnd={(e) => setImgIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <Pressable onPress={() => setGallery(true)}>
                <Img uri={item} style={{ width, height: 300 }} />
              </Pressable>
            )}
          />
          <LinearGradient colors={['rgba(0,0,0,0.45)', 'transparent']} style={[StyleSheet.absoluteFill, { height: 110 }]} pointerEvents="none" />
          <SafeAreaView edges={['top']} style={styles.topBar}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/hotels'))} style={styles.round}>
              <ArrowLeft size={20} color={colors.white} />
            </Pressable>
            <Row gap={10}>
              <Pressable
                onPress={() => Share.share({ message: `${property.propertyName} on MY DESTINATION: ${SITE_URL}/hotel/${property._id}` })}
                style={styles.round}
              >
                <Share2 size={18} color={colors.white} />
              </Pressable>
              {token ? (
                <Pressable onPress={() => saved.toggle(property._id)} style={styles.round}>
                  <Heart size={18} color={isSaved ? '#F43F5E' : colors.white} fill={isSaved ? '#F43F5E' : 'transparent'} />
                </Pressable>
              ) : null}
            </Row>
          </SafeAreaView>
          {images.length > 1 ? (
            <View style={styles.counter}>
              <T v="tiny" bold color={colors.white}>
                {imgIndex + 1} / {images.length}
              </T>
            </View>
          ) : null}
        </View>

        <View style={{ padding: space.lg }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Badge label={titleCase(type)} tone="brand" />
            {property.starRating ? <Badge label={`${property.starRating}★ hotel`} tone="warning" /> : null}
            {property.suitability ? <Badge label={property.suitability === 'Both' ? 'Couples & families' : property.suitability} tone="info" /> : null}
          </Row>
          <T v="h1" style={{ marginTop: 8 }}>
            {property.propertyName}
          </T>
          <Row gap={6} style={{ marginTop: 6 }}>
            <MapPin size={15} color={colors.textMuted} />
            <T v="small" style={{ flex: 1 }}>
              {[property.address?.fullAddress, cityOf(property), property.address?.pincode].filter(Boolean).join(', ')}
            </T>
          </Row>
          <Row gap={10} style={{ marginTop: 10 }}>
            {rating > 0 ? (
              <Row gap={4} style={styles.rating}>
                <Star size={13} color={colors.white} fill={colors.white} />
                <T v="small" bold color={colors.white}>
                  {rating.toFixed(1)}
                </T>
              </Row>
            ) : null}
            <T v="small">{property.totalReviews ? `${property.totalReviews} reviews` : 'No reviews yet'}</T>
            {coords?.length === 2 ? (
              <Pressable
                onPress={() => {
                  const [a, b] = coords;
                  // Stored as [lat, lng] for these listings; Google accepts "lat,lng".
                  const lat = Math.abs(a) <= 90 ? a : b;
                  const lng = lat === a ? b : a;
                  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
                }}
              >
                <Row gap={4}>
                  <Navigation size={14} color={colors.primary} />
                  <T v="small" bold color={colors.primary}>
                    Directions
                  </T>
                </Row>
              </Pressable>
            ) : null}
          </Row>

          {property.shortDescription || property.description ? (
            <T style={{ marginTop: space.lg, lineHeight: 22 }} color={colors.textMuted}>
              {property.shortDescription || property.description}
            </T>
          ) : null}

          {/* Amenities */}
          {property.amenities?.length ? (
            <>
              <SectionTitle title="Amenities" action={property.amenities.length > 8 ? (allAmenities ? 'Show less' : `All ${property.amenities.length}`) : undefined} onAction={() => setAllAmenities((v) => !v)} />
              <View style={styles.wrap}>
                {(allAmenities ? property.amenities : property.amenities.slice(0, 8)).map((a) => (
                  <Row key={a} gap={6} style={styles.amenity}>
                    <Check size={14} color={colors.success} />
                    <T v="small" color={colors.text}>
                      {a}
                    </T>
                  </Row>
                ))}
              </View>
            </>
          ) : null}

          {/* Rooms */}
          {!whole && rooms.length ? (
            <>
              <View onLayout={(e) => setRoomsY(e.nativeEvent.layout.y)} />
              <SectionTitle title={`Choose your ${unitLabel(type).toLowerCase().replace(/s$/, '')}`} />
              {rooms.map((r) => {
                const active = room?._id === r._id;
                return (
                  <Pressable key={r._id} onPress={() => setRoom(r)}>
                    <Card style={[styles.room, active && { borderColor: colors.primary, borderWidth: 2 }]} padded={false}>
                      <Img uri={imageOf(r.images?.[0]) || property.coverImage} style={styles.roomImg} />
                      <View style={{ flex: 1, padding: space.md, gap: 3 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <T bold lines={1} style={{ flex: 1 }}>
                            {r.name}
                          </T>
                          {active ? <Check size={18} color={colors.primary} /> : null}
                        </Row>
                        <T v="tiny">
                          {bedBased ? 'Per bed' : `Up to ${r.maxAdults || 2} adults${r.maxChildren ? `, ${r.maxChildren} children` : ''}`}
                          {r.roomCategory ? ` · ${titleCase(r.roomCategory)}` : ''}
                        </T>
                        {r.amenities?.length ? (
                          <T v="tiny" lines={1}>
                            {r.amenities.slice(0, 3).join(' · ')}
                          </T>
                        ) : null}
                        <Row gap={6} style={{ marginTop: 2 }}>
                          <T bold color={colors.primary}>
                            {rupees(r.pricePerNight)}
                          </T>
                          {r.originalPrice && r.originalPrice > r.pricePerNight ? (
                            <T v="tiny" style={{ textDecorationLine: 'line-through' }}>
                              {rupees(r.originalPrice)}
                            </T>
                          ) : null}
                          <T v="tiny">/ night</T>
                        </Row>
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </>
          ) : null}

          {/* Trip details */}
          <View onLayout={(e) => setTripY(e.nativeEvent.layout.y)}>
            <SectionTitle title="Your trip" />
            <Card>
              <Pressable onPress={() => setPicker(true)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={10}>
                    <CalendarDays size={20} color={colors.primary} />
                    <View>
                      <T v="tiny">DATES</T>
                      <T bold>
                        {dates.checkIn && dates.checkOut
                          ? `${prettyDate(dates.checkIn, { day: 'numeric', month: 'short' })} – ${prettyDate(dates.checkOut, { day: 'numeric', month: 'short' })}`
                          : 'Select check-in & check-out'}
                      </T>
                    </View>
                  </Row>
                  {stay.nights ? (
                    <T v="small" bold color={colors.primary}>
                      {stay.nights} night{stay.nights > 1 ? 's' : ''}
                    </T>
                  ) : null}
                </Row>
              </Pressable>
              <Divider />
              <Row gap={10} style={{ marginBottom: 4 }}>
                <Users size={20} color={colors.primary} />
                <T v="tiny">GUESTS</T>
              </Row>
              {!whole ? (
                <Stepper label={unitLabel(type)} value={guests.rooms} min={1} max={maxUnits} onChange={(v) => setGuests((g) => ({ ...g, rooms: v }))} />
              ) : null}
              {!bedBased ? (
                <>
                  <Stepper
                    label="Adults"
                    hint={room?.extraAdultPrice ? `${room.baseAdults ?? 2} included per unit · ${rupees(room.extraAdultPrice)} per extra adult / night` : undefined}
                    value={guests.adults}
                    min={1}
                    max={Math.max(1, maxAdults)}
                    onChange={(v) => setGuests((g) => ({ ...g, adults: v }))}
                  />
                  <Stepper
                    label="Children"
                    hint={room?.extraChildPrice ? `${rupees(room.extraChildPrice)} per extra child / night` : 'Below 12 years'}
                    value={guests.children}
                    min={0}
                    max={Math.max(0, maxChildren)}
                    onChange={(v) => setGuests((g) => ({ ...g, children: v }))}
                  />
                </>
              ) : null}
            </Card>
          </View>

          {/* Offers */}
          {offers.data?.length || offer ? (
            <>
              <SectionTitle title="Offers" />
              {offer ? (
                <Card style={{ borderWidth: 1.5, borderColor: colors.success }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row gap={8} style={{ flex: 1 }}>
                      <BadgePercent size={20} color={colors.success} />
                      <View style={{ flex: 1 }}>
                        <T bold>{offer.code}</T>
                        <T v="tiny" color={colors.success}>
                          {offer.discountType === 'percentage' ? `${offer.discountValue}% off applied` : `${rupees(offer.discountValue)} off applied`}
                        </T>
                      </View>
                    </Row>
                    <Pressable onPress={() => setOffer(null)} hitSlop={10}>
                      <X size={18} color={colors.textMuted} />
                    </Pressable>
                  </Row>
                </Card>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {(offers.data || []).map((o) => (
                    <Pressable key={o._id} onPress={() => applyOffer(o)} style={styles.offer}>
                      <T v="tiny" bold color={colors.accent}>
                        {o.code}
                      </T>
                      <T bold lines={1}>
                        {o.title || (o.discountType === 'percentage' ? `${o.discountValue}% off` : `${rupees(o.discountValue)} off`)}
                      </T>
                      <T v="tiny" lines={1}>
                        {o.subtitle || (o.minBookingAmount ? `Min ${rupees(o.minBookingAmount)}` : 'Tap to apply')}
                      </T>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </>
          ) : null}

          {/* Price breakdown */}
          {breakdown ? (
            <>
              <SectionTitle title="Price details" />
              <Card>
                <InfoRow label={`Base price (${breakdown.nights} night${breakdown.nights > 1 ? 's' : ''} × ${breakdown.units} ${breakdown.units === 1 ? unitLabel(type).toLowerCase().replace(/s$/, '') : unitLabel(type).toLowerCase()})`} value={rupees(breakdown.totalBasePrice)} />
                {breakdown.totalExtraAdultCharge ? <InfoRow label={`Extra adults (${breakdown.extraAdultsCount})`} value={rupees(breakdown.totalExtraAdultCharge)} /> : null}
                {breakdown.totalExtraChildCharge ? <InfoRow label={`Extra children (${breakdown.extraChildrenCount})`} value={rupees(breakdown.totalExtraChildCharge)} /> : null}
                {breakdown.discountAmount ? <InfoRow label={`Coupon (${breakdown.couponCode})`} value={<T bold color={colors.success}>- {rupees(breakdown.discountAmount)}</T>} /> : null}
                {breakdown.taxAmount ? <InfoRow label={`Taxes & fees (${tax.data}%)`} value={rupees(breakdown.taxAmount)} /> : null}
                <Divider />
                <InfoRow label="Total" value={<T v="h3">{rupees(breakdown.grandTotal)}</T>} />
              </Card>
            </>
          ) : null}

          {/* Policies */}
          <SectionTitle title="Good to know" />
          <Card>
            <Row gap={10}>
              <Clock size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <InfoRow label="Check-in" value={property.checkInTime || '12:00 PM'} />
                <InfoRow label="Check-out" value={property.checkOutTime || '11:00 AM'} />
              </View>
            </Row>
            {property.cancellationPolicy ? (
              <>
                <Divider />
                <Row gap={10} style={{ alignItems: 'flex-start' }}>
                  <ShieldCheck size={18} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <T bold>Cancellation policy</T>
                    <T v="small">{property.cancellationPolicy}</T>
                  </View>
                </Row>
              </>
            ) : null}
            {property.houseRules?.length ? (
              <>
                <Divider />
                <Row gap={10} style={{ alignItems: 'flex-start' }}>
                  <Info size={18} color={colors.primary} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T bold>House rules</T>
                    {property.houseRules.map((r, i) => (
                      <T key={i} v="small">
                        • {r}
                      </T>
                    ))}
                  </View>
                </Row>
              </>
            ) : null}
          </Card>

          {property.nearbyPlaces?.length ? (
            <>
              <SectionTitle title="Nearby" />
              <Card>
                {property.nearbyPlaces.map((p, i) => (
                  <InfoRow key={i} label={`${p.name}${p.type ? ` · ${titleCase(p.type)}` : ''}`} value={p.distanceKm !== undefined ? `${p.distanceKm} km` : ''} />
                ))}
              </Card>
            </>
          ) : null}

          {/* Reviews */}
          <SectionTitle title="Reviews" />
          {reviews.data?.length ? (
            reviews.data.slice(0, 10).map((r: any) => (
              <Card key={r._id} style={{ marginBottom: space.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T bold>{r.userId?.name || r.user?.name || 'Guest'}</T>
                  <Row gap={3}>
                    <Star size={13} color={colors.accent} fill={colors.accent} />
                    <T v="small" bold>
                      {r.rating}
                    </T>
                  </Row>
                </Row>
                {r.comment ? <T v="small" style={{ marginTop: 4 }}>{r.comment}</T> : null}
                <T v="tiny" style={{ marginTop: 4 }}>
                  {prettyDate(r.createdAt)}
                </T>
                {r.reply ? (
                  <View style={styles.reply}>
                    <T v="tiny" bold>
                      Reply from the property
                    </T>
                    <T v="small">{r.reply}</T>
                  </View>
                ) : null}
              </Card>
            ))
          ) : (
            <T v="small">No reviews yet. Stay here and be the first to review.</T>
          )}
        </View>
      </ScrollView>

      {/* Booking bar */}
      <SafeAreaView edges={['bottom']} style={styles.bar}>
        <View style={{ flex: 1 }}>
          {breakdown ? (
            <>
              <T v="h2">{rupees(breakdown.grandTotal)}</T>
              <T v="tiny">
                for {breakdown.nights} night{breakdown.nights > 1 ? 's' : ''} · incl. taxes
              </T>
            </>
          ) : (
            <>
              <T v="h2">{barPrice ? rupees(barPrice) : '—'}</T>
              <T v="tiny">per night{room ? ` · ${room.name}` : ''}</T>
            </>
          )}
        </View>
        <Button title={!dates.checkIn || !dates.checkOut ? 'Select dates' : !whole && rooms.length && !room ? `Choose a ${unitLabel(type).toLowerCase().replace(/s$/, '')}` : 'Book now'} onPress={book} loading={booking} style={{ paddingHorizontal: space.xxl }} />
      </SafeAreaView>

      <DateRangePicker
        visible={picker}
        onClose={() => setPicker(false)}
        initialStart={dates.checkIn}
        initialEnd={dates.checkOut}
        onConfirm={(checkIn, checkOut) => setDates({ checkIn, checkOut })}
      />

      <Modal visible={gallery} transparent animationType="fade" onRequestClose={() => setGallery(false)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <SafeAreaView style={{ flex: 1 }}>
            <Pressable onPress={() => setGallery(false)} style={[styles.round, { margin: space.lg }]}>
              <X size={20} color={colors.white} />
            </Pressable>
            <FlatList
              data={images}
              horizontal
              pagingEnabled
              initialScrollIndex={Math.min(imgIndex, Math.max(images.length - 1, 0))}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              keyExtractor={(u, i) => `${u}-g-${i}`}
              renderItem={({ item }) => <Img uri={item} style={{ width, height: '100%' }} fit="contain" />}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.sm },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  counter: { position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  rating: { backgroundColor: colors.success, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amenity: { backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  room: { flexDirection: 'row', marginBottom: space.md, borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
  roomImg: { width: 100, height: '100%', minHeight: 110 },
  offer: { width: 170, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: '#FDE68A', gap: 2, ...shadow },
  reply: { marginTop: 8, padding: 10, backgroundColor: colors.bg, borderRadius: radius.sm },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});

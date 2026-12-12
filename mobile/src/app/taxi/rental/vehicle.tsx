import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, MapPin, Store, X } from 'lucide-react-native';
import { Button, Card, Chip, Field, Header, Img, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/api';
import { formatDistance, haversineMeters } from '@/lib/taxi/geo';
import { listOf, taxi } from '@/lib/taxi/api';
import { defaultPackageFor, getRental, setRental } from '@/lib/taxi/rentalStore';
import { useCurrentPlace } from '@/lib/taxi/useCurrentPlace';
import { colors, rupees, space } from '@/theme';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const sid = (v: any) => String(v?._id || v?.id || v || '');

export default function RentalVehicle() {
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const toast = useToast();
  const flow = getRental();
  const v = flow.vehicle;
  const place = useCurrentPlace();
  const [pkgId, setPkgId] = useState('');
  const [locations, setLocations] = useState<any[] | null>(null);
  const [locId, setLocId] = useState('');
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', hours: '', pickupLocation: '', dropLocation: '', seats: '1', luggage: '0', pickupDateTime: '', returnDateTime: '', notes: '' });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    (async () => {
      const [locs, stores] = await Promise.all([taxi.serviceLocations().catch(() => null), taxi.serviceStores().catch(() => null)]);
      const allLocs = listOf(locs, 'results').filter((x: any) => x.active !== false && x.status !== 'inactive');
      const allStores = listOf(stores, 'results').filter((x: any) => x.active !== false && x.status !== 'inactive');
      const allowed = new Set(v?.serviceStoreIds || []);
      const scopedStores = allowed.size ? allStores.filter((s: any) => allowed.has(sid(s))) : allStores;
      const locIds = new Set(scopedStores.map((s: any) => sid(s.service_location_id)).filter(Boolean));
      const scoped = locIds.size ? allLocs.filter((l: any) => locIds.has(sid(l))) : allLocs;
      setLocations(
        scoped.map((l: any) => {
          const id = sid(l);
          const stores = scopedStores.filter((s: any) => sid(s.service_location_id) === id);
          return {
            id,
            name: l.name || l.service_location_name || 'Service location',
            address: l.address || stores.find((s: any) => s.address)?.address || '',
            city: l.city || l.country || '',
            latitude: Number(l.latitude),
            longitude: Number(l.longitude),
            pickupPoints: stores.map((s: any) => ({ id: sid(s), name: s.name || 'Pickup point', address: s.address || '', latitude: Number(s.latitude), longitude: Number(s.longitude) })),
          };
        }),
      );
    })();
  }, [v]);

  const ranked = useMemo(() => {
    if (!locations) return [];
    return locations
      .map((l) => {
        const pts = [l, ...l.pickupPoints].filter((p: any) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
        const d = place.coords && pts.length ? Math.min(...pts.map((p: any) => haversineMeters(place.coords!, [p.longitude, p.latitude]))) : null;
        return { ...l, distanceKm: d !== null ? d / 1000 : null, distanceLabel: d !== null ? formatDistance(d) : '' };
      })
      .sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  }, [locations, place.coords]);

  if (!v) {
    router.replace('/taxi/rental');
    return null;
  }
  const rows = v.rawPricing;
  const pkg = rows.find((r: any) => String(r.id || r._id) === pkgId) || defaultPackageFor(rows, flow.duration || 'Hourly');
  const loc = ranked.find((l) => l.id === locId) || ranked[0] || null;

  const proceed = () => {
    if (!pkg) return toast('Select a rental package first', 'error');
    if (!loc) return toast('Select a pickup location', 'error');
    setRental({ selectedPackage: pkg, serviceLocation: loc });
    router.push('/taxi/rental/schedule');
  };

  const sendQuote = async () => {
    if (!quote.hours || Number(quote.hours) <= 0) return toast('Enter how many hours you need', 'error');
    if (!quote.name.trim() || !quote.phone.trim()) return toast('Add your name and phone', 'error');
    if (quote.pickupDateTime && quote.returnDateTime && new Date(quote.returnDateTime) <= new Date(quote.pickupDateTime)) return toast('End time must be after the start', 'error');
    setSending(true);
    try {
      await taxi.rentalQuote({
        vehicleTypeId: v.id,
        vehicleName: v.name,
        contactName: quote.name,
        contactPhone: quote.phone,
        contactEmail: quote.email,
        requestedHours: Number(quote.hours || 0),
        pickupLocation: quote.pickupLocation,
        dropLocation: quote.dropLocation,
        seatsNeeded: Number(quote.seats || 1),
        luggageNeeded: Number(quote.luggage || 0),
        pickupDateTime: quote.pickupDateTime || null,
        returnDateTime: quote.returnDateTime || null,
        specialRequirements: quote.notes,
      });
      toast('Custom quote request sent. We will get back to you.', 'success');
      setQuoteOpen(false);
    } catch (e) {
      toast(errorMessage(e, 'Could not send the request'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={v.name} subtitle={v.category} />
      <Screen footer={<Button title={pkg ? `Continue · ${rupees(pkg.price)}` : 'Continue'} onPress={proceed} />}>
        {v.gallery.length ? (
          <FlatList
            data={v.gallery}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${u}-${i}`}
            style={{ marginHorizontal: -space.lg, marginTop: -space.lg }}
            renderItem={({ item }) => <Img uri={item} style={{ width, height: 210, backgroundColor: '#F8FAFC' }} fit="contain" />}
          />
        ) : null}
        <T v="small" style={{ marginTop: space.md }}>
          {v.shortDescription || v.fuel}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.sm }}>
          {v.features.map((f: string) => (
            <Row key={f} gap={4} style={{ backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
              <Check size={12} color={colors.success} />
              <T v="tiny">{f}</T>
            </Row>
          ))}
        </View>

        <SectionTitle title="Choose a package" />
        {rows.length ? (
          rows.map((r: any) => {
            const on = pkg && String(r.id || r._id) === String(pkg.id || pkg._id);
            return (
              <Pressable key={String(r.id || r._id)} onPress={() => setPkgId(String(r.id || r._id))}>
                <Card style={{ marginBottom: space.sm, borderWidth: 2, borderColor: on ? colors.primary : 'transparent' }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <T bold>{r.label || `${r.durationHours} hours`}</T>
                      <T v="tiny">
                        {r.durationHours} hr{r.includedKm ? ` · ${r.includedKm} km included` : ''}
                        {r.extraHourPrice ? ` · ${rupees(r.extraHourPrice)}/extra hr` : ''}
                        {r.extraKmPrice ? ` · ${rupees(r.extraKmPrice)}/extra km` : ''}
                      </T>
                    </View>
                    <T v="h3">{rupees(r.price)}</T>
                  </Row>
                </Card>
              </Pressable>
            );
          })
        ) : (
          <T v="small">No fixed packages for this vehicle. Request a custom quote below.</T>
        )}

        <SectionTitle title="Pickup hub" />
        {locations === null ? (
          <Loading full={false} />
        ) : ranked.length ? (
          ranked.map((l) => {
            const on = loc?.id === l.id;
            return (
              <Pressable key={l.id} onPress={() => setLocId(l.id)}>
                <Card style={{ marginBottom: space.sm, borderWidth: 2, borderColor: on ? colors.primary : 'transparent' }}>
                  <Row style={{ alignItems: 'flex-start' }}>
                    <MapPin size={18} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <T bold>{l.name}</T>
                      {l.address ? <T v="small">{l.address}</T> : null}
                      {l.pickupPoints.length ? (
                        <Row gap={4} style={{ marginTop: 2 }}>
                          <Store size={12} color={colors.textMuted} />
                          <T v="tiny">{l.pickupPoints.map((p: any) => p.name).join(', ')}</T>
                        </Row>
                      ) : null}
                    </View>
                    {l.distanceLabel ? <T v="tiny" bold>{l.distanceLabel}</T> : null}
                  </Row>
                </Card>
              </Pressable>
            );
          })
        ) : (
          <T v="small">No pickup hubs are available for this vehicle right now.</T>
        )}

        <Button title="Need it longer? Request a custom quote" variant="ghost" onPress={() => setQuoteOpen(true)} style={{ marginTop: space.md }} />
        {v.advancePayment.enabled ? (
          <T v="tiny" center>
            {v.advancePayment.label}: {rupees(v.advancePayment.amount)} payable to confirm. {v.advancePayment.notes}
          </T>
        ) : null}
      </Screen>

      <Modal visible={quoteOpen} animationType="slide" onRequestClose={() => setQuoteOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
            <Row style={{ justifyContent: 'space-between', padding: space.lg }}>
              <T v="h2">Custom quote</T>
              <Pressable onPress={() => setQuoteOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </Row>
            <Screen footer={<Button title="Send request" loading={sending} onPress={sendQuote} />}>
              <Field label="Hours needed" keyboardType="number-pad" value={quote.hours} onChangeText={(x) => setQuote((q) => ({ ...q, hours: x.replace(/\D/g, '') }))} />
              <Field label="Pickup location" value={quote.pickupLocation} onChangeText={(x) => setQuote((q) => ({ ...q, pickupLocation: x }))} />
              <Field label="Drop location" value={quote.dropLocation} onChangeText={(x) => setQuote((q) => ({ ...q, dropLocation: x }))} />
              <Row>
                <Field style={{ flex: 1 }} label="Seats" keyboardType="number-pad" value={quote.seats} onChangeText={(x) => setQuote((q) => ({ ...q, seats: x.replace(/\D/g, '') }))} />
                <Field style={{ flex: 1 }} label="Bags" keyboardType="number-pad" value={quote.luggage} onChangeText={(x) => setQuote((q) => ({ ...q, luggage: x.replace(/\D/g, '') }))} />
              </Row>
              <Field label="Start (YYYY-MM-DD HH:MM)" value={quote.pickupDateTime} onChangeText={(x) => setQuote((q) => ({ ...q, pickupDateTime: x.replace(' ', 'T') }))} placeholder="2026-12-20 10:00" />
              <Field label="End (YYYY-MM-DD HH:MM)" value={quote.returnDateTime} onChangeText={(x) => setQuote((q) => ({ ...q, returnDateTime: x.replace(' ', 'T') }))} placeholder="2026-12-22 18:00" />
              <Field label="Name" value={quote.name} onChangeText={(x) => setQuote((q) => ({ ...q, name: x }))} />
              <Field label="Phone" keyboardType="number-pad" value={quote.phone} onChangeText={(x) => setQuote((q) => ({ ...q, phone: x.replace(/\D/g, '').slice(0, 10) }))} />
              <Field label="Email" keyboardType="email-address" autoCapitalize="none" value={quote.email} onChangeText={(x) => setQuote((q) => ({ ...q, email: x }))} />
              <Field label="Special requirements" multiline value={quote.notes} onChangeText={(x) => setQuote((q) => ({ ...q, notes: x }))} />
              <Row gap={6}>
                <Chip label={v.name} active />
              </Row>
            </Screen>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

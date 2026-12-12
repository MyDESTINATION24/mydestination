import React, { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, BedDouble, CalendarDays, ChevronRight, Clock, FileText, MapPin, Pencil, Phone, Users, X } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Img, InfoRow, Loading, Row, Screen, SectionTitle, statusTone, T } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/** Website PartnerPropertyDetails: photos, basics, location, amenities, rooms & price, nearby, rules, documents. */
export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [viewing, setViewing] = useState<string | null>(null);
  const { data, loading, error, reload, refresh, refreshing } = useApi(async () => {
    const res = await req.get(`/properties/${id}`);
    const property = res?.property || {};
    return {
      property,
      roomTypes: (res?.roomTypes || []) as any[],
      documents: (res?.documents?.documents || property.documents || []) as any[],
    };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorView message={error || 'Property not found'} onRetry={reload} />;
  const { property: p, roomTypes, documents } = data;
  const photos: string[] = [p.coverImage, ...(p.propertyImages || [])].filter(Boolean);
  const coords = p.location?.coordinates;
  const extra: [string, string][] = [
    p.resortType ? ['Resort type', p.resortType] : null,
    p.hostelType ? ['Hostel for', p.hostelType] : null,
    p.pgType ? ['PG for', p.pgType] : null,
    typeof p.hostLivesOnProperty === 'boolean' ? ['Host', p.hostLivesOnProperty ? 'Lives on property' : 'Does not live on property'] : null,
    p.suitability && p.suitability !== 'none' ? ['Suitability', p.suitability] : null,
  ].filter(Boolean) as [string, string][];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen edges={['bottom']} contentStyle={{ padding: 0 }} refreshing={refreshing} onRefresh={refresh}>
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {(photos.length ? photos : ['']).map((u, i) => (
              <Pressable key={`${u}-${i}`} onPress={() => u && setViewing(u)}>
                <Img uri={u} style={{ width, height: 260 }} />
              </Pressable>
            ))}
          </ScrollView>
          <SafeAreaView edges={['top']} style={styles.heroBar} pointerEvents="box-none">
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/properties'))} style={styles.round} accessibilityLabel="Back">
              <ArrowLeft size={20} color={colors.text} />
            </Pressable>
            <Badge label={p.isLive ? 'live' : p.status || 'pending'} tone={p.isLive ? 'success' : statusTone(p.status)} />
          </SafeAreaView>
          {photos.length > 1 ? (
            <View style={styles.count}>
              <T v="tiny" bold color={colors.white}>{photos.length} photos · swipe</T>
            </View>
          ) : null}
        </View>

        <View style={{ padding: space.lg }}>
          <T v="tiny" bold color={colors.primary}>{String(p.propertyType || '').toUpperCase()}</T>
          <T v="h2">{p.propertyName}</T>
          <Row gap={4} style={{ marginTop: 4 }}>
            <MapPin size={13} color={colors.textMuted} />
            <T v="small" lines={2} style={{ flex: 1 }}>{p.address?.fullAddress || [p.address?.area, p.address?.city, p.address?.state].filter(Boolean).join(', ')}</T>
          </Row>

          <Card onPress={() => router.push(`/inventory/${p._id}`)} style={styles.invBtn}>
            <CalendarDays size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <T bold color={colors.white}>Manage Inventory</T>
              <T v="tiny" color="rgba(255,255,255,0.75)">Walk-ins, OTA bookings and blocked dates</T>
            </View>
            <ChevronRight size={20} color={colors.white} />
          </Card>
          <Button title="Edit property" variant="outline" icon={<Pencil size={16} color={colors.primary} />} onPress={() => router.push(`/join/${p.propertyType}?id=${p._id}`)} />

          <SectionTitle title="Basic Info" />
          <Card>
            {p.shortDescription ? <T bold style={{ marginBottom: 6 }}>{p.shortDescription}</T> : null}
            <T v="small">{p.description || 'No description'}</T>
            {p.contactNumber ? (
              <Pressable onPress={() => Linking.openURL(`tel:${p.contactNumber}`)}>
                <Row style={{ marginTop: space.md }}>
                  <Phone size={14} color={colors.primary} />
                  <T bold color={colors.primary}>{p.contactNumber}</T>
                </Row>
              </Pressable>
            ) : null}
            {extra.map(([k, v]) => (
              <InfoRow key={k} label={k} value={v} />
            ))}
            {p.activities?.length ? <InfoRow label="Activities" value={p.activities.join(', ')} /> : null}
          </Card>

          <SectionTitle title="Location" />
          <Card>
            {['area', 'city', 'state', 'pincode', 'country'].map((k) => (p.address?.[k] ? <InfoRow key={k} label={k[0].toUpperCase() + k.slice(1)} value={String(p.address[k])} /> : null))}
            {Array.isArray(coords) && coords[0] ? (
              <Button
                title="Open in Maps"
                small
                variant="secondary"
                icon={<MapPin size={14} color={colors.primary} />}
                onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${coords[1]},${coords[0]}`)}
                style={{ marginTop: space.sm }}
              />
            ) : null}
          </Card>

          {p.amenities?.length ? (
            <>
              <SectionTitle title={`Amenities (${p.amenities.length})`} />
              <View style={styles.chips}>
                {p.amenities.map((a: any) => (
                  <View key={String(a?.name || a)} style={styles.chip}>
                    <T v="small" color={colors.text}>{String(a?.name || a)}</T>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <SectionTitle title={`Rooms & Price (${roomTypes.length})`} />
          <View style={{ gap: space.md }}>
            {roomTypes.length ? (
              roomTypes.map((rt) => (
                <Card key={rt._id} padded={false}>
                  <Row style={{ padding: space.md, alignItems: 'flex-start' }} gap={space.md}>
                    <Img uri={rt.images?.find(Boolean)} style={{ width: 64, height: 64, borderRadius: 12 }} />
                    <View style={{ flex: 1 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <T bold style={{ flex: 1 }} lines={1}>{rt.name}</T>
                        {rt.isActive === false ? <Badge label="inactive" /> : null}
                      </Row>
                      <Row gap={space.md} style={{ marginTop: 2 }}>
                        <Row gap={4}><BedDouble size={12} color={colors.textMuted} /><T v="tiny">{rt.totalInventory ?? 0} {rt.inventoryType === 'bed' ? 'beds' : rt.inventoryType === 'entire' ? 'units' : 'rooms'}</T></Row>
                        <Row gap={4}><Users size={12} color={colors.textMuted} /><T v="tiny">{rt.maxAdults ?? '-'} adults · {rt.maxChildren ?? 0} kids</T></Row>
                      </Row>
                      <Row gap={6} style={{ marginTop: 4 }}>
                        <T bold color={colors.primary}>{rupees(rt.pricePerNight)}</T>
                        {rt.originalPrice ? <T v="tiny" style={{ textDecorationLine: 'line-through' }}>{rupees(rt.originalPrice)}</T> : null}
                        <T v="tiny">/ night</T>
                      </Row>
                      {Number(rt.extraAdultPrice) || Number(rt.extraChildPrice) ? (
                        <T v="tiny">Extra adult {rupees(rt.extraAdultPrice)} · child {rupees(rt.extraChildPrice)}</T>
                      ) : null}
                    </View>
                  </Row>
                  {rt.amenities?.length ? <T v="tiny" style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>{rt.amenities.join(' · ')}</T> : null}
                </Card>
              ))
            ) : (
              <Card><T v="small">No room types yet.</T></Card>
            )}
          </View>

          {p.nearbyPlaces?.length ? (
            <>
              <SectionTitle title="Nearby" />
              <Card>
                {p.nearbyPlaces.map((n: any, i: number) => (
                  <InfoRow key={`${n.name}-${i}`} label={`${n.name} (${String(n.type || '').replace('_', ' ')})`} value={`${n.distanceKm ?? 0} km`} />
                ))}
              </Card>
            </>
          ) : null}

          <SectionTitle title="Rules & Policies" />
          <Card>
            <Row gap={space.lg}>
              <Row gap={6}><Clock size={14} color={colors.textMuted} /><T v="small">Check-in <T v="small" bold color={colors.text}>{p.checkInTime || '—'}</T></T></Row>
              <Row gap={6}><Clock size={14} color={colors.textMuted} /><T v="small">Check-out <T v="small" bold color={colors.text}>{p.checkOutTime || '—'}</T></T></Row>
            </Row>
            {p.cancellationPolicy ? <InfoRow label="Cancellation" value={p.cancellationPolicy} /> : null}
            {p.houseRules?.length ? (
              <View style={{ marginTop: space.sm }}>
                {p.houseRules.map((r: string) => (
                  <T key={r} v="small">• {r}</T>
                ))}
              </View>
            ) : null}
          </Card>

          <SectionTitle title={`Documents (${documents.length})`} />
          <Card padded={false}>
            {documents.length ? (
              documents.map((d: any, i: number) => (
                <Pressable key={`${d.type}-${i}`} onPress={() => d.fileUrl && setViewing(d.fileUrl)} style={[styles.doc, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <FileText size={18} color={colors.primary} />
                  <T style={{ flex: 1 }}>{d.name || d.type}</T>
                  <Badge label={d.fileUrl ? 'uploaded' : 'missing'} tone={d.fileUrl ? 'success' : 'warning'} />
                </Pressable>
              ))
            ) : (
              <T v="small" style={{ padding: space.lg }}>No documents uploaded.</T>
            )}
          </Card>
        </View>
      </Screen>

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={styles.viewer}>
          <Img uri={viewing} style={{ width: '100%', height: '80%', backgroundColor: 'transparent' }} fit="contain" />
          <Pressable onPress={() => setViewing(null)} style={styles.viewerClose} accessibilityLabel="Close">
            <X size={22} color={colors.white} />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  heroBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: space.lg },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  invBtn: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.primary, marginTop: space.lg, marginBottom: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  doc: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  viewerClose: { position: 'absolute', top: 48, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
});

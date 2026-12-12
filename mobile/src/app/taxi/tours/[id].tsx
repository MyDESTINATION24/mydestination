import React from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Clock, Mountain, Phone, Users, X } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Header, Img, InfoRow, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

export default function TourDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(() => taxi.tour(String(id)), [id]);
  const t = q.data;
  if (q.loading) return <Loading />;
  if (q.error || !t)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Package" />
        <ErrorView message={q.error || 'Package not found'} onRetry={q.reload} />
      </View>
    );
  const trek = t.category === 'trek';
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={t.name} subtitle={trek ? 'Trek' : 'Yatra'} />
      <Screen
        footer={
          <Row>
            <View style={{ flex: 1 }}>
              <T v="h2">{rupees(t.price)}</T>
              <T v="tiny">{t.priceType === 'per_day' ? 'per person per day' : 'per person'}</T>
            </View>
            <Button title={trek ? 'Book trek' : 'Book yatra'} onPress={() => router.push(`/taxi/tours/book/${t.id || t._id}`)} style={{ paddingHorizontal: space.xl }} />
          </Row>
        }
      >
        <Img uri={t.image} style={{ height: 200, borderRadius: 16 }} />
        <Row gap={6} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
          {t.difficulty ? <Badge label={t.difficulty} tone="info" /> : null}
          {t.packageType ? <Badge label={t.packageType} tone="neutral" /> : null}
          {t.helicopterType ? <Badge label={t.helicopterType} tone="warning" /> : null}
        </Row>
        <Card style={{ marginTop: space.md }}>
          <InfoRow label="Duration" value={t.duration || `${t.durationDays} days`} />
          {t.startPoint ? <InfoRow label="Starts from" value={t.startPoint} /> : null}
          {t.endPoint ? <InfoRow label="Ends at" value={t.endPoint} /> : null}
          {t.destinations?.length ? <InfoRow label="Covers" value={t.destinations.join(', ')} /> : null}
          {t.maxAltitudeM ? <InfoRow label="Max altitude" value={`${t.maxAltitudeM} m`} /> : null}
          {t.maxGroupSize ? <InfoRow label="Group size" value={`Up to ${t.maxGroupSize}`} /> : null}
          {t.meals ? <InfoRow label="Meals" value={String(t.meals)} /> : null}
          {t.availableSlots !== undefined && t.availableSlots !== null && String(t.availableSlots).trim() !== '' ? <InfoRow label="Slots left" value={String(t.availableSlots)} /> : null}
          {t.bestMonths?.length ? <InfoRow label="Best months" value={t.bestMonths.join(', ')} /> : null}
        </Card>

        {t.overview ? (
          <>
            <SectionTitle title="Overview" />
            <T style={{ lineHeight: 22 }} color={colors.textMuted}>
              {t.overview}
            </T>
          </>
        ) : null}

        {arr(t.itinerary).length ? (
          <>
            <SectionTitle title="Itinerary" />
            {arr(t.itinerary).map((d: any, i: number) => (
              <Card key={i} style={{ marginBottom: space.sm }}>
                <Row gap={10} style={{ alignItems: 'flex-start' }}>
                  <View style={{ backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 }}>
                    <T v="tiny" bold color={colors.white}>
                      Day {d.day || i + 1}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T bold>{d.title || d.name || `Day ${i + 1}`}</T>
                    {d.description || d.details ? <T v="small">{d.description || d.details}</T> : null}
                  </View>
                </Row>
              </Card>
            ))}
          </>
        ) : null}

        {arr(t.inclusions).length || arr(t.exclusions).length ? (
          <>
            <SectionTitle title="What's included" />
            <Card>
              {arr(t.inclusions).map((x: any, i: number) => (
                <Row key={`i${i}`} gap={8} style={{ marginBottom: 4 }}>
                  <Check size={14} color={colors.success} />
                  <T v="small" style={{ flex: 1 }}>
                    {String(x)}
                  </T>
                </Row>
              ))}
              {arr(t.exclusions).map((x: any, i: number) => (
                <Row key={`e${i}`} gap={8} style={{ marginBottom: 4 }}>
                  <X size={14} color={colors.danger} />
                  <T v="small" style={{ flex: 1 }}>
                    {String(x)}
                  </T>
                </Row>
              ))}
            </Card>
          </>
        ) : null}

        {arr(t.hotels).length ? (
          <>
            <SectionTitle title="Stays" />
            <Card>
              {arr(t.hotels).map((h: any, i: number) => (
                <InfoRow key={i} label={h.location || h.city || `Night ${i + 1}`} value={h.name || String(h)} />
              ))}
            </Card>
          </>
        ) : null}

        {trek && (t.fitnessNote || arr(t.gearToCarry).length || arr(t.gearProvided).length || t.permitsRequired) ? (
          <>
            <SectionTitle title="Before you go" />
            <Card>
              {t.fitnessNote ? <T v="small" style={{ marginBottom: 6 }}>💪 {t.fitnessNote}</T> : null}
              {arr(t.gearProvided).length ? <InfoRow label="Gear provided" value={arr(t.gearProvided).join(', ')} /> : null}
              {arr(t.gearToCarry).length ? <InfoRow label="Bring along" value={arr(t.gearToCarry).join(', ')} /> : null}
              {t.permitsRequired ? <InfoRow label="Permits" value={typeof t.permitsRequired === 'string' ? t.permitsRequired : 'Required'} /> : null}
            </Card>
          </>
        ) : null}

        {t.guide?.name ? (
          <>
            <SectionTitle title="Your guide" />
            <Card>
              <Row gap={12}>
                <Img uri={t.guide.photo} style={{ width: 52, height: 52, borderRadius: 26 }} />
                <View style={{ flex: 1 }}>
                  <T bold>{t.guide.name}</T>
                  <T v="small">
                    {[t.guide.experienceYears ? `${t.guide.experienceYears} yrs experience` : '', arr(t.guide.languages).join(', ')].filter(Boolean).join(' · ')}
                  </T>
                </View>
                {t.guide.phone ? <Button title="Call" small variant="secondary" icon={<Phone size={14} color={colors.primary} />} onPress={() => Linking.openURL(`tel:${t.guide.phone}`)} /> : null}
              </Row>
              {t.guide.bio ? <T v="small" style={{ marginTop: 8 }}>{t.guide.bio}</T> : null}
              {arr(t.guide.certifications).length ? <T v="tiny" style={{ marginTop: 6 }}>{arr(t.guide.certifications).join(' · ')}</T> : null}
            </Card>
          </>
        ) : null}
        <Row gap={6} style={{ marginTop: space.lg }}>
          {trek ? <Mountain size={14} color={colors.textMuted} /> : <Users size={14} color={colors.textMuted} />}
          <Clock size={14} color={colors.textMuted} />
          <T v="tiny">Prices include 5% GST at checkout.</T>
        </Row>
      </Screen>
    </View>
  );
}

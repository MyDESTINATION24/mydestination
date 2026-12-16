import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Eye, Sparkles, Star } from 'lucide-react-native';
import { Badge, Button, Card, Field, Img, Row, Screen, T } from '@/components/ui';
import Gallery, { useProfileSave } from '@/components/Gallery';
import ProfileGate from '@/components/ProfileGate';
import Select from '@/components/Select';
import TopBar from '@/components/TopBar';
import { colors, radius, space } from '@/theme';
import { approvalOf, useAuth } from '@/lib/auth';
import { digits, emailProblem, fetchCategories, fetchDestinations, toOptions } from '@/lib/forms';
import { Profile } from '@/lib/profile';
import { useProfile } from '@/lib/profileStore';
import { useApi } from '@/lib/useApi';

const TABS = ['Profile', 'Price', 'Project'] as const;

/** Website ProfileEditor: business details, packages, and the work gallery. */
export default function ProfileScreen() {
  const { vendor } = useAuth();
  const { loading, load } = useProfile();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Profile');
  const status = approvalOf(vendor);
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Profile" />
      <ProfileGate>
        {(p) => (
          <Screen edges={[]} refreshing={loading} onRefresh={load}>
            <Card style={styles.head}>
              <Img uri={vendor?.profileImage || p.portfolio[0]} style={styles.avatar} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="h3" lines={2}>{p.name || vendor?.name}</T>
                <T v="small">{p.category}{p.location ? ` · ${p.location}` : ''}</T>
                <Row>
                  <Badge label={status === 'approved' ? 'Verified' : status} tone={status === 'approved' ? 'success' : 'warning'} />
                  {p.rating ? <Row gap={3}><Star size={13} color="#FBBF24" fill="#FBBF24" /><T v="tiny" bold>{p.rating.toFixed(1)}</T></Row> : null}
                  <Row gap={3}><Eye size={13} color={colors.textMuted} /><T v="tiny" bold>{p.views}</T></Row>
                </Row>
              </View>
            </Card>
            <View style={styles.tabs}>
              {TABS.map((t) => (
                <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, t === tab && { backgroundColor: colors.primary }]} accessibilityRole="tab" accessibilityState={{ selected: t === tab }}>
                  <T v="label" color={t === tab ? colors.white : colors.textMuted}>{t}</T>
                </Pressable>
              ))}
            </View>
            {tab === 'Profile' ? <Details profile={p} /> : tab === 'Price' ? <Prices profile={p} /> : <Gallery profile={p} />}
          </Screen>
        )}
      </ProfileGate>
    </View>
  );
}

function Details({ profile }: { profile: Profile }) {
  const { saving, run } = useProfileSave();
  const pickFields = (p: Profile) => ({ name: p.name, category: p.category, location: p.location, experience: p.experience, contactPhone: digits(p.contactPhone), contactEmail: p.contactEmail });
  const [f, setF] = useState(() => pickFields(profile));
  useEffect(() => setF(pickFields(profile)), [profile]);
  const categories = useApi(fetchCategories);
  const places = useApi(fetchDestinations);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const errors = {
    name: f.name.trim() ? '' : 'Business name is required',
    phone: f.contactPhone.length === 10 ? '' : 'Phone number must be exactly 10 digits',
    email: f.contactEmail.trim() ? emailProblem(f.contactEmail.trim()) : 'Email is required',
  };
  const invalid = Object.values(errors).some(Boolean) || !f.category;
  return (
    <>
      <Card>
        <Field label="Business name" value={f.name} onChangeText={(name) => set({ name })} error={errors.name} />
        <Select label="Category" value={f.category} onChange={(category) => set({ category })} options={toOptions([...(categories.data || []), ...(f.category ? [f.category] : [])])} placeholder="Select category" />
        <Select label="Location" value={f.location} onChange={(location) => set({ location })} options={toOptions([...(places.data || []).map((d) => d.name), ...(f.location ? [f.location] : [])])} placeholder="Select location" />
        <Field label="Experience (years)" value={f.experience} onChangeText={(v) => set({ experience: digits(v, 2) })} keyboardType="number-pad" placeholder="e.g. 5" />
        <Field label="Contact phone" value={f.contactPhone} onChangeText={(v) => set({ contactPhone: digits(v) })} keyboardType="phone-pad" error={errors.phone} />
        <Field label="Contact email" value={f.contactEmail} onChangeText={(v) => set({ contactEmail: v.replace(/\s/g, '') })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={errors.email} />
        <Button title="Save Profile" onPress={() => run(() => ({ ...f, name: f.name.trim(), contactEmail: f.contactEmail.trim() }), 'Profile saved')} loading={saving} disabled={invalid} />
      </Card>
      <Card style={styles.link} onPress={() => router.push('/services')}>
        <Sparkles size={18} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <T bold>Services</T>
          <T v="tiny">{profile.services.length} listed</T>
        </View>
        <ChevronRight size={18} color={colors.textFaint} />
      </Card>
    </>
  );
}

function Prices({ profile }: { profile: Profile }) {
  const { saving, run } = useProfileSave();
  const fields = (p: Profile) => ({ base: p.price.base ? String(p.price.base) : '', baseFeatures: p.price.baseFeatures, premium: p.price.premium ? String(p.price.premium) : '', premiumFeatures: p.price.premiumFeatures });
  const [f, setF] = useState(() => fields(profile));
  useEffect(() => setF(fields(profile)), [profile]);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const low = !!f.premium && Number(f.premium) < Number(f.base);
  const rupee = <T bold color={colors.textMuted}>₹</T>;
  return (
    <Card>
      <T v="h3" style={{ marginBottom: space.md }}>Base Package</T>
      <Field label="Price" left={rupee} value={f.base} onChangeText={(v) => set({ base: digits(v, 9) })} keyboardType="number-pad" placeholder="e.g. 150000" error={Number(f.base) ? '' : 'Base price is required'} />
      <Field label="What's included" value={f.baseFeatures} onChangeText={(baseFeatures) => set({ baseFeatures })} multiline placeholder="e.g. 1 photographer, 200 edited photos" />
      <T v="h3" style={{ marginVertical: space.md }}>Premium Package</T>
      <Field label="Price" left={rupee} value={f.premium} onChangeText={(v) => set({ premium: digits(v, 9) })} keyboardType="number-pad" placeholder="e.g. 350000" error={low ? 'Premium package price cannot be less than the Base package price.' : ''} />
      <Field label="What's included" value={f.premiumFeatures} onChangeText={(premiumFeatures) => set({ premiumFeatures })} multiline placeholder="e.g. 2 photographers, drone, album" />
      <Button title="Save Prices" loading={saving} disabled={!Number(f.base) || low} onPress={() => run(() => ({ price: { base: Number(f.base), baseFeatures: f.baseFeatures.trim(), premium: Number(f.premium || 0), premiumFeatures: f.premiumFeatures.trim() } }), 'Prices saved')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  avatar: { width: 72, height: 72, borderRadius: 22 },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.md, padding: 4, marginVertical: space.lg, borderWidth: 1, borderColor: colors.borderSoft },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
});

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CheckCircle2, Edit2, LogOut } from 'lucide-react-native';
import { Button, Field, Row, T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import Select from '@/components/Select';
import { useToast } from '@/components/toast';
import { colors, radius, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { digits, emailProblem, fetchCategories, fetchDestinations, lettersOnly, toOptions } from '@/lib/forms';
import { Draft, useOnboarding } from '@/lib/onboarding';
import { useApi } from '@/lib/useApi';

/** Website Step1BasicInfo: account summary (editable), location, experience. Next saves progress. */
export default function BasicInfo() {
  const { draft, set, apply } = useOnboarding();
  const { signOut } = useAuth();
  const toast = useToast();
  const info = draft.basicInfo;
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft['basicInfo'], string>>>({});
  const [busy, setBusy] = useState(false);
  const categories = useApi(fetchCategories);
  const places = useApi(fetchDestinations);

  const update = (patch: Partial<Draft['basicInfo']>) => {
    set('basicInfo', { ...info, ...patch });
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, ''])) }));
  };

  const next = async () => {
    const e: typeof errors = {};
    if (!info.name.trim()) e.name = 'Business name is required';
    if (!info.category) e.category = 'Please select a category';
    if (!info.location) e.location = 'Please select a location';
    if (!info.experience) e.experience = 'Experience is required';
    if (info.phone.length !== 10) e.phone = 'Phone number must be exactly 10 digits';
    const email = info.email.trim();
    const bad = email ? emailProblem(email) : 'Email is required';
    if (bad) e.email = bad;
    setErrors(e);
    if (Object.keys(e).length) {
      if (e.name || e.category || e.phone || e.email) setEditing(true);
      return;
    }
    setBusy(true);
    try {
      await apply();
      router.push('/onboarding/portfolio');
    } catch (err) {
      toast(errorMessage(err, 'Failed to save progress. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell step={1} subtitle="Complete your business profile" onNext={next} busy={busy}>
      <View style={styles.summary}>
        <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
          <Row gap={6} style={{ flex: 1 }}>
            <CheckCircle2 size={18} color={colors.success} />
            <T v="small" bold color={colors.text}>Account details</T>
          </Row>
          <Pressable onPress={() => setEditing(!editing)} hitSlop={8} accessibilityRole="button">
            <Row gap={4}>
              <Edit2 size={13} color={colors.maroon} />
              <T v="small" bold color={colors.maroon}>{editing ? 'Hide edit' : 'Edit info'}</T>
            </Row>
          </Pressable>
        </Row>
        {[['Business name', info.name], ['Category', info.category], ['Phone number', info.phone], ['Email address', info.email]].map(([k, v]) => (
          <View key={k} style={styles.cell}>
            <T v="label">{k}</T>
            <T bold>{v || 'N/A'}</T>
          </View>
        ))}
      </View>

      {editing ? (
        <View style={{ marginBottom: space.sm }}>
          <Field label="Business name *" value={info.name} onChangeText={(v) => update({ name: lettersOnly(v) })} placeholder="e.g. Royal Lens Photography" error={errors.name} />
          <Select label="Category *" value={info.category} onChange={(category) => update({ category })} options={toOptions([...(categories.data || []), ...(info.category ? [info.category] : [])])} placeholder={categories.loading ? 'Loading…' : 'Select category'} />
          {errors.category ? <T v="small" color={colors.danger} style={styles.err}>{errors.category}</T> : null}
          <Field label="Phone number *" value={info.phone} onChangeText={(v) => update({ phone: digits(v) })} keyboardType="phone-pad" placeholder="Enter 10-digit phone" error={errors.phone} />
          <Field label="Email *" value={info.email} onChangeText={(v) => update({ email: v.replace(/\s/g, '') })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="you@business.com" error={errors.email} />
        </View>
      ) : null}

      <T v="h3" style={{ marginBottom: space.md }}>Business Details</T>
      <Select label="Location *" value={info.location} onChange={(location) => update({ location })} options={toOptions((places.data || []).map((d) => d.name))} placeholder={places.loading ? 'Loading locations…' : 'Select location'} />
      {places.error ? <T v="small" color={colors.danger} style={styles.err} onPress={places.reload}>Could not load locations. Tap to try again.</T> : null}
      {errors.location ? <T v="small" color={colors.danger} style={styles.err}>{errors.location}</T> : null}
      <Field label="Experience (years) *" value={info.experience} onChangeText={(v) => update({ experience: digits(v, 2) })} keyboardType="number-pad" placeholder="e.g. 5" error={errors.experience} />
      <Button title="Log out" small variant="ghost" icon={<LogOut size={14} color={colors.primary} />} onPress={() => signOut().then(() => router.replace('/login'))} />
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: '#F8F3F4', borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  cell: { backgroundColor: colors.white, borderRadius: 10, padding: space.md, marginBottom: 6, gap: 2 },
  err: { marginTop: -6, marginBottom: space.md },
});

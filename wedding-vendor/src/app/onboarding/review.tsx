import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Edit3 } from 'lucide-react-native';
import { Img, InfoRow, Row, T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import { PhotoGrid } from '@/components/PhotoBox';
import { useToast } from '@/components/toast';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useOnboarding } from '@/lib/onboarding';

/** Website ReviewSubmit: check everything, then POST /wedding/vendor/apply. */
export default function Review() {
  const { draft, apply } = useOnboarding();
  const { finishOnboarding, refreshMe } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { basicInfo: b, services, pricing: p, kyc, portfolio } = draft;
  const named = services.filter((s) => s.name.trim());

  const submit = async () => {
    // Photos are kept in memory only, so they are gone if Android closed the app in between.
    const missing = !b.location || !b.experience ? '/onboarding' : !named.length ? '/onboarding/services' : !Number(p.basePrice) ? '/onboarding/pricing' : !kyc.aadhar || !kyc.photo ? '/onboarding/kyc' : '';
    if (missing) {
      toast('Please complete this step before submitting.', 'error');
      router.navigate(missing as any);
      return;
    }
    setBusy(true);
    try {
      await apply();
      toast('Application submitted successfully!', 'success');
      await finishOnboarding();
      refreshMe();
      router.replace('/pending');
    } catch (e) {
      toast(errorMessage(e, 'Failed to submit application'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell step={6} title="Review & Submit" subtitle="Verify your details before submitting" nextTitle="Submit Application" onNext={submit} busy={busy}>
      <Section title="Basic Info" to="/onboarding">
        <InfoRow label="Business name" value={b.name || '—'} bold />
        <InfoRow label="Category" value={b.category || '—'} />
        <InfoRow label="Location" value={b.location || '—'} />
        <InfoRow label="Experience" value={b.experience ? `${b.experience} years` : '—'} />
        <InfoRow label="Phone" value={b.phone || '—'} />
        <InfoRow label="Email" value={b.email || '—'} />
      </Section>
      <Section title="Portfolio" to="/onboarding/portfolio">
        {portfolio.length ? <PhotoGrid photos={portfolio} /> : <T v="small">No photos added</T>}
      </Section>
      <Section title="Services" to="/onboarding/services">
        {named.length ? named.map((s, i) => (
          <View key={i} style={{ marginBottom: space.sm }}>
            <T bold>{s.name}</T>
            {s.description ? <T v="small">{s.description}</T> : null}
          </View>
        )) : <T v="small">No services added</T>}
      </Section>
      <Section title="Pricing" to="/onboarding/pricing">
        <InfoRow label="Base package" value={p.basePrice ? rupees(p.basePrice) : '—'} bold />
        <InfoRow label="Premium package" value={p.premiumPrice ? rupees(p.premiumPrice) : '—'} />
        {p.description ? <T v="small">{p.description}</T> : null}
      </Section>
      <Section title="KYC Verification" to="/onboarding/kyc">
        <Row gap={space.md}>
          {([['Aadhaar', kyc.aadhar, true], ['Photo', kyc.photo, true], ['PAN', kyc.pan, false]] as const).map(([label, uri, required]) => (
            <View key={label} style={{ flex: 1, gap: 4 }}>
              <T v="label">{label}</T>
              {uri ? <Img uri={uri} style={styles.doc} /> : <T v="small" color={required ? colors.danger : colors.textMuted}>{required ? 'Not uploaded' : 'Optional'}</T>}
            </View>
          ))}
        </Row>
      </Section>
    </OnboardingShell>
  );
}

function Section({ title, to, children }: { title: string; to: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <T v="label" color={colors.text}>{title}</T>
        <Pressable onPress={() => router.navigate(to as any)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Edit ${title}`}>
          <Row gap={4}>
            <Edit3 size={12} color={colors.maroon} />
            <T v="small" bold color={colors.maroon}>Edit</T>
          </Row>
        </Pressable>
      </Row>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#F8F3F4', borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  doc: { width: '100%', height: 64, borderRadius: 10 },
});

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Button, Card, Header, Loading, Row, Screen, T } from './ui';
import { colors, space } from '@/theme';
import { useOnboarding } from '@/lib/onboarding';

const STEPS = ['Basic Info', 'Portfolio', 'Services', 'Pricing', 'KYC', 'Review'];

/** Website onboarding frame: title, numbered progress bar, card and Back / Next. */
export default function OnboardingShell({
  step,
  title = 'Vendor Registration',
  subtitle,
  children,
  nextTitle = 'Next',
  onNext,
  busy,
}: {
  step: number;
  title?: string;
  subtitle: string;
  children: React.ReactNode;
  nextTitle?: string;
  onNext: () => void;
  busy?: boolean;
}) {
  const { loaded } = useOnboarding();
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFAFB' }}>
      <Header title={title} subtitle={subtitle} back={step > 1} />
      {!loaded ? (
        <Loading />
      ) : (
        <Screen
          style={{ backgroundColor: '#FFFAFB' }}
          footer={
            <Row gap={space.md}>
              {step > 1 ? <Button title="Back" variant="secondary" icon={<ChevronLeft size={16} color={colors.primary} />} onPress={() => router.back()} disabled={busy} style={{ flex: 1 }} /> : null}
              <Button title={nextTitle} variant="maroon" icon={step < STEPS.length ? <ChevronRight size={16} color={colors.white} /> : undefined} onPress={onNext} loading={busy} style={{ flex: 2 }} />
            </Row>
          }
        >
          <View style={styles.bar} accessibilityLabel={`Step ${step} of ${STEPS.length}: ${STEPS[step - 1]}`}>
            {STEPS.map((label, i) => {
              const n = i + 1;
              const on = step >= n;
              return (
                <View key={label} style={styles.step}>
                  {i > 0 ? <View style={[styles.line, on && { backgroundColor: colors.maroon }]} /> : null}
                  <View style={[styles.dot, on && { backgroundColor: colors.maroon }]}>
                    {step > n ? <Check size={14} color={colors.white} /> : <T v="small" bold color={on ? colors.white : colors.textMuted}>{n}</T>}
                  </View>
                  <T style={{ fontSize: 9 }} bold={step === n} color={step === n ? colors.maroon : colors.textMuted} center>{label}</T>
                </View>
              );
            })}
          </View>
          <Card>{children}</Card>
        </Screen>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', marginBottom: space.lg },
  step: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F4EFF0', alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 12.5, left: '-50%', right: '50%', marginHorizontal: 14, height: 3, backgroundColor: '#F4EFF0' },
});

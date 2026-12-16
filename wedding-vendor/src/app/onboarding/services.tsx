import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Plus, Trash2 } from 'lucide-react-native';
import { Button, Field, Row, T } from '@/components/ui';
import OnboardingShell from '@/components/OnboardingShell';
import { colors, radius, space } from '@/theme';
import { useOnboarding } from '@/lib/onboarding';

/** Website Step3Services: at least one named service. */
export default function Services() {
  const { draft, set } = useOnboarding();
  const [error, setError] = useState('');
  const list = draft.services;
  const update = (i: number, patch: Partial<(typeof list)[0]>) => {
    setError('');
    set('services', list.map((s, x) => (x === i ? { ...s, ...patch } : s)));
  };
  const next = () => {
    if (!list.some((s) => s.name.trim())) return setError('Please add at least one service.');
    router.push('/onboarding/pricing');
  };
  return (
    <OnboardingShell step={3} subtitle="Tell couples what you offer" onNext={next}>
      <T v="h3" style={{ marginBottom: space.md }}>Your Services</T>
      {list.map((s, i) => (
        <View key={i} style={styles.item}>
          <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
            <T v="label" color={colors.maroon}>Service {i + 1}</T>
            {list.length > 1 ? (
              <Pressable onPress={() => set('services', list.filter((_, x) => x !== i))} hitSlop={10} accessibilityLabel={`Remove service ${i + 1}`}>
                <Trash2 size={16} color={colors.danger} />
              </Pressable>
            ) : null}
          </Row>
          <Field accessibilityLabel={`Service ${i + 1} name`} value={s.name} onChangeText={(name) => update(i, { name })} placeholder="Service name (e.g. Pre-Wedding Shoot)" />
          <Field accessibilityLabel={`Service ${i + 1} description`} value={s.description} onChangeText={(description) => update(i, { description })} placeholder="Brief description of what this service includes…" multiline />
        </View>
      ))}
      <Button title="Add Another Service" variant="outline" icon={<Plus size={16} color={colors.primary} />} disabled={!list[list.length - 1]?.name.trim()} onPress={() => set('services', [...list, { name: '', description: '' }])} style={{ borderStyle: 'dashed' }} />
      {error ? <T v="small" color={colors.danger} style={{ marginTop: space.md }}>{error}</T> : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: '#F8F3F4', borderRadius: radius.md, padding: space.md, paddingBottom: 0, marginBottom: space.md },
});

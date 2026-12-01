import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '@/theme';

export default function SegmentTabs<T extends string>({
  tabs,
  value,
  onChange,
  scroll,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  scroll?: boolean;
}) {
  const items = tabs.map((t) => {
    const active = t.id === value;
    return (
      <Pressable key={t.id} onPress={() => onChange(t.id)} style={[styles.tab, !scroll && { flex: 1 }, active && styles.active]}>
        <Text style={[styles.label, active && { color: colors.white }]} numberOfLines={1}>
          {t.label}
        </Text>
      </Pressable>
    );
  });
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.wrap, { gap: 6 }]}>
        {items}
      </ScrollView>
    );
  }
  return <View style={[styles.wrap, styles.box]}>{items}</View>;
}

const styles = StyleSheet.create({
  wrap: { padding: 4 },
  box: { flexDirection: 'row', backgroundColor: colors.primarySoft, borderRadius: radius.md, marginHorizontal: space.lg, marginVertical: space.md },
  tab: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.sm, alignItems: 'center' },
  active: { backgroundColor: colors.primary },
  label: { fontSize: 13, fontWeight: '700', color: colors.primary },
});

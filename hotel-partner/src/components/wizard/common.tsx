import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { T } from '../ui';
import { colors, radius, space } from '@/theme';
import { PropertyForm, RoomType } from '@/lib/propertyForm';
import { TypeConfig } from '@/lib/propertyTypes';

export type StepProps = {
  cfg: TypeConfig;
  form: PropertyForm;
  set: (patch: Partial<PropertyForm>) => void;
  rooms: RoomType[];
  setRooms: (next: RoomType[]) => void;
  setError: (msg: string) => void;
};

export const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Multi-select tiles (amenities, rules, activities). */
export function CheckGrid({ options, value, onChange }: { options: string[]; value: string[]; onChange: (next: string[]) => void }) {
  return (
    <View style={styles.grid}>
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <Pressable key={o} onPress={() => onChange(toggle(value, o))} style={[styles.tile, on && styles.tileOn]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
            <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={12} color={colors.white} /> : null}</View>
            <T v="small" bold={on} color={on ? colors.primary : colors.text} style={{ flex: 1 }} lines={2}>
              {o}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Single choice as pills. */
export function Segmented({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segItem, on && styles.segOn]}>
            <T v="small" bold color={on ? colors.primary : colors.textMuted} center>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
      {children}
    </T>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  box: { width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  seg: { flexDirection: 'row', backgroundColor: colors.border, borderRadius: radius.md, padding: 3, marginBottom: space.md },
  segItem: { flex: 1, paddingVertical: 9, borderRadius: radius.sm },
  segOn: { backgroundColor: colors.card },
});

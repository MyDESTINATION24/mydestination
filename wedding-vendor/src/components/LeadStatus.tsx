import React from 'react';
import { StyleSheet, View } from 'react-native';
import { T } from './ui';

/** Website STATUS_CONFIG colours. */
const TONES: Record<string, [string, string]> = {
  New: ['#EFF6FF', '#2563EB'],
  Contacted: ['#ECFDF5', '#059669'],
  Accepted: ['#F5F3FF', '#7C3AED'],
  Booked: ['#FFFBEB', '#B45309'],
  Completed: ['#ECFDF5', '#047857'],
  Lost: ['#FFF1F2', '#E11D48'],
};

export default function LeadStatus({ status }: { status: string }) {
  const [bg, fg] = TONES[status] || TONES.New;
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <T v="label" color={fg} style={{ fontSize: 9, letterSpacing: 0.6 }}>{status}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});

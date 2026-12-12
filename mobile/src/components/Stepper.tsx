import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { Row, T } from './ui';
import { colors } from '@/theme';

export default function Stepper({
  label,
  hint,
  value,
  min = 0,
  max = 99,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }}>
      <View style={{ flex: 1 }}>
        <T bold>{label}</T>
        {hint ? <T v="tiny">{hint}</T> : null}
      </View>
      <Row gap={14}>
        <Pressable disabled={value <= min} onPress={() => onChange(value - 1)} style={[styles.btn, value <= min && styles.off]} accessibilityLabel={`Fewer ${label}`}>
          <Minus size={16} color={colors.primary} />
        </Pressable>
        <T v="h3" style={{ minWidth: 22, textAlign: 'center' }}>
          {value}
        </T>
        <Pressable disabled={value >= max} onPress={() => onChange(value + 1)} style={[styles.btn, value >= max && styles.off]} accessibilityLabel={`More ${label}`}>
          <Plus size={16} color={colors.primary} />
        </Pressable>
      </Row>
    </Row>
  );
}

const styles = StyleSheet.create({
  btn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
});

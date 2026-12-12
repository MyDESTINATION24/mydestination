import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { T } from './ui';
import { colors, radius, space } from '@/theme';

export type Option = { value: string; label: string; sub?: string };

/** A form "select": tap to pick one option from a bottom sheet. */
export default function Select({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  disabled,
}: {
  label?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? (
        <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
          {label}
        </T>
      ) : null}
      <Pressable disabled={disabled} onPress={() => setOpen(true)} style={[styles.input, disabled && { opacity: 0.5 }]}>
        <T style={{ flex: 1 }} color={selected ? colors.text : colors.textFaint} lines={1}>
          {selected?.label || placeholder}
        </T>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.sheetHead}>
            <T v="h3" style={{ flex: 1 }}>
              {label || placeholder}
            </T>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <X size={22} color={colors.text} />
            </Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            ListEmptyComponent={<T v="small" style={{ padding: space.lg }}>No options available</T>}
            renderItem={({ item }) => (
              <Pressable
                style={styles.option}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                <View style={{ flex: 1 }}>
                  <T bold={item.value === value}>{item.label}</T>
                  {item.sub ? <T v="tiny">{item.sub}</T> : null}
                </View>
                {item.value === value ? <Check size={18} color={colors.success} /> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 48,
  },
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '70%',
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

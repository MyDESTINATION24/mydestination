import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { X } from 'lucide-react-native';
import { Button, Field, T } from './ui';
import { colors, radius, space } from '@/theme';

/** Bottom sheet with a title, note, an amount field and one action. */
export default function AmountSheet({
  open,
  title,
  note,
  action,
  hint,
  error,
  loading,
  onSubmit,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  note?: string;
  action: string;
  hint?: (amount: number) => string | undefined;
  error?: (amount: number) => string | undefined;
  loading?: boolean;
  onSubmit: (amount: number) => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const [value, setValue] = useState('');
  useEffect(() => {
    if (open) setValue('');
  }, [open]);
  const n = Number(value || 0);
  const err = value ? error?.(n) : undefined;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm }}>
            <T v="h3" style={{ flex: 1 }}>{title}</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          {note ? <T v="small" style={{ marginBottom: space.lg }}>{note}</T> : null}
          {children ?? (
            <>
              <Field
                label="Amount (₹)"
                value={value}
                onChangeText={(v) => setValue(v.replace(/[^0-9]/g, '').slice(0, 7))}
                keyboardType="number-pad"
                placeholder="0"
                autoFocus
                error={err}
              />
              {!err && hint?.(n) ? <T v="tiny" style={{ marginTop: -6, marginBottom: space.md }}>{hint(n)}</T> : null}
              <Button title={action} onPress={() => onSubmit(n)} loading={loading} disabled={!n || !!err} />
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: 36 },
});

import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { X } from 'lucide-react-native';
import OtpInput from './OtpInput';
import { Button, T } from './ui';
import { colors, radius, space } from '@/theme';

/** Website OtpPromptModal: 6-digit code for a phone, with resend after 60 s. */
export default function OtpSheet({
  open,
  phone,
  title = 'Verify your mobile number',
  loading,
  onSubmit,
  onResend,
  onClose,
}: {
  open: boolean;
  phone: string;
  title?: string;
  loading?: boolean;
  onSubmit: (otp: string) => void;
  onResend: () => void;
  onClose: () => void;
}) {
  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(60);
  useEffect(() => {
    if (open) {
      setOtp('');
      setTimer(60);
    }
  }, [open]);
  useEffect(() => {
    if (!open || timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [open, timer]);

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
          <T v="small" style={{ marginBottom: space.lg }}>Enter the 6-digit code sent to +91 {phone}</T>
          <OtpInput value={otp} onChange={setOtp} length={6} />
          <Button title="Verify" onPress={() => onSubmit(otp)} loading={loading} disabled={otp.length !== 6} style={{ marginTop: space.xl }} />
          <View style={{ alignItems: 'center', marginTop: space.lg }}>
            {timer > 0 ? (
              <T v="small">Resend in {timer}s</T>
            ) : (
              <T v="small" bold color={colors.primary} onPress={() => { setTimer(60); onResend(); }}>
                Resend OTP
              </T>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: 36 },
});

import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { X } from 'lucide-react-native';
import { Button, Row, T } from './ui';
import { useToast } from './toast';
import { api, errorMessage } from '@/lib/api';
import { colors, radius, space } from '@/theme';

/** "Enter Referral Code" dialog for customers who skipped it at signup. */
export default function ApplyReferralModal({ visible, onClose, onApplied }: { visible: boolean; onClose: () => void; onApplied?: () => void }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const value = code.trim().toUpperCase();
    if (value.length < 4) return setError('Enter a valid referral code');
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/referrals/apply', { referralCode: value }).then((r) => r.data);
      toast(res?.message || 'Referral code applied!', 'success');
      setCode('');
      onApplied?.();
      onClose();
    } catch (e) {
      setError(errorMessage(e, 'This referral code could not be applied'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
            <T v="h3">Enter Referral Code:</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </Row>
          <TextInput
            value={code}
            onChangeText={(v) => {
              setCode(v.replace(/\s/g, '').toUpperCase());
              setError('');
            }}
            placeholder="Enter Code"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="characters"
            autoFocus
            maxLength={20}
            style={styles.input}
            onSubmitEditing={submit}
          />
          {error ? (
            <T v="small" color={colors.danger} style={{ marginTop: 6 }}>
              {error}
            </T>
          ) : null}
          <Button title="Submit" loading={loading} onPress={submit} style={{ marginTop: space.xl, borderRadius: radius.pill, backgroundColor: '#5BBE8C', borderColor: '#5BBE8C' }} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl },
  input: { fontSize: 17, fontWeight: '700', color: colors.text, borderBottomWidth: 2, borderBottomColor: colors.text, paddingVertical: 10, letterSpacing: 1.5 },
});

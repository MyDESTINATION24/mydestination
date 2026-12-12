import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Send, X } from 'lucide-react-native';
import { Field, Img, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { wedding } from '@/lib/weddingApi';
import { colors, radius, space } from '@/theme';
import { StarInput, W, WButton } from './kit';

export const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/** Bottom sheet with a title and close button. */
export function Sheet({ visible, onClose, title, subtitle, children }: { visible: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={onClose} />
        <View style={styles.sheet}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: space.md }}>
            <View style={{ flex: 1 }}>
              <T v="h2">{title}</T>
              {subtitle ? <T v="small">{subtitle}</T> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <X size={22} color={colors.textMuted} />
            </Pressable>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** "Request a proposal" (QuoteRequestModal on the website). */
export function QuoteSheet(props: { visible: boolean; onClose: () => void; name?: string; targetId: string; targetType?: 'Vendor' | 'Venue' }) {
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title="Request a proposal" subtitle={props.name ? `From ${props.name}` : undefined}>
      {/* Mounted only while open, so the form starts from the signed-in user's details each time. */}
      {props.visible ? <QuoteForm {...props} /> : null}
    </Sheet>
  );
}

function QuoteForm({ onClose, targetId, targetType = 'Vendor' }: { onClose: () => void; targetId: string; targetType?: 'Vendor' | 'Venue' }) {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: String(user?.phone || '').replace(/\D/g, '').slice(-10), message: '' });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) return toast('Please fill in your name, email and phone', 'error');
    if (!EMAIL_RE.test(form.email.trim())) return toast('Please enter a valid email', 'error');
    setBusy(true);
    try {
      await wedding.createEnquiry({ ...form, targetType, targetId, budget: 'Flexible' });
      toast("Request sent! We'll get back to you shortly.", 'success');
      onClose();
    } catch (e) {
      toast(errorMessage(e, 'Failed to send request'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Field label="Your name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
      <Field label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v.trim() })} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" />
      <Field label="Message" value={form.message} onChangeText={(v) => setForm({ ...form, message: v })} multiline />
      <WButton title="Send request" loading={busy} onPress={submit} icon={<Send size={16} color={colors.white} />} />
    </>
  );
}

/** "Share your love story" (TestimonialForm). Admin reviews it before it shows. */
export function TestimonialSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', location: '', text: '', rating: 5, image: '' });
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast('Allow photo access to add a picture', 'error');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true });
    const a = res.canceled ? null : res.assets?.[0];
    if (a?.base64) setForm((f) => ({ ...f, image: `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}` }));
  };

  const submit = async () => {
    if (!form.name.trim() || !form.text.trim() || !form.location.trim()) return toast('Please fill in all fields', 'error');
    setBusy(true);
    try {
      await wedding.submitTestimonial(form);
      toast('Thank you! Your story has been submitted for review.', 'success');
      setForm({ name: '', location: '', text: '', rating: 5, image: '' });
      onClose();
    } catch (e) {
      toast(errorMessage(e, 'Failed to submit testimonial'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Share your love story" subtitle="We'd love to hear about your special day!">
      <Field label="Your names" placeholder="e.g. Tara & Jay" value={form.name} onChangeText={(v) => setForm({ ...form, name: v.replace(/[^a-zA-Z\s&'-]/g, '') })} />
      <Field label="Location / theme" placeholder="e.g. Goa Beach Wedding" value={form.location} onChangeText={(v) => setForm({ ...form, location: v.replace(/[^a-zA-Z\s,.-]/g, '') })} />
      <Field label="Your story" placeholder="Tell us about your experience..." value={form.text} onChangeText={(v) => setForm({ ...form, text: v })} multiline />
      <Row style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
        <View>
          <T v="small" bold color={colors.text} style={{ marginBottom: 6 }}>
            Rating
          </T>
          <StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
        </View>
        <Pressable onPress={pick} style={styles.photo} accessibilityLabel="Add a photo">
          {form.image ? <Img uri={form.image} style={{ width: '100%', height: '100%', borderRadius: radius.md }} /> : <Camera size={22} color={W.primary} />}
        </Pressable>
      </Row>
      <WButton title="Send my story" loading={busy} onPress={submit} icon={<Send size={16} color={colors.white} />} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xl, paddingBottom: space.xxl, maxHeight: '88%' },
  photo: { width: 64, height: 64, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: W.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: W.soft },
});

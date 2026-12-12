import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { CheckCircle, Mail, Phone } from 'lucide-react-native';
import { Button, Card, Field, Header, Row, Screen, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/config';

/** Website PartnerContact: message the My Destination team (POST /contact/partner). */
export default function Contact() {
  const { partner } = useAuth();
  const [form, setForm] = useState({ name: partner?.name || '', email: partner?.email || '', phone: partner?.phone || '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setError('');
    if (!form.name.trim() || !form.subject.trim() || !form.message.trim()) return setError('Please fill all required fields.');
    setBusy(true);
    try {
      await req.post('/contact/partner', form);
      setSent(true);
      setForm((f) => ({ ...f, subject: '', message: '' }));
    } catch (e) {
      setError(errorMessage(e, 'Could not send your message'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Header title="Contact My Destination" subtitle="Partner team" />
      <Screen>
        <Row gap={space.md} style={{ marginBottom: space.lg }}>
          <Card style={{ flex: 1, padding: space.md }} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
            <Mail size={18} color={colors.primary} />
            <T v="tiny" bold style={{ marginTop: 4 }}>{SUPPORT_EMAIL}</T>
          </Card>
          <Card style={{ flex: 1, padding: space.md }} onPress={() => Linking.openURL(`tel:+91${SUPPORT_PHONE}`)}>
            <Phone size={18} color={colors.primary} />
            <T v="tiny" bold style={{ marginTop: 4 }}>+91 {SUPPORT_PHONE}</T>
          </Card>
        </Row>
        {sent ? (
          <Card style={{ alignItems: 'center', marginBottom: space.lg, backgroundColor: colors.successSoft }}>
            <CheckCircle size={28} color={colors.success} />
            <T bold center style={{ marginTop: space.sm }}>Your message has been sent to the My Destination team.</T>
          </Card>
        ) : null}
        <Field label="Name *" value={form.name} onChangeText={(v) => set('name', v)} />
        <Field label="Email" value={form.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Phone" value={form.phone} onChangeText={(v) => set('phone', v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" />
        <Field label="Subject *" value={form.subject} onChangeText={(v) => set('subject', v)} />
        <Field label="Message *" value={form.message} onChangeText={(v) => set('message', v)} multiline />
        {error ? <T v="small" bold color={colors.danger} style={{ marginBottom: space.md }}>{error}</T> : null}
        <Button title="Send message" onPress={submit} loading={busy} />
        <View style={{ height: space.xl }} />
      </Screen>
    </>
  );
}

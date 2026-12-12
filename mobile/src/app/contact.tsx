import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react-native';
import { Button, Card, Field, Header, ListItem, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { userApi } from '@/lib/userApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function Contact() {
  const { user } = useAuth();
  const toast = useToast();
  const info = useApi(() => userApi.contactInfo().catch(() => ({})));
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const c = (info.data || {}) as any;
  const phone = String(c.phone || '').trim();
  const email = String(c.email || '').trim();
  const address = String(c.address || '').trim();
  const whatsapp = String(c.whatsapp || c.phone || '').replace(/\D/g, '');

  const send = async () => {
    if (!form.name.trim() || !form.message.trim()) return toast('Please add your name and a message', 'error');
    if (!form.email.trim() && !form.phone.trim()) return toast('Add an email or phone so we can reply', 'error');
    setSending(true);
    try {
      await userApi.submitContact({ ...form, name: form.name.trim(), message: form.message.trim() });
      toast('Message sent. We will get back to you soon.', 'success');
      setForm((f) => ({ ...f, subject: '', message: '' }));
    } catch (e) {
      toast(errorMessage(e, 'Could not send your message'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Contact us" />
      <Screen>
        <Card padded={false}>
          {phone ? <ListItem title="Call us" subtitle={phone} left={<Phone size={18} color={colors.primary} />} onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
          {whatsapp ? (
            <ListItem title="WhatsApp" subtitle="Chat with our team" left={<MessageCircle size={18} color={colors.primary} />} onPress={() => Linking.openURL(`https://wa.me/${whatsapp.length === 10 ? `91${whatsapp}` : whatsapp}`)} />
          ) : null}
          {email ? <ListItem title="Email" subtitle={email} left={<Mail size={18} color={colors.primary} />} onPress={() => Linking.openURL(`mailto:${email}`)} /> : null}
          {address ? (
            <ListItem title="Office" subtitle={address} left={<MapPin size={18} color={colors.primary} />} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`)} />
          ) : null}
          {!phone && !email && !address && !info.loading ? <T v="small" style={{ padding: space.lg }}>Contact details are not available right now. Send us a message below.</T> : null}
        </Card>

        <SectionTitle title="Send a message" />
        <Card>
          <Field label="Name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
          <Field label="Email" value={form.email} keyboardType="email-address" autoCapitalize="none" onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} />
          <Field label="Phone" value={form.phone} keyboardType="number-pad" onChangeText={(v) => setForm((f) => ({ ...f, phone: v.replace(/\D/g, '').slice(0, 10) }))} />
          <Field label="Subject" value={form.subject} onChangeText={(v) => setForm((f) => ({ ...f, subject: v }))} />
          <Field label="Message" value={form.message} multiline onChangeText={(v) => setForm((f) => ({ ...f, message: v }))} placeholder="How can we help?" />
          <Button title="Send message" icon={<Send size={16} color={colors.white} />} loading={sending} onPress={send} />
        </Card>
      </Screen>
    </View>
  );
}

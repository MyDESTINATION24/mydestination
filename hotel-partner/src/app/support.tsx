import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp, Mail, MessageCircle, Phone, Send } from 'lucide-react-native';
import { Button, Card, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { listOf, req } from '@/lib/api';
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/config';
import { useApi } from '@/lib/useApi';

/** Website PartnerSupport: WhatsApp / call / email, partner FAQs (GET /faqs?audience=partner). */
export default function Support() {
  const { data, loading } = useApi(async () => listOf(await req.get('/faqs', { params: { audience: 'partner' } }).catch(() => []), 'faqs'));
  return (
    <>
      <Header title="Help & Support" subtitle="We're here for you" />
      <Screen>
        <Row gap={space.md}>
          <Card style={styles.action} onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}`)}>
            <MessageCircle size={24} color={colors.success} />
            <T bold>WhatsApp</T>
            <T v="tiny">Chat with us</T>
          </Card>
          <Card style={styles.action} onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}>
            <Phone size={24} color={colors.primary} />
            <T bold>Call</T>
            <T v="tiny">{SUPPORT_PHONE}</T>
          </Card>
        </Row>
        <Button title="Send us a message" variant="outline" icon={<Send size={16} color={colors.primary} />} onPress={() => router.push('/contact')} style={{ marginTop: space.md }} />

        <SectionTitle title="Frequently asked questions" />
        {loading ? (
          <Loading full={false} />
        ) : data?.length ? (
          <Card padded={false}>
            {data.map((f, i) => (
              <Faq key={f._id || i} q={f.question} a={f.answer} first={i === 0} />
            ))}
          </Card>
        ) : (
          <Card><T v="small">No FAQs yet. Reach us on WhatsApp or call and we'll help.</T></Card>
        )}

        <Pressable onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={{ alignItems: 'center', marginTop: space.xl }}>
          <Row gap={6}>
            <Mail size={14} color={colors.primary} />
            <T v="small" bold color={colors.primary}>{SUPPORT_EMAIL}</T>
          </Row>
        </Pressable>
      </Screen>
    </>
  );
}

function Faq({ q, a, first }: { q: string; a: string; first?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen(!open)} style={[styles.faq, !first && styles.border]}>
      <Row style={{ alignItems: 'flex-start' }}>
        <T bold style={{ flex: 1 }}>{q}</T>
        {open ? <ChevronUp size={18} color={colors.textMuted} /> : <ChevronDown size={18} color={colors.textMuted} />}
      </Row>
      {open ? <T v="small" style={{ marginTop: space.sm }}>{a}</T> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1, alignItems: 'center', gap: 4 },
  faq: { padding: space.lg },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

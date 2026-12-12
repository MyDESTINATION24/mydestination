import React, { useState } from 'react';
import { LayoutAnimation, Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp, FileText, HelpCircle, MessageCircle, MessagesSquare, Phone } from 'lucide-react-native';
import { Card, Header, ListItem, Screen, SectionTitle, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { SITE_URL } from '@/lib/config';

const FAQS = [
  { q: 'How is payout calculated?', a: 'Based on distance, base fare and trip time. Commission is deducted from your wallet after each completed trip.' },
  { q: 'What to do in an accident?', a: 'Press SOS from Security & SOS immediately, call 112 and then contact support.' },
  { q: 'How to change active vehicle?', a: 'Go to Vehicle details from your profile and update the vehicle information.' },
  { q: 'Why am I not getting rides?', a: 'Make sure you are online, your documents are approved, location is on and your wallet balance is above the minimum.' },
];

/** Website driver Support hub: WhatsApp, call, live chat with admin and FAQs. */
export default function Support() {
  const [open, setOpen] = useState<number | null>(null);
  const tile = (label: string, icon: React.ReactNode, bg: string, onPress: () => void) => (
    <Pressable onPress={onPress} style={{ flex: 1, backgroundColor: bg, borderRadius: radius.lg, padding: space.lg, alignItems: 'center', gap: space.sm }}>
      {icon}
      <T v="tiny" bold center color={colors.text}>
        {label}
      </T>
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <Header title="Support hub" />
      <Screen contentStyle={{ padding: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {tile('WhatsApp', <MessageCircle size={24} color={colors.success} />, colors.successSoft, () => Linking.openURL('https://wa.me/918006787878'))}
          {tile('Call agent', <Phone size={24} color={colors.info} />, colors.infoSoft, () => Linking.openURL('tel:1800123456'))}
          {tile('Live chat', <MessagesSquare size={24} color={colors.maroon} />, colors.accentSoft, () => router.push('/settings/support-chat'))}
        </View>
        <SectionTitle title="Troubleshooting" />
        {FAQS.map((f, i) => (
          <Card
            key={f.q}
            onPress={() => {
              LayoutAnimation.easeInEaseOut();
              setOpen(open === i ? null : i);
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <HelpCircle size={18} color={colors.textMuted} />
              <T bold style={{ flex: 1 }}>
                {f.q}
              </T>
              {open === i ? <ChevronUp size={18} color={colors.textMuted} /> : <ChevronDown size={18} color={colors.textMuted} />}
            </View>
            {open === i ? (
              <T v="small" style={{ marginTop: space.sm }}>
                {f.a}
              </T>
            ) : null}
          </Card>
        ))}
        <Card style={{ padding: 0 }}>
          <ListItem title="Privacy policy" left={<FileText size={18} color={colors.textMuted} />} onPress={() => Linking.openURL(`${SITE_URL}/privacy`)} />
          <ListItem title="Terms of service" left={<FileText size={18} color={colors.textMuted} />} onPress={() => Linking.openURL(`${SITE_URL}/terms`)} />
        </Card>
      </Screen>
    </View>
  );
}

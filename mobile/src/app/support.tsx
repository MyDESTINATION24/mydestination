import React, { useState } from 'react';
import { LayoutAnimation, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp, HelpCircle, MessageCircle } from 'lucide-react-native';
import { Button, Card, Empty, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { userApi } from '@/lib/userApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function Support() {
  const q = useApi(() => userApi.faqs('user').catch(() => []));
  const [open, setOpen] = useState<string | null>(null);
  const faqs = (q.data || []) as any[];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Help & support" />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <Card style={{ backgroundColor: colors.primary }}>
          <T v="h3" color={colors.white}>
            How can we help?
          </T>
          <T v="small" color="#D7EFE4" style={{ marginTop: 4 }}>
            Our team is here for bookings, payments, refunds and anything else.
          </T>
          <Button title="Contact support" variant="secondary" icon={<MessageCircle size={16} color={colors.primary} />} style={{ marginTop: space.md }} onPress={() => router.push('/contact')} />
        </Card>

        <SectionTitle title="Frequently asked questions" />
        {q.loading ? (
          <Loading full={false} />
        ) : faqs.length ? (
          faqs.map((f) => {
            const id = String(f._id || f.question);
            const isOpen = open === id;
            return (
              <Card key={id} style={{ marginBottom: space.sm }}>
                <Pressable
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setOpen(isOpen ? null : id);
                  }}
                >
                  <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <T bold style={{ flex: 1, paddingRight: 8 }}>
                      {f.question}
                    </T>
                    {isOpen ? <ChevronUp size={18} color={colors.textMuted} /> : <ChevronDown size={18} color={colors.textMuted} />}
                  </Row>
                  {isOpen ? (
                    <T v="small" style={{ marginTop: 8, lineHeight: 20 }}>
                      {f.answer}
                    </T>
                  ) : null}
                </Pressable>
              </Card>
            );
          })
        ) : (
          <Empty title="No FAQs yet" message="Reach out to us and we'll help right away." icon={<HelpCircle size={28} color={colors.primary} />} />
        )}
      </Screen>
    </View>
  );
}

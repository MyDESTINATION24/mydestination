import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { BedDouble, Building2, ChevronRight, Home, Hotel, TreePalm, Users } from 'lucide-react-native';
import { Badge, Card, Header, Row, Screen, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { PROPERTY_TYPES, PropertyType } from '@/lib/partner';

const ICONS: Record<PropertyType, any> = { hotel: Building2, resort: TreePalm, villa: Home, hostel: Users, pg: BedDouble, homestay: Hotel };

/** Website PartnerJoinPropertyType: pick what you're listing. */
export default function JoinType() {
  const { token } = useAuth();
  if (!token) return <Redirect href="/login" />;
  return (
    <>
      <Header title="Add a property" subtitle="What type of property are you listing?" />
      <Screen>
        <View style={{ gap: space.md }}>
          {PROPERTY_TYPES.map((t) => {
            const Icon = ICONS[t.key];
            return (
              <Card key={t.key} onPress={() => router.push(`/join/${t.key}`)} style={{ padding: space.md }}>
                <Row gap={space.md}>
                  <View style={styles.icon}>
                    <Icon size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T bold>{t.label}</T>
                      <Badge label={t.badge} tone="brand" />
                    </Row>
                    <T v="small">{t.description}</T>
                  </View>
                  <ChevronRight size={18} color={colors.textFaint} />
                </Row>
              </Card>
            );
          })}
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});

import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, Tag } from 'lucide-react-native';
import { Card, Empty, ErrorView, Header, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { hotelApi, Offer } from '@/lib/hotelApi';
import { prettyDate } from '@/lib/hotelPricing';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

export default function Offers() {
  const toast = useToast();
  const q = useApi(() => hotelApi.offers());
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Offers & coupons" />
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={q.data || []}
          keyExtractor={(o) => o._id}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item }: { item: Offer }) => (
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 3 }}>
                  <T v="h3">{item.title || (item.discountType === 'percentage' ? `${item.discountValue}% off` : `${rupees(item.discountValue)} off`)}</T>
                  {item.subtitle || item.description ? <T v="small">{item.subtitle || item.description}</T> : null}
                  <T v="tiny">
                    {[
                      item.minBookingAmount ? `Min booking ${rupees(item.minBookingAmount)}` : '',
                      item.maxDiscount ? `Max ${rupees(item.maxDiscount)} off` : '',
                      item.validTo ? `Valid till ${prettyDate(item.validTo)}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                </View>
                <Tag size={22} color={colors.accent} />
              </Row>
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(item.code);
                  toast(`Code ${item.code} copied!`, 'success');
                }}
                style={{ marginTop: space.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent, borderRadius: radius.md, padding: 12, backgroundColor: '#FFFBEB' }}
              >
                <T bold style={{ letterSpacing: 2 }}>
                  {item.code}
                </T>
                <Row gap={6}>
                  <Copy size={15} color={colors.accent} />
                  <T v="small" bold color={colors.accent}>
                    Copy
                  </T>
                </Row>
              </Pressable>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No offers right now" message="Check back soon for coupons on stays." icon={<Tag size={28} color={colors.primary} />} />}
        />
      )}
    </View>
  );
}

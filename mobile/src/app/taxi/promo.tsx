import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, TicketPercent } from 'lucide-react-native';
import { Card, Empty, Header, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { listOf, taxi } from '@/lib/taxi/api';
import { formatPromoSummary } from '@/lib/taxi/pricing';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

/** Ride coupons. They also appear (and apply) on the vehicle screen for the pickup zone. */
export default function PromoCodes() {
  const toast = useToast();
  const q = useApi(() => taxi.availablePromos({ limit: 50 }).then((d) => listOf(d, 'results', 'promos')).catch(() => []));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Promo codes" />
      {q.loading ? (
        <Loading />
      ) : (
        <FlatList
          data={q.data || []}
          keyExtractor={(p: any, i) => String(p._id || p.code || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          ListHeaderComponent={<T v="small">Apply a code on the vehicle screen when you book. Codes depend on your pickup zone.</T>}
          renderItem={({ item }: any) => (
            <Card>
              <Row gap={12}>
                <TicketPercent size={26} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <T bold>{item.title || item.code}</T>
                  <T v="small">{formatPromoSummary(item)}</T>
                  {item.to || item.expiry || item.valid_to ? <T v="tiny">Valid till {new Date(item.to || item.expiry || item.valid_to).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</T> : null}
                </View>
              </Row>
              <Pressable
                onPress={async () => {
                  await Clipboard.setStringAsync(item.code);
                  toast(`${item.code} copied`, 'success');
                }}
                style={{ marginTop: space.md, flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent, borderRadius: radius.md, padding: 12, backgroundColor: '#FFFBEB' }}
              >
                <T bold style={{ letterSpacing: 2 }}>
                  {item.code}
                </T>
                <Copy size={16} color={colors.accent} />
              </Pressable>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No promo codes right now" icon={<TicketPercent size={28} color={colors.primary} />} />}
        />
      )}
      <TaxiTabBar active={null} />
    </View>
  );
}

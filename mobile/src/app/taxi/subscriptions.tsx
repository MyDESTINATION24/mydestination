import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Crown, Wallet } from 'lucide-react-native';
import { Badge, Button, Card, Empty, Header, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

/** Ride subscription plans, paid from the cab wallet (website's Subscriptions page). */
export default function Subscriptions() {
  const toast = useToast();
  const q = useApi(async () => {
    const [plans, mine, wallet] = await Promise.all([taxi.subscriptionPlans(), taxi.mySubscriptions().catch(() => null), taxi.wallet().catch(() => null)]);
    return {
      plans: listOf(plans, 'results', 'plans'),
      activeCount: Number(mine?.activeCount || 0),
      activePlans: listOf(mine, 'activePlans'),
      balance: Number((wallet?.wallet || wallet)?.balance || 0),
    };
  });
  const [buying, setBuying] = useState('');

  if (q.loading) return <Loading />;
  const d = q.data || { plans: [], activeCount: 0, activePlans: [], balance: 0 };
  const activeVehicles = new Set(d.activePlans.map((p: any) => String(p.vehicle_type_id || '')).filter(Boolean));

  const buy = (plan: any) =>
    Alert.alert(`Buy ${plan.name}?`, `${rupees(plan.amount)} will be paid from your cab wallet (balance ${rupees(d.balance)}).`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: async () => {
          setBuying(plan.id);
          try {
            const res = await taxi.buySubscription(plan.id);
            toast(res?.message || 'Subscription purchased', 'success');
            q.reload();
          } catch (e) {
            const msg = errorMessage(e, 'Unable to purchase subscription');
            toast(msg, 'error');
            if (/balance|insufficient/i.test(msg)) router.push('/taxi/wallet');
          } finally {
            setBuying('');
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Ride subscriptions" />
      <Screen edges={[]} refreshing={q.refreshing} onRefresh={q.refresh}>
        <Card style={{ backgroundColor: '#0F172A' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <T v="small" color="#94A3B8">
                Active plans
              </T>
              <T v="h1" color={colors.white}>
                {d.activeCount}
              </T>
            </View>
            <Button title={rupees(d.balance)} small variant="secondary" icon={<Wallet size={14} color={colors.primary} />} onPress={() => router.push('/taxi/wallet')} />
          </Row>
          {d.activePlans.length ? (
            d.activePlans.map((p: any, i: number) => (
              <T key={i} v="small" color="#CBD5E1" style={{ marginTop: 6 }}>
                • {p.name || p.plan_name || 'Plan'}
                {p.remainingRides !== undefined ? ` · ${p.remainingRides} rides left` : ''}
                {p.expiresAt || p.end_date ? ` · till ${new Date(p.expiresAt || p.end_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
              </T>
            ))
          ) : (
            <T v="small" color="#CBD5E1" style={{ marginTop: 6 }}>
              No active subscription yet. Buy one below to start using included rides.
            </T>
          )}
        </Card>

        <SectionTitle title="Plans" />
        {d.plans.length ? (
          d.plans.map((p: any) => {
            const owned = p.vehicle?.id && activeVehicles.has(String(p.vehicle.id));
            return (
              <Card key={p.id} style={{ marginBottom: space.md }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Row gap={8} style={{ flex: 1 }}>
                    <Crown size={20} color={colors.accent} />
                    <View style={{ flex: 1 }}>
                      <T bold>{p.name}</T>
                      <T v="tiny">{[p.duration, p.vehicle?.name || p.vehicle].filter(Boolean).join(' · ')}</T>
                    </View>
                  </Row>
                  <T v="h3">{rupees(p.amount)}</T>
                </Row>
                {p.description ? <T v="small" style={{ marginTop: 6 }}>{p.description}</T> : null}
                {p.benefit ? <T v="small" color={colors.success} style={{ marginTop: 4 }}>{p.benefit}</T> : null}
                {p.ride ? <T v="tiny" style={{ marginTop: 4 }}>{p.ride}</T> : null}
                {p.how ? <T v="tiny" style={{ marginTop: 2 }}>{p.how}</T> : null}
                {owned ? <Badge label="Active" tone="success" /> : <Button title="Buy with wallet" small loading={buying === p.id} style={{ marginTop: space.md }} onPress={() => buy(p)} />}
              </Card>
            );
          })
        ) : (
          <Empty title="No plans right now" icon={<Crown size={28} color={colors.primary} />} />
        )}
      </Screen>
      <TaxiTabBar active={null} />
    </View>
  );
}

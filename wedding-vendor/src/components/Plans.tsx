import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, Layers, RefreshCw, ShieldAlert, Zap } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Loading, Row, Screen, T } from './ui';
import PendingOrder from './PendingOrder';
import { useToast } from './toast';
import { colors, radius, rupees, shortDate, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { hasPlan, useAuth } from '@/lib/auth';
import { SUPPORT_WHATSAPP } from '@/lib/config';
import { buyPlan } from '@/lib/payments';
import { useApi } from '@/lib/useApi';
import { useFocusRefetch } from '@/lib/useFocusRefetch';
import { Edge } from 'react-native-safe-area-context';

const daysUntil = (date?: string) => (date ? Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / 86400000)) : 0);

/** Website VendorSubscription: the active plan, or the plans to buy (PhonePe). */
export default function Plans({ edges }: { edges?: Edge[] }) {
  const { vendor, refreshMe, signOut } = useAuth();
  const toast = useToast();
  const [upgrading, setUpgrading] = useState(false);
  const [buying, setBuying] = useState('');
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    refreshMe();
    return listOf(await req.get('/wedding/subscriptions'), 'plans');
  });
  useFocusRefetch(() => {
    refreshMe();
  });

  const active = hasPlan(vendor);
  const leads = vendor?.leadsRemaining ?? 0;
  const expiry = vendor?.subscriptionExpiryDate;
  const daysLeft = daysUntil(expiry);

  const buy = async (plan: any) => {
    setBuying(plan._id);
    try {
      await buyPlan(plan);
      setUpgrading(false);
    } catch (e) {
      toast(errorMessage(e, 'Payment failed. Please try again.'), 'error');
    } finally {
      setBuying('');
    }
  };

  if (active && !upgrading) {
    const low = daysLeft <= 7;
    return (
      <Screen edges={edges} refreshing={refreshing} onRefresh={refresh}>
        <PendingOrder kind="subscription" />
        <T v="h1">My Subscription</T>
        <T v="small" style={{ marginTop: 2, marginBottom: space.lg }}>Manage your active plan and upgrade anytime</T>
        <LinearGradient colors={[colors.maroon, colors.maroonDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.active}>
          <Row style={{ marginBottom: space.lg }}>
            <CheckCircle2 size={18} color={colors.white} />
            <T v="label" color={colors.white}>Active Plan</T>
          </Row>
          <Row gap={space.md}>
            <View style={styles.cell}>
              <T v="label" color="rgba(255,255,255,0.75)">Leads left</T>
              <T v="h1" color={colors.white}>{leads}</T>
            </View>
            <View style={[styles.cell, low && { backgroundColor: 'rgba(250,204,21,0.2)' }]}>
              <T v="label" color="rgba(255,255,255,0.75)">Days left</T>
              <Row gap={6}>
                <T v="h1" color={low ? '#FDE047' : colors.white}>{daysLeft}</T>
                {low ? <T v="tiny" bold color="#FDE047">Renew!</T> : null}
              </Row>
            </View>
          </Row>
          <View style={[styles.cell, { marginTop: space.md }]}>
            <T v="label" color="rgba(255,255,255,0.75)">Expires on</T>
            <T v="h3" color={colors.white}>{shortDate(expiry)}</T>
          </View>
        </LinearGradient>
        <Card style={{ marginTop: space.lg }}>
          <T v="h3">Want more leads or longer validity?</T>
          <T v="small" style={{ marginTop: 4, marginBottom: space.lg }}>Upgrade your plan anytime. Your remaining leads and days are carried forward.</T>
          <Button title="Upgrade Plan" variant="maroon" icon={<Zap size={16} color={colors.white} />} onPress={() => setUpgrading(true)} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen edges={edges} refreshing={refreshing} onRefresh={refresh}>
      <PendingOrder kind="subscription" />
      <View style={{ alignItems: 'center', marginBottom: space.xl }}>
        {active ? null : <View style={styles.alert}><ShieldAlert size={34} color={colors.danger} /></View>}
        <T v="h1" center color={colors.maroon}>{active ? 'Choose Your New Plan' : 'Subscription Required'}</T>
        <T v="small" center style={{ marginTop: 6 }}>
          {active ? `Your current ${leads} leads and ${daysLeft} days will be added to the new plan.` : 'Purchase a plan to access your vendor dashboard and start receiving verified leads.'}
        </T>
      </View>
      {loading && !data ? (
        <Loading full={false} />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : data?.length ? (
        data.map((plan) => {
          const price = Number(plan.price || 0);
          const was = Number(plan.originalPrice || 0);
          const unit = plan.validityType === 'days' ? 'Day' : 'Month';
          return (
            <Card key={plan._id} style={{ marginBottom: space.lg }}>
              <Badge label={`${plan.validityMonths} ${unit}${plan.validityMonths === 1 ? '' : 's'}`} tone="brand" />
              <T v="h2" style={{ marginTop: space.md }}>{plan.planName}</T>
              <Row style={{ marginTop: 4, flexWrap: 'wrap' }}>
                <T style={styles.price}>{rupees(price)}</T>
                {was > price ? (
                  <>
                    <T color={colors.textFaint} style={{ textDecorationLine: 'line-through' }}>{rupees(was)}</T>
                    <Badge label={`${Math.round(((was - price) / was) * 100)}% off`} tone="success" />
                  </>
                ) : null}
              </Row>
              <Row style={styles.quota}>
                <Layers size={17} color={colors.maroon} />
                <T bold style={{ flex: 1 }}>Leads quota</T>
                <T v="h3" color={colors.maroon}>{plan.numberOfLeads}</T>
              </Row>
              {active ? (
                <Row style={styles.carry}>
                  <RefreshCw size={13} color={colors.success} />
                  <T v="small" bold color={colors.success}>+{leads} leads and {daysLeft} days carried forward</T>
                </Row>
              ) : null}
              {(plan.features || []).map((f: string, i: number) => (
                <Row key={i} style={{ alignItems: 'flex-start', marginBottom: 8 }}>
                  <CheckCircle2 size={16} color={colors.success} />
                  <T v="small" style={{ flex: 1 }}>{f}</T>
                </Row>
              ))}
              {price > 0 ? (
                <Button title={active ? 'Upgrade to This Plan' : 'Buy Now'} variant="maroon" onPress={() => buy(plan)} loading={buying === plan._id} disabled={!!buying} style={{ marginTop: space.sm }} />
              ) : (
                // The server refuses online purchase of a ₹0 plan.
                <Button title="Ask support to activate" variant="outline" onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hello, I am a wedding vendor and would like the "${plan.planName}" plan.`)}`)} style={{ marginTop: space.sm }} />
              )}
            </Card>
          );
        })
      ) : (
        <Empty title="No plans available" message="Please contact support." />
      )}
      {active ? (
        <Button title="Back to My Plan" variant="ghost" onPress={() => setUpgrading(false)} />
      ) : (
        <Button title="Logout" variant="outline" onPress={() => signOut().then(() => router.replace('/login'))} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  active: { borderRadius: radius.xl, padding: space.xl },
  cell: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.md, padding: space.md, gap: 2 },
  alert: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  price: { fontSize: 36, fontFamily: 'Inter_900Black', letterSpacing: -1, color: colors.text },
  quota: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.md, marginVertical: space.lg },
  carry: { backgroundColor: colors.successSoft, borderRadius: radius.sm, padding: 10, marginBottom: space.md },
});

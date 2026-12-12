import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Flame, Gift, Star, Trophy, Zap } from 'lucide-react-native';
import { Button, Card, Empty, ErrorView, Loading, Screen, T } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { useApi } from '@/lib/useApi';

const pct = (cur: any, target: any) => Math.min(100, Math.round((Math.max(0, Number(cur || 0)) / Math.max(1, Number(target || 0))) * 100));
const LEVELS = [
  { name: 'Bronze', color: '#B45309' },
  { name: 'Silver', color: '#64748B' },
  { name: 'Gold', color: '#D97706' },
  { name: 'Platinum', color: '#4F46E5' },
];

function Bar({ value, color = colors.primary }: { value: number; color?: string }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primarySoft, overflow: 'hidden' }}>
      <View style={{ width: `${value}%`, height: 8, backgroundColor: color }} />
    </View>
  );
}

/** Website DriverIncentives ("Milestone"): level, quests (milestones), boosters (features), claim. */
export default function Incentives() {
  const [claiming, setClaiming] = useState('');
  const { data, loading, error, reload, refresh, refreshing } = useApi(async () => {
    const [inc, me] = await Promise.all([req.get('/drivers/incentives'), req.get('/drivers/me').catch(() => null)]);
    return { ...(unwrap(inc) || {}), rating: Number(unwrap(me)?.rating || 0) };
  }, []);

  const summary = data?.summary || {};
  const milestones: any[] = data?.milestones || [];
  const features: any[] = data?.features || [];
  const bonus = (data?.claimedRewards || []).reduce((s: number, r: any) => s + Number(r?.amount || 0), 0);
  const level = useMemo(() => {
    const trips = Number(summary.totalTrips || summary.currentWeekTrips || 0);
    const l = Math.floor(trips / 50) + 1;
    return { level: l, cur: trips % 50, percent: ((trips % 50) / 50) * 100, ...LEVELS[Math.min(l - 1, LEVELS.length - 1)] };
  }, [summary]);

  const claim = async (rewardType: string, rewardKey: string) => {
    setClaiming(`${rewardType}:${rewardKey}`);
    try {
      const r = unwrap(await req.post('/drivers/incentives/claim', { rewardType, rewardKey }));
      Alert.alert('Reward claimed', `${rupees(r?.claimedReward?.amount || 0)} added to your wallet!`);
      refresh();
    } catch (e) {
      Alert.alert('Could not claim', errorMessage(e, 'Unable to claim reward'));
    } finally {
      setClaiming('');
    }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorView message={error} onRetry={reload} />;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen edges={[]} refreshing={refreshing} onRefresh={refresh} contentStyle={{ padding: space.lg, gap: space.md }}>
        <T v="h1">Milestones</T>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Trophy size={26} color={level.color} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="h3">
                {level.name} · Level {level.level}
              </T>
              <T v="tiny">{level.cur}/50 trips to next level</T>
            </View>
          </View>
          <Bar value={level.percent} color={level.color} />
          <View style={{ flexDirection: 'row' }}>
            {[
              ['Trips', String(summary.totalTrips || summary.currentWeekTrips || 0)],
              ['Rating', data?.rating ? data.rating.toFixed(1) : '--'],
              ['Bonus', rupees(bonus)],
            ].map(([l, v]) => (
              <View key={l} style={{ flex: 1, alignItems: 'center' }}>
                <T bold>{v}</T>
                <T v="tiny">{l}</T>
              </View>
            ))}
          </View>
        </Card>

        <T v="h3">Active quests</T>
        {milestones.length === 0 ? <Empty icon={<Star size={26} color={colors.primary} />} title="No quests right now" message="New milestone rewards appear here." /> : null}
        {milestones.map((m) => {
          const key = `milestone:${m.id}`;
          const can = m.isEligible && !m.isClaimed;
          return (
            <Card key={m.id} style={{ gap: space.sm }}>
              <View style={{ flexDirection: 'row' }}>
                <T bold style={{ flex: 1 }}>
                  {m.name}
                </T>
                <T bold color={colors.success}>
                  {rupees(m.payout_amount)}
                </T>
              </View>
              <Bar value={pct(m.progress?.qualifyingDays, m.progress?.targetDays)} />
              <T v="tiny">
                {m.progress?.qualifyingDays || 0}/{m.progress?.targetDays || 0} days
              </T>
              <Button small title={claiming === key ? 'Claiming…' : m.isClaimed ? 'Reward claimed' : can ? 'Claim reward' : 'Ongoing'} disabled={!can || !!claiming} variant={can ? 'primary' : 'secondary'} onPress={() => claim('milestone', m.id)} />
            </Card>
          );
        })}

        <T v="h3">Bonus boosters</T>
        {features.map((f) => {
          const key = `feature:${f.key}`;
          const can = f.isEligible && !f.isClaimed;
          return (
            <Card key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                {String(f.key).includes('streak') ? <Flame size={18} color={colors.warning} /> : <Zap size={18} color={colors.warning} />}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <T bold>{f.label}</T>
                <T v="tiny">
                  {f.currentValue}/{f.targetValue} {f.unit}
                </T>
                <Bar value={pct(f.currentValue, f.targetValue)} />
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T bold>{rupees(f.reward_amount)}</T>
                <Button small title={claiming === key ? '…' : f.isClaimed ? 'Done' : 'Claim'} disabled={!can || !!claiming} onPress={() => claim('feature', f.key)} />
              </View>
            </Card>
          );
        })}

        <Card onPress={() => router.push('/settings/referral')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.primary }}>
          <Gift size={26} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <T bold color={colors.white}>
              Invite a friend
            </T>
            <T v="small" color="#CBD5E1">
              Earn {rupees(data?.referralRewardAmount || 500)} for every driver who joins.
            </T>
          </View>
        </Card>
        <View style={{ height: space.lg, borderRadius: radius.sm }} />
      </Screen>
    </SafeAreaView>
  );
}

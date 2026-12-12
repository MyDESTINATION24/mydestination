import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { ArrowLeft, Copy, Gift, Share2, Ticket, UserPlus, Users, Wallet } from 'lucide-react-native';
import ApplyReferralModal from '@/components/ApplyReferralModal';
import ReferIllustration from '@/components/ReferIllustration';
import { Badge, Button, Card, Empty, Loading, Row, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import { playStoreLink, userApi } from '@/lib/userApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, rupees, space } from '@/theme';

export default function Refer() {
  const { user } = useAuth();
  const toast = useToast();
  const stats = useApi(() => userApi.referralStats());
  const program = useApi(() => userApi.referralProgram().catch(() => null));
  const [applyOpen, setApplyOpen] = useState(false);

  const d = stats.data || {};
  const code: string = d.code || user?.referralCode || '';
  const reward = program.data?.rewardAmount || 100;
  const afterBooking = program.data?.triggerType === 'first_booking';
  const message = `Book hotels, cabs & weddings at great prices on MY DESTINATION! 🎉 Use my referral code ${code} and earn rewards. Install now: ${playStoreLink(code)}`;

  const invite = async () => {
    if (!code) return toast('Your referral code is not ready yet', 'error');
    await Share.share({ message, title: 'MY DESTINATION' });
  };

  if (stats.loading) return <Loading />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View>
          <ReferIllustration height={320} />
          <SafeAreaView edges={['top']} style={styles.back}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={styles.backBtn} accessibilityLabel="Back">
              <ArrowLeft size={24} color={colors.text} />
            </Pressable>
          </SafeAreaView>
        </View>

        <View style={{ paddingHorizontal: space.lg }}>
          <T v="h2" center style={{ marginTop: space.xl }}>
            Refer & Earn Rewards 🎉
          </T>
          <T v="small" center style={{ marginTop: 4 }}>
            Invite friends and earn {rupees(reward)} for every friend who joins{afterBooking ? ' and books' : ''}.
          </T>

          {/* Code */}
          <Pressable
            onPress={async () => {
              if (!code) return;
              await Clipboard.setStringAsync(code);
              toast('Referral code copied!', 'success');
            }}
            style={styles.codeBox}
          >
            <T v="h3" style={{ letterSpacing: 1.5, flex: 1 }}>
              {code || '— — — —'}
            </T>
            <Row gap={16}>
              <Copy size={20} color={colors.textMuted} />
              <Pressable onPress={invite} hitSlop={10} accessibilityLabel="Share code">
                <Share2 size={22} color="#1E88E5" />
              </Pressable>
            </Row>
          </Pressable>

          {/* How it works */}
          <View style={styles.how}>
            <T bold style={{ fontSize: 16, marginBottom: 8 }}>
              How It Works?
            </T>
            <T style={styles.howLine}>1. Share your referral code with friends.</T>
            <T style={styles.howLine}>2. They sign up using your code.</T>
            <T style={styles.howLine}>3. Earn rewards when they make their first {afterBooking ? 'booking' : 'purchase'}.</T>
          </View>

          <Button title="Invite & Earn 🎁" onPress={invite} style={styles.invite} />

          <Pressable onPress={() => setApplyOpen(true)} style={{ alignSelf: 'center', marginTop: space.lg }}>
            <Row gap={6}>
              <Ticket size={16} color={colors.primary} />
              <T v="small" bold color={colors.primary}>
                Have a referral code? Apply it
              </T>
            </Row>
          </Pressable>

          {/* Earnings */}
          <SectionTitle title="Your earnings" action="Wallet" onAction={() => router.push('/(tabs)/wallet')} />
          <Row>
            <Card style={styles.stat}>
              <Wallet size={18} color={colors.primary} />
              <T v="h3">{rupees(d.earningsTotal || 0)}</T>
              <T v="tiny">Total earned</T>
            </Card>
            <Card style={styles.stat}>
              <Gift size={18} color={colors.warning} />
              <T v="h3">{rupees(d.earningsPending || 0)}</T>
              <T v="tiny">Pending</T>
            </Card>
          </Row>
          <Row style={{ marginTop: space.md }}>
            <Card style={styles.stat}>
              <Share2 size={18} color={colors.primary} />
              <T v="h3">{d.stats?.invited || 0}</T>
              <T v="tiny">Invited</T>
            </Card>
            <Card style={styles.stat}>
              <UserPlus size={18} color={colors.primary} />
              <T v="h3">{d.stats?.joined || 0}</T>
              <T v="tiny">Joined</T>
            </Card>
            <Card style={styles.stat}>
              <Users size={18} color={colors.primary} />
              <T v="h3">{d.stats?.bookings || 0}</T>
              <T v="tiny">Booked</T>
            </Card>
          </Row>

          <SectionTitle title="Referral history" />
          {d.history?.length ? (
            d.history.map((h: any, i: number) => (
              <Card key={h._id || i} style={{ marginBottom: space.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T bold>{h.name || 'Friend'}</T>
                    {h.createdAt || h.date ? <T v="tiny">{new Date(h.createdAt || h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</T> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <T bold color={h.status === 'completed' ? colors.success : colors.warning}>
                      +{rupees(h.reward || 0)}
                    </T>
                    <Badge label={h.status || 'pending'} tone={h.status === 'completed' ? 'success' : 'warning'} />
                  </View>
                </Row>
              </Card>
            ))
          ) : (
            <Empty title="No referrals yet" message="Share your code to start earning." icon={<Users size={28} color={colors.primary} />} />
          )}
        </View>
      </ScrollView>
      <ApplyReferralModal visible={applyOpen} onClose={() => setApplyOpen(false)} onApplied={stats.refresh} />
    </View>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', top: 0, left: space.lg },
  backBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginTop: space.sm, elevation: 3 },
  codeBox: { marginTop: space.xl, flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0F0F0', borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: 18 },
  how: { marginTop: space.xl, backgroundColor: '#F7F7F7', borderRadius: radius.lg, padding: space.xl },
  howLine: { fontSize: 15, color: '#374151', lineHeight: 24 },
  invite: { marginTop: space.xxl, backgroundColor: '#5BBE8C', borderColor: '#5BBE8C', height: 56 },
  stat: { flex: 1, gap: 3, padding: space.md },
});

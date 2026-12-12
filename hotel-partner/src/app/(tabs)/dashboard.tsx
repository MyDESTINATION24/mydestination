import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle, Bell, CalendarDays, CheckCircle2, ChevronRight, Clock, Headphones, History, Plus, Star, Wallet, XCircle,
} from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Img, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { colors, radius, rupees, shortDate, space } from '@/theme';
import { req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { bookingStatus, checkIn, checkOut, fetchMyProperties, fetchPartnerBookings, fetchWallet, guestName, propertyName } from '@/lib/partner';

/** Website PartnerDashboard + usePartnerDashboard: KPIs, action items, recent bookings. */
export default function Dashboard() {
  const { partner } = useAuth();
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const [properties, bookings, wallet, reviewStats] = await Promise.all([
      fetchMyProperties().catch(() => []),
      fetchPartnerBookings().catch(() => []),
      fetchWallet().catch(() => null),
      req.get('/reviews/partner/stats').catch(() => null),
    ]);
    const weekAgo = Date.now() - 7 * 86400000;
    const today = new Date().toISOString().split('T')[0];
    const arrivals = bookings.filter((b) => {
      const d = checkIn(b);
      return d && new Date(d).toISOString().split('T')[0] === today && b.bookingStatus === 'confirmed';
    });
    return {
      total: bookings.length,
      thisWeek: bookings.filter((b) => new Date(b.createdAt).getTime() > weekAgo).length,
      balance: Number(wallet?.balance || 0),
      approved: properties.filter((p) => p.status === 'approved').length,
      pending: properties.filter((p) => p.status === 'pending').length,
      rejected: properties.filter((p) => p.status === 'rejected').length,
      pendingReviews: Number(reviewStats?.pendingReviews || 0),
      avgRating: reviewStats?.avgRating,
      arrivals: arrivals.length,
      recent: bookings.slice(0, 5),
    };
  });

  const first = String(partner?.name || 'Partner').split(' ')[0];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={styles.top}>
        <Pressable onPress={() => router.push('/(tabs)/profile')}>
          <Img uri={partner?.profileImage} style={styles.avatar} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v="tiny" bold color={colors.textMuted}>MY DESTINATION PARTNER</T>
          <T v="h3" lines={1}>Welcome back, {first}!</T>
        </View>
        <Pressable onPress={() => router.push('/notifications')} style={styles.bell} accessibilityLabel="Notifications">
          <Bell size={20} color={colors.primary} />
        </Pressable>
      </Row>

      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
          <T v="small">Here's what's happening with your properties today.</T>
          <Button title="Add Property" icon={<Plus size={18} color={colors.white} />} onPress={() => router.push('/join')} style={{ marginTop: space.md }} />

          {data && (data.arrivals > 0 || partner?.partnerApprovalStatus === 'rejected') ? (
            <View style={{ marginTop: space.lg, gap: space.sm }}>
              {data.arrivals > 0 ? (
                <Card onPress={() => router.push('/(tabs)/bookings')} style={styles.action}>
                  <CalendarDays size={20} color={colors.info} />
                  <View style={{ flex: 1 }}>
                    <T bold>Pending Check-ins</T>
                    <T v="small">{data.arrivals} guests arriving today.</T>
                  </View>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Card>
              ) : null}
              {partner?.partnerApprovalStatus === 'rejected' ? (
                <Card onPress={() => router.push('/kyc')} style={[styles.action, { backgroundColor: colors.dangerSoft }]}>
                  <AlertTriangle size={20} color={colors.danger} />
                  <View style={{ flex: 1 }}>
                    <T bold color={colors.danger}>Document Rejected</T>
                    <T v="small">Your KYC documents were rejected. Please contact support.</T>
                  </View>
                </Card>
              ) : null}
            </View>
          ) : null}

          {data ? (
            <View style={styles.grid}>
              <Stat Icon={CalendarDays} label="Total Bookings" value={String(data.total)} sub={data.thisWeek > 0 ? `+${data.thisWeek} this week` : 'No new bookings this week'} action="View All" onPress={() => router.push('/(tabs)/bookings')} />
              <Stat Icon={Wallet} label="Wallet Balance" value={rupees(data.balance)} sub="Available to withdraw" action="Withdraw" onPress={() => router.push('/wallet')} color={colors.primary} />
              <Stat Icon={CheckCircle2} label="Approved" value={String(data.approved)} sub="Online & Bookable" action="Manage" onPress={() => router.push('/(tabs)/properties')} color={colors.success} />
              <Stat Icon={Clock} label="Pending" value={String(data.pending)} sub="Under verification" action="Check Status" onPress={() => router.push('/(tabs)/properties')} color={colors.warning} />
              <Stat Icon={XCircle} label="Rejected" value={String(data.rejected)} sub="Needs attention" action="Fix Issues" onPress={() => router.push('/(tabs)/properties')} color={colors.danger} />
              <Stat Icon={Star} label="Pending Reviews" value={String(data.pendingReviews)} sub={data.avgRating ? `Avg rating ${data.avgRating}★` : 'Action required'} action="Reply" onPress={() => router.push('/reviews')} color={colors.success} />
            </View>
          ) : null}

          <View style={styles.quick}>
            <Quick Icon={Wallet} label="Wallet" onPress={() => router.push('/wallet')} />
            <Quick Icon={History} label="Transactions" onPress={() => router.push('/transactions')} />
            <Quick Icon={Star} label="Reviews" onPress={() => router.push('/reviews')} />
            <Quick Icon={Headphones} label="Support" onPress={() => router.push('/support')} />
          </View>

          <SectionTitle title="Recent Bookings" action="View All" onAction={() => router.push('/(tabs)/bookings')} />
          {data && data.recent.length ? (
            <Card padded={false}>
              {data.recent.map((b: any, i: number) => {
                const st = bookingStatus(b);
                return (
                  <Pressable key={b._id} onPress={() => router.push(`/booking/${b._id}`)} style={[styles.recent, i > 0 && styles.recentBorder]}>
                    <View style={{ flex: 1 }}>
                      <T bold lines={1}>{guestName(b)}</T>
                      <T v="small" lines={1}>{propertyName(b)}</T>
                      <T v="tiny">{shortDate(checkIn(b))} – {shortDate(checkOut(b))}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Badge label={st.label} tone={st.tone} />
                      <T bold>{rupees(b.totalAmount)}</T>
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ) : (
            <Card>
              <T v="small" center>No bookings yet. They'll appear here as guests book your properties.</T>
            </Card>
          )}
        </Screen>
      )}
    </SafeAreaView>
  );
}

function Stat({ Icon, label, value, sub, action, onPress, color = colors.text }: { Icon: any; label: string; value: string; sub: string; action: string; onPress: () => void; color?: string }) {
  return (
    <Card onPress={onPress} style={styles.stat}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={styles.statIcon}>
          <Icon size={18} color={colors.primary} />
        </View>
      </Row>
      <T v="tiny" bold style={{ marginTop: space.sm }}>{label.toUpperCase()}</T>
      <T v="h2" color={color} lines={1}>{value}</T>
      <T v="tiny" lines={1}>{sub}</T>
      <T v="small" bold color={colors.primary} style={{ marginTop: 6 }}>{action} ›</T>
    </Card>
  );
}

function Quick({ Icon, label, onPress }: { Icon: any; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.quickItem}>
      <View style={styles.quickIcon}>
        <Icon size={20} color={colors.primary} />
      </View>
      <T v="tiny" bold color={colors.text}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border, gap: space.md },
  avatar: { width: 42, height: 42, borderRadius: 21 },
  bell: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg },
  stat: { width: '47.5%', flexGrow: 1, padding: space.md },
  statIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  quick: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.lg, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md },
  quickItem: { alignItems: 'center', gap: 6, flex: 1 },
  quickIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  recent: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  recentBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

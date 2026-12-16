import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpRight, Briefcase, Calendar, Eye, Heart, Images, MapPin, MessageCircle, Sparkles, TrendingDown, TrendingUp, Users } from 'lucide-react-native';
import { Card, ErrorView, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import LeadStatus from '@/components/LeadStatus';
import TopBar from '@/components/TopBar';
import { colors, shortDate, space } from '@/theme';
import { req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Lead, leadAmount } from '@/lib/leads';
import { useApi } from '@/lib/useApi';
import { useFocusRefetch } from '@/lib/useFocusRefetch';

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

/** Website DashboardHome: four stat cards and the latest enquiries. */
export default function Dashboard() {
  const { refreshMe } = useAuth();
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const res = await req.get('/wedding/vendor/dashboard/stats');
    return { stats: res?.stats || {}, leads: (res?.recentLeads || []) as Lead[] };
  });
  useFocusRefetch(() => {
    refresh();
    refreshMe();
  });

  const s = data?.stats || {};
  const cards = [
    { label: 'Total Enquiries', value: s.totalEnquiries, growth: s.growth?.enquiries, Icon: MessageCircle, fg: '#3B82F6', bg: '#EFF6FF', to: '/(tabs)/leads' },
    { label: 'New Leads', value: s.newLeads, growth: s.growth?.leads, Icon: Users, fg: '#10B981', bg: '#ECFDF5', to: '/(tabs)/leads' },
    { label: 'Profile Views', value: s.profileViews, growth: s.growth?.views, Icon: Eye, fg: '#F59E0B', bg: '#FFFBEB', to: '/(tabs)/profile' },
    { label: 'Shortlisted', value: s.shortlisted, growth: s.growth?.shortlists, Icon: Heart, fg: colors.primary, bg: colors.primarySoft, to: '/(tabs)/reviews' },
  ];

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Dashboard" />
      {loading && !data ? (
        <Loading label="Loading dashboard…" />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
          <View style={styles.grid}>
            {cards.map((c) => {
              const growth = c.growth || '+0%';
              const down = growth.startsWith('-');
              const tone = down ? colors.danger : colors.success;
              return (
                <Card key={c.label} style={styles.stat} onPress={() => router.navigate(c.to as any)}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={[styles.statIcon, { backgroundColor: c.bg }]}>
                      <c.Icon size={17} color={c.fg} />
                    </View>
                    <Row gap={2}>
                      {down ? <TrendingDown size={11} color={tone} /> : <TrendingUp size={11} color={tone} />}
                      <T v="tiny" bold color={tone}>{growth}</T>
                    </Row>
                  </Row>
                  <T v="h1" style={{ marginTop: space.sm }}>{compact(Number(c.value || 0))}</T>
                  <T v="label" lines={1} style={{ letterSpacing: 0.5 }}>{c.label}</T>
                </Card>
              );
            })}
          </View>

          <SectionTitle title="Manage" />
          <Row gap={space.md}>
            {([['Portfolio', Images, '/portfolio'], ['Services', Sparkles, '/services'], ['My Work', Briefcase, '/work']] as const).map(([label, Icon, to]) => (
              <Card key={to} style={styles.quick} onPress={() => router.push(to)}>
                <Icon size={20} color={colors.primary} />
                <T v="small" bold color={colors.text}>{label}</T>
              </Card>
            ))}
          </Row>

          <SectionTitle title="Recent Enquiries" action="View History" onAction={() => router.navigate('/(tabs)/leads')} />
          {data?.leads.length ? (
            data.leads.map((lead) => (
              <Card key={lead._id} style={styles.lead} onPress={() => router.push(`/lead/${lead._id}`)}>
                <View style={styles.avatar}>
                  <Users size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Row>
                    <T bold lines={1} style={{ flexShrink: 1 }}>{lead.name}</T>
                    <LeadStatus status={lead.status} />
                  </Row>
                  <View style={styles.meta}>
                    <Row gap={4}><Calendar size={12} color={colors.primary} /><T v="tiny" bold>{lead.weddingDate ? shortDate(lead.weddingDate) : 'No date'}</T></Row>
                    <Row gap={4}><MapPin size={12} color={colors.primary} /><T v="tiny" bold>{lead.destination || 'General'}</T></Row>
                    <T v="tiny" bold color={colors.primary}>{leadAmount(lead)?.value || 'No budget'}</T>
                  </View>
                </View>
                <ArrowUpRight size={18} color={colors.textFaint} />
              </Card>
            ))
          ) : (
            <Card style={styles.empty}>
              <MessageCircle size={36} color={colors.border} />
              <T bold color={colors.textMuted}>No enquiries yet</T>
            </Card>
          )}
        </Screen>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { width: '47%', flexGrow: 1, padding: 14 },
  statIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  quick: { flex: 1, alignItems: 'center', gap: 6, padding: space.md },
  lead: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginBottom: space.md },
  avatar: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: 40, borderStyle: 'dashed', borderColor: colors.border },
});

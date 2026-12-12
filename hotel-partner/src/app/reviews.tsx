import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MessageSquare, Star } from 'lucide-react-native';
import { Button, Card, Chip, Empty, ErrorView, Field, Header, Loading, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, radius, shortDate, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/** Website PartnerReviews: score card, star breakdown, reviews with reply. */
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Needs reply' },
  { id: 'replied', label: 'Replied' },
];

export default function Reviews() {
  const [filter, setFilter] = useState('all');
  const { data, setData, loading, error, refreshing, refresh, reload } = useApi(async () => listOf(await req.get('/reviews/partner/all'), 'reviews'));

  const list = (data || []).filter((r) => (filter === 'pending' ? !r.reply : filter === 'replied' ? !!r.reply : true));
  const total = data?.length || 0;
  const avg = total ? (data!.reduce((a, r) => a + Number(r.rating || 0), 0) / total).toFixed(1) : '0.0';
  const breakdown = [5, 4, 3, 2, 1].map((s) => ({ s, pct: total ? (data!.filter((r) => Math.round(r.rating) === s).length / total) * 100 : 0 }));

  return (
    <>
      <Header title="Reviews" subtitle="What guests are saying" />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen refreshing={refreshing} onRefresh={refresh}>
          <Card>
            <Row gap={space.xl}>
              <View style={{ alignItems: 'center' }}>
                <T style={styles.avg}>{avg}</T>
                <Stars n={Number(avg)} />
                <T v="tiny" style={{ marginTop: 4 }}>{total} reviews</T>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                {breakdown.map(({ s, pct }) => (
                  <Row key={s} gap={6}>
                    <T v="tiny" bold style={{ width: 10 }}>{s}</T>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${pct}%` }]} />
                    </View>
                  </Row>
                ))}
              </View>
            </Row>
          </Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, marginVertical: space.lg }}>
            {FILTERS.map((f) => (
              <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
            ))}
          </ScrollView>
          {list.length ? (
            <View style={{ gap: space.md }}>
              {list.map((r) => (
                <ReviewCard key={r._id} r={r} onReplied={(reply) => setData((d) => (d || []).map((x) => (x._id === r._id ? { ...x, reply, replyAt: new Date().toISOString() } : x)))} />
              ))}
            </View>
          ) : (
            <Empty title="No reviews here" message="Guest reviews of your properties show up here." icon={<Star size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
    </>
  );
}

function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <Row gap={2}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} color={colors.warning} fill={i <= Math.round(n) ? colors.warning : 'transparent'} />
      ))}
    </Row>
  );
}

function ReviewCard({ r, onReplied }: { r: any; onReplied: (reply: string) => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await req.post(`/reviews/${r._id}/reply`, { reply: text.trim() });
      onReplied(text.trim());
      setOpen(false);
      toast('Reply posted', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Could not post reply'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={space.sm} style={{ flex: 1 }}>
          <View style={styles.avatar}>
            <T bold color={colors.primary}>{String(r.userId?.name || 'G')[0].toUpperCase()}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T bold lines={1}>{r.userId?.name || 'Guest'}</T>
            <T v="tiny" lines={1}>{r.propertyId?.propertyName || 'Property'} · {shortDate(r.createdAt)}</T>
          </View>
        </Row>
        <Stars n={Number(r.rating || 0)} size={12} />
      </Row>
      {r.comment ? <T style={{ marginTop: space.md }}>{r.comment}</T> : null}
      {r.helpfulVotes?.length ? <T v="tiny" style={{ marginTop: 4 }}>{r.helpfulVotes.length} found this helpful</T> : null}
      {r.reply ? (
        <View style={styles.reply}>
          <T v="tiny" bold color={colors.primary}>YOUR REPLY{r.replyAt ? ` · ${shortDate(r.replyAt)}` : ''}</T>
          <T v="small" color={colors.text}>{r.reply}</T>
        </View>
      ) : open ? (
        <View style={{ marginTop: space.md }}>
          <Field value={text} onChangeText={setText} multiline placeholder="Thank the guest or respond to their feedback…" autoFocus />
          <Row>
            <Button title="Cancel" small variant="secondary" onPress={() => setOpen(false)} style={{ flex: 1 }} />
            <Button title="Post reply" small onPress={send} loading={busy} disabled={!text.trim()} style={{ flex: 1 }} />
          </Row>
        </View>
      ) : (
        <Button title="Reply" small variant="outline" icon={<MessageSquare size={14} color={colors.primary} />} onPress={() => setOpen(true)} style={{ marginTop: space.md, alignSelf: 'flex-start' }} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  avg: { fontFamily: 'Inter_900Black', fontSize: 40, color: colors.text },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.warning },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  reply: { marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft, gap: 2 },
});

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Inbox, MessageSquare, Send, Star, User } from 'lucide-react-native';
import { Button, Card, Empty, ErrorView, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import TopBar from '@/components/TopBar';
import { useToast } from '@/components/toast';
import { colors, radius, shortDate, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/** Website ReviewsManager: rating summary, reviews and one reply each. */
export default function Reviews() {
  const { data, setData, loading, error, refreshing, refresh, reload } = useApi(async () => listOf(await req.get('/wedding/vendor/reviews'), 'reviews'));
  const list = data || [];
  const average = list.length ? (list.reduce((n, r) => n + Number(r.rating || 0), 0) / list.length).toFixed(1) : '0.0';
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Reviews" />
      {loading && !data ? (
        <Loading label="Loading reviews…" />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
          <Card style={styles.summary}>
            <View style={{ flex: 1 }}>
              <Row><T style={styles.big}>{average}</T><Star size={24} color="#FBBF24" fill="#FBBF24" /></Row>
              <T v="label">Global rating</T>
            </View>
            <View style={styles.rule} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T style={styles.big} color={colors.primary}>{list.length}</T>
              <T v="label">Total reviews</T>
            </View>
          </Card>
          <SectionTitle title="Latest Reviews" />
          {list.length ? (
            list.map((r) => <Review key={r._id} review={r} onReplied={(reply) => setData((d) => (d || []).map((x) => (x._id === r._id ? { ...x, reply } : x)))} />)
          ) : (
            <Empty title="No reviews yet" message="Customer reviews will appear here." icon={<Inbox size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
    </View>
  );
}

function Review({ review: r, onReplied }: { review: any; onReplied: (reply: string) => void }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await req.patch(`/wedding/vendor/reviews/${r._id}/reply`, { reply: text.trim() });
      toast('Reply posted successfully!', 'success');
      onReplied(text.trim());
    } catch (e) {
      toast(errorMessage(e, 'Failed to post reply'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={{ marginBottom: space.md }}>
      <Row gap={space.md}>
        <View style={styles.avatar}><User size={20} color={colors.primary} /></View>
        <View style={{ flex: 1 }}>
          <T bold lines={1}>{r.name || 'Customer'}</T>
          <Row>
            <Row gap={1}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} color={n <= r.rating ? '#FBBF24' : colors.border} fill={n <= r.rating ? '#FBBF24' : 'none'} />)}</Row>
            <T v="tiny">{shortDate(r.createdAt)}</T>
          </Row>
        </View>
      </Row>
      {r.comment ? <View style={styles.comment}><T v="small" color={colors.text} style={{ lineHeight: 20 }}>“{r.comment}”</T></View> : null}
      {r.reply ? (
        <View style={styles.reply}>
          <Row gap={6} style={{ marginBottom: 4 }}><MessageSquare size={13} color={colors.primary} /><T v="label" color={colors.primary}>Your reply</T></Row>
          <T v="small">{r.reply}</T>
        </View>
      ) : (
        <View style={{ marginTop: space.md }}>
          <Field value={text} onChangeText={setText} placeholder="Write a reply…" accessibilityLabel={`Reply to ${r.name || 'this review'}`} multiline />
          <Button title="Post reply" small icon={<Send size={14} color={colors.white} />} onPress={send} loading={busy} disabled={!text.trim()} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center' },
  big: { fontSize: 30, fontFamily: 'Inter_900Black', color: colors.text },
  rule: { width: 1, height: 44, backgroundColor: colors.border },
  avatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center' },
  comment: { backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, marginTop: space.md },
  reply: { borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: space.md, marginTop: space.md },
});

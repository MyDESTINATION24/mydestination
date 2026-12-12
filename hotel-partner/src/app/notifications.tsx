import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Bell, CheckSquare, Square, Trash2 } from 'lucide-react-native';
import { Button, Card, Empty, ErrorView, Header, Loading, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, dateTime, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/** Website PartnerNotificationsPage: marks all read on open, list, select + delete. */
export default function Notifications() {
  const toast = useToast();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { data, setData, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const res = await req.get('/hotels/notifications', { params: { page: 1, limit: 100 } });
    return (res?.notifications || []) as any[];
  });

  useEffect(() => {
    req.put('/hotels/notifications/read-all').catch(() => {});
  }, []);

  const togglePick = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const remove = () =>
    Alert.alert(`Delete ${picked.length} notification(s)?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await req.delete('/hotels/notifications', { data: { ids: picked } });
            setData((d) => (d || []).filter((n) => !picked.includes(n._id)));
            setPicked([]);
            setSelecting(false);
            toast('Notifications deleted', 'success');
          } catch (e) {
            toast(errorMessage(e, 'Could not delete notifications'), 'error');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <>
      <Header
        title="Notifications"
        right={
          data?.length ? (
            <Button
              title={selecting ? 'Done' : 'Select'}
              small
              variant="secondary"
              onPress={() => {
                setSelecting(!selecting);
                setPicked([]);
              }}
            />
          ) : undefined
        }
      />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen
          refreshing={refreshing}
          onRefresh={refresh}
          footer={
            selecting ? (
              <Row>
                <Button title={picked.length === data?.length ? 'Clear all' : 'Select all'} variant="secondary" onPress={() => setPicked(picked.length === data?.length ? [] : (data || []).map((n) => n._id))} style={{ flex: 1 }} />
                <Button title={`Delete (${picked.length})`} variant="danger" icon={<Trash2 size={16} color={colors.white} />} disabled={!picked.length} loading={busy} onPress={remove} style={{ flex: 1 }} />
              </Row>
            ) : undefined
          }
        >
          {data?.length ? (
            <Card padded={false}>
              {data.map((n, i) => {
                const on = picked.includes(n._id);
                return (
                  <Pressable key={n._id} onPress={() => selecting && togglePick(n._id)} style={[styles.row, i > 0 && styles.border, !n.isRead && { backgroundColor: colors.accentSoft }]}>
                    {selecting ? on ? <CheckSquare size={20} color={colors.primary} /> : <Square size={20} color={colors.textFaint} /> : (
                      <View style={styles.icon}>
                        <Bell size={18} color={colors.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <T bold>{n.title}</T>
                      {n.body ? <T v="small">{n.body}</T> : null}
                      <T v="tiny" style={{ marginTop: 2 }}>{dateTime(n.createdAt)}</T>
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ) : (
            <Empty title="No notifications" message="Booking alerts and account updates appear here." icon={<Bell size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

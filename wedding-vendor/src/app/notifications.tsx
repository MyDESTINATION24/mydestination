import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, CheckSquare, Square, Trash2 } from 'lucide-react-native';
import { Button, Card, Empty, ErrorView, Header, Loading, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, dateTime, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { deleteNotes, fetchNotifications, markAllRead, Note } from '@/lib/notifications';
import { useApi } from '@/lib/useApi';

/** Website NotificationDropdown as a screen: opening it marks everything read. */
export default function Notifications() {
  const toast = useToast();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { data, setData, loading, error, refreshing, refresh, reload } = useApi(fetchNotifications);
  const unread = !!data?.some((n) => !n.isRead);

  useEffect(() => {
    if (unread) markAllRead().catch(() => {});
  }, [unread]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const open = (n: Note) => {
    const id = n.data?.enquiryId;
    if (selecting) toggle(n._id);
    else if (id) router.push(`/lead/${id}`);
  };

  const remove = () =>
    Alert.alert(`Delete ${picked.length} notification${picked.length === 1 ? '' : 's'}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteNotes(picked);
            setData((d) => (d || []).filter((n) => !picked.includes(n._id)));
            setPicked([]);
            setSelecting(false);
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
      <Header title="Notifications" right={data?.length ? <Button title={selecting ? 'Done' : 'Select'} small variant="secondary" onPress={() => { setSelecting(!selecting); setPicked([]); }} /> : undefined} />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen
          refreshing={refreshing}
          onRefresh={refresh}
          footer={selecting ? <Button title={`Delete (${picked.length})`} variant="danger" icon={<Trash2 size={16} color={colors.white} />} disabled={!picked.length} loading={busy} onPress={remove} /> : undefined}
        >
          {data?.length ? (
            <Card padded={false}>
              {data.map((n, i) => (
                <Pressable key={n._id} onPress={() => open(n)} style={[styles.row, i > 0 && styles.border, !n.isRead && { backgroundColor: colors.primarySoft }]}>
                  {selecting ? picked.includes(n._id) ? <CheckSquare size={20} color={colors.primary} /> : <Square size={20} color={colors.textFaint} /> : <View style={styles.icon}><Bell size={18} color={colors.primary} /></View>}
                  <View style={{ flex: 1 }}>
                    <T bold>{n.title}</T>
                    {n.body || n.message ? <T v="small">{n.body || n.message}</T> : null}
                    <T v="tiny" style={{ marginTop: 2 }}>{dateTime(n.createdAt)}</T>
                  </View>
                </Pressable>
              ))}
            </Card>
          ) : (
            <Empty title="No notifications" message="New leads and account updates appear here." icon={<Bell size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg },
  border: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

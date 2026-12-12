import React, { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Bell, CheckCheck, CheckCircle2, Circle, Trash2 } from 'lucide-react-native';
import { Empty, ErrorView, Header, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { openLink } from '@/lib/links';
import { AppNotification, userApi } from '@/lib/userApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, shadow, space } from '@/theme';

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - +new Date(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export default function Notifications() {
  const toast = useToast();
  const q = useApi(() => userApi.notifications(1, 100));
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  // Opening the list marks everything read (same as the website).
  useEffect(() => {
    userApi.markAllRead().catch(() => {});
  }, []);

  const remove = async (ids: string[]) => {
    try {
      await userApi.deleteNotifications(ids);
      q.setData((cur) => (cur || []).filter((n) => !ids.includes(n._id)));
      setSelected([]);
      setSelecting(false);
      toast(ids.length > 1 ? `${ids.length} notifications deleted` : 'Notification deleted', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to delete'), 'error');
    }
  };

  const items = q.data || [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Notifications"
        right={
          items.length ? (
            selecting ? (
              <Row gap={14}>
                <Pressable onPress={() => setSelected(selected.length === items.length ? [] : items.map((n) => n._id))} hitSlop={8}>
                  <CheckCheck size={20} color={colors.primary} />
                </Pressable>
                <Pressable
                  disabled={!selected.length}
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert(`Delete ${selected.length} notification${selected.length > 1 ? 's' : ''}?`, undefined, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => remove(selected) },
                    ])
                  }
                >
                  <Trash2 size={20} color={selected.length ? colors.danger : colors.textFaint} />
                </Pressable>
                <Pressable onPress={() => { setSelecting(false); setSelected([]); }} hitSlop={8}>
                  <T v="small" bold color={colors.primary}>Done</T>
                </Pressable>
              </Row>
            ) : (
              <Pressable onPress={() => setSelecting(true)} hitSlop={8}>
                <T v="small" bold color={colors.primary}>
                  Select
                </T>
              </Pressable>
            )
          ) : undefined
        }
      />
      {q.loading ? (
        <Loading />
      ) : q.error ? (
        <ErrorView message={q.error} onRetry={q.reload} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n._id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item }: { item: AppNotification }) => {
            const isSel = selected.includes(item._id);
            const link = item.data?.url || item.data?.link || item.data?.path;
            return (
              <Pressable
                onPress={() => {
                  if (selecting) setSelected((s) => (isSel ? s.filter((x) => x !== item._id) : [...s, item._id]));
                  else if (link) openLink(link);
                }}
                onLongPress={() => {
                  setSelecting(true);
                  setSelected([item._id]);
                }}
                style={[styles.item, !item.isRead && { borderLeftColor: colors.coral, borderLeftWidth: 3 }]}
              >
                {selecting ? (
                  isSel ? <CheckCircle2 size={20} color={colors.primary} /> : <Circle size={20} color={colors.border} />
                ) : (
                  <View style={styles.icon}>
                    <Bell size={18} color={colors.primary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <T bold>{item.title || 'MY DESTINATION'}</T>
                  <T v="small">{item.body || item.message}</T>
                  <T v="tiny" style={{ marginTop: 4 }}>
                    {timeAgo(item.createdAt)}
                  </T>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={<Empty title="You're all caught up" message="Booking updates and offers will appear here." icon={<Bell size={28} color={colors.primary} />} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, ...shadow },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

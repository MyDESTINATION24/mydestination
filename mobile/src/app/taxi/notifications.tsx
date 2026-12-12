import React from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { Bell, Trash2 } from 'lucide-react-native';
import { Card, Empty, Header, Img, Loading, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { listOf, taxi } from '@/lib/taxi/api';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

/** Cab notifications (separate feed from the main app's notifications). */
export default function TaxiNotifications() {
  const toast = useToast();
  const q = useApi(() => taxi.notifications().then((d) => listOf(d, 'results', 'notifications')));

  const remove = async (id: string) => {
    q.setData((cur) => (cur || []).filter((n: any) => String(n.id || n._id) !== id));
    try {
      await taxi.deleteNotification(id);
    } catch (e) {
      toast(errorMessage(e, 'Could not delete'), 'error');
      q.reload();
    }
  };

  const clear = () =>
    Alert.alert('Clear all notifications?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear all',
        style: 'destructive',
        onPress: async () => {
          try {
            await taxi.clearNotifications();
            q.setData([]);
          } catch (e) {
            toast(errorMessage(e, 'Could not clear'), 'error');
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Cab notifications"
        right={
          (q.data || []).length ? (
            <Pressable onPress={clear} hitSlop={10}>
              <T v="small" bold color={colors.danger}>
                Clear all
              </T>
            </Pressable>
          ) : undefined
        }
      />
      {q.loading ? (
        <Loading />
      ) : (
        <FlatList
          data={(q.data || []) as any[]}
          keyExtractor={(n, i) => String(n.id || n._id || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: 40 }}
          refreshing={q.refreshing}
          onRefresh={q.refresh}
          renderItem={({ item: n }) => (
            <Card>
              <Row style={{ alignItems: 'flex-start' }}>
                <Bell size={18} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <T bold>{n.title || 'Notification'}</T>
                  {n.body ? <T v="small">{n.body}</T> : null}
                  {n.image ? <Img uri={n.image} style={{ height: 120, borderRadius: 10, marginTop: 6 }} /> : null}
                  <T v="tiny" style={{ marginTop: 4 }}>
                    {[n.serviceLocationName, n.sentAt ? new Date(n.sentAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ')}
                  </T>
                </View>
                <Pressable onPress={() => remove(String(n.id || n._id))} hitSlop={10}>
                  <Trash2 size={16} color={colors.textFaint} />
                </Pressable>
              </Row>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No notifications" icon={<Bell size={28} color={colors.primary} />} />}
        />
      )}
      <TaxiTabBar active={null} />
    </View>
  );
}

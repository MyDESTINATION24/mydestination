import React, { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { Bell, Calendar, Trash2 } from 'lucide-react-native';
import { Card, Chip, Empty, ErrorView, Header, Loading, T } from '@/components/ui';
import { colors, rupees, space } from '@/theme';
import { errorMessage, listOf, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { formatDateTime, jobTitle, jobType } from '@/lib/jobs';

/** Website driver Notifications: alerts (GET/DELETE /drivers/notifications) and scheduled rides. */
export default function Notifications() {
  const [tab, setTab] = useState<'alerts' | 'schedule'>('alerts');
  const { data, setData, loading, error, reload, refresh, refreshing } = useApi(
    () => (tab === 'alerts' ? req.get('/drivers/notifications', { params: { page: 1, limit: 50 } }) : req.get('/drivers/scheduled-rides', { params: { page: 1, limit: 50 } })).then((b) => listOf(b)),
    [tab],
  );

  const remove = async (id: string) => {
    setData((cur) => (cur || []).filter((n: any) => String(n._id || n.id) !== id));
    req.delete(`/drivers/notifications/${id}`).catch(() => reload());
  };
  const clearAll = () =>
    Alert.alert('Clear all notifications?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete('/drivers/notifications');
            setData([]);
          } catch (e) {
            Alert.alert('Error', errorMessage(e));
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Notifications"
        right={
          tab === 'alerts' && (data || []).length ? (
            <Pressable onPress={clearAll} hitSlop={10}>
              <T v="small" bold color={colors.danger}>
                Clear all
              </T>
            </Pressable>
          ) : undefined
        }
      />
      <View style={{ flexDirection: 'row', gap: space.sm, padding: space.lg, paddingBottom: 0 }}>
        <Chip label="Alerts" active={tab === 'alerts'} onPress={() => setTab('alerts')} icon={<Bell size={14} color={tab === 'alerts' ? colors.white : colors.text} />} />
        <Chip label="Scheduled" active={tab === 'schedule'} onPress={() => setTab('schedule')} icon={<Calendar size={14} color={tab === 'schedule' ? colors.white : colors.text} />} />
      </View>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={data || []}
          keyExtractor={(n: any, i) => String(n._id || n.id || n.rideId || i)}
          contentContainerStyle={{ padding: space.lg, gap: space.sm }}
          refreshControl={<RefreshControl refreshing={!!refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <Empty title={tab === 'alerts' ? 'No notifications' : 'No scheduled rides yet'} message={tab === 'alerts' ? 'Updates from admin and your trips show here.' : 'Scheduled bookings show here when they are assigned.'} />
          }
          renderItem={({ item: n }: any) =>
            tab === 'alerts' ? (
              <Card style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <T bold>{n.title || 'Notification'}</T>
                  <T v="small">{n.body || n.message || ''}</T>
                  <T v="tiny" style={{ marginTop: 4 }}>
                    {formatDateTime(n.sentAt || n.createdAt)}
                  </T>
                </View>
                <Pressable onPress={() => remove(String(n._id || n.id))} hitSlop={10}>
                  <Trash2 size={18} color={colors.textFaint} />
                </Pressable>
              </Card>
            ) : (
              <Card>
                <T bold>
                  {jobTitle(jobType(n))} · {rupees(n.fare || n.baseFare)}
                </T>
                <T v="small">{formatDateTime(n.scheduledAt)}</T>
                <T v="tiny" lines={1}>
                  {n.pickupAddress || 'Pickup'} → {n.dropAddress || 'Drop'}
                </T>
              </Card>
            )
          }
        />
      )}
    </View>
  );
}

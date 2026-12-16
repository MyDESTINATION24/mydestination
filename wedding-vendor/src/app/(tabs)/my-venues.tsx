import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Building2, Edit3, MapPin, Plus, Trash2, Users } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Img, Loading, Row, Screen, SectionTitle, statusTone, T } from '@/components/ui';
import TopBar from '@/components/TopBar';
import { useToast } from '@/components/toast';
import { colors, rupees, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useFocusRefetch } from '@/lib/useFocusRefetch';
import { fetchVenues } from '@/lib/venues';

/** Website MyVenues: status, details, edit and delete. */
export default function MyVenues() {
  const toast = useToast();
  const { data, setData, loading, error, refreshing, refresh, reload } = useApi(fetchVenues);
  useFocusRefetch(refresh);

  const remove = (v: any) =>
    Alert.alert('Delete this venue?', `"${v.name}" will be removed from My Destination. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await req.delete(`/wedding/vendor/venues/${v._id}`);
            setData((d) => (d || []).filter((x) => x._id !== v._id));
            toast('Venue deleted', 'success');
          } catch (e) {
            toast(errorMessage(e, 'Could not delete the venue'), 'error');
          }
        },
      },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="My Venues" />
      {loading && !data ? (
        <Loading label="Loading venues…" />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen edges={[]} refreshing={refreshing} onRefresh={refresh}>
          {data?.length ? (
            <>
              <SectionTitle title={`${data.length} venue${data.length === 1 ? '' : 's'}`} action="Add new" onAction={() => router.navigate('/(tabs)/add-venue')} />
              {data.map((v) => (
                <Card key={v._id} padded={false} style={styles.card}>
                  <View>
                    <Img uri={v.image || v.images?.[0]} style={styles.photo} />
                    <View style={styles.badge}><Badge label={v.status || 'pending'} tone={statusTone(v.status || 'pending')} /></View>
                  </View>
                  <View style={{ padding: space.lg }}>
                    <T v="h3">{v.name}</T>
                    <Row gap={space.lg} style={{ marginTop: 6 }}>
                      <Row gap={4} style={{ flexShrink: 1 }}><MapPin size={13} color={colors.primary} /><T v="small" lines={1}>{v.destination?.name || 'No destination'}</T></Row>
                      <Row gap={4}><Users size={13} color={colors.primary} /><T v="small">{v.capacity || 0} guests</T></Row>
                    </Row>
                    <T v="h3" color={colors.primary} style={{ marginTop: space.sm }}>{rupees(v.pricePerDay)} <T v="small">/ day</T></T>
                    {v.status === 'rejected' ? <T v="small" color={colors.danger} style={{ marginTop: space.sm }}>This venue was rejected. Edit the details to send it for verification again.</T> : null}
                    <Row gap={space.md} style={{ marginTop: space.md }}>
                      <Button title="Edit" small variant="secondary" icon={<Edit3 size={14} color={colors.primary} />} onPress={() => router.push(`/venue/${v._id}`)} style={{ flex: 1 }} />
                      <Button title="Delete" small variant="outline" icon={<Trash2 size={14} color={colors.danger} />} textColor={colors.danger} onPress={() => remove(v)} style={{ flex: 1, borderColor: colors.danger }} />
                    </Row>
                  </View>
                </Card>
              ))}
            </>
          ) : (
            <View style={{ marginTop: 40 }}>
              <Empty title="Start Your Portfolio" message="Add your first venue. Couples can find it once our team approves it." icon={<Building2 size={28} color={colors.primary} />} />
              <Button title="Add Venue" variant="maroon" icon={<Plus size={16} color={colors.white} />} onPress={() => router.navigate('/(tabs)/add-venue')} />
            </View>
          )}
        </Screen>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', marginBottom: space.lg },
  photo: { width: '100%', height: 180 },
  badge: { position: 'absolute', top: 12, right: 12 },
});

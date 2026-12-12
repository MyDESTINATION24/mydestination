import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Eye, MapPin, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Header, Img, Loading, Row, Screen, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { fetchMyProperties } from '@/lib/partner';

/** Website PartnerProperties: my properties grouped by type, with details / edit / delete. */
export default function Properties() {
  const toast = useToast();
  const [deleting, setDeleting] = useState<string | null>(null);
  const { data, loading, error, refreshing, refresh, reload, setData } = useApi(fetchMyProperties);

  const groups = (data || []).reduce<Record<string, any[]>>((acc, p) => {
    const t = p.propertyType || 'other';
    (acc[t] = acc[t] || []).push(p);
    return acc;
  }, {});

  const remove = (p: any) =>
    Alert.alert('Delete property?', `"${p.propertyName}" and its room types will be removed. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeleting(p._id);
          try {
            await req.delete(`/properties/${p._id}`);
            setData((list) => (list || []).filter((x) => x._id !== p._id));
            toast('Property deleted', 'success');
          } catch (e) {
            toast(errorMessage(e, 'Failed to delete property'), 'error');
          } finally {
            setDeleting(null);
          }
        },
      },
    ]);

  return (
    <>
      <Header
        title="My Properties"
        subtitle={data ? `${data.length} listed` : undefined}
        back={false}
        right={<Button title="Add" small icon={<Plus size={14} color={colors.white} />} onPress={() => router.push('/join')} />}
      />
      {loading && !data ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen refreshing={refreshing} onRefresh={refresh}>
          {!data?.length ? (
            <Empty title="No properties yet" message="Start by adding your first property." action="Add Property" onAction={() => router.push('/join')} />
          ) : (
            Object.entries(groups).map(([type, list]) => (
              <View key={type} style={{ marginBottom: space.lg }}>
                <T v="tiny" bold style={{ marginBottom: space.sm, letterSpacing: 1 }}>
                  {type.toUpperCase()} · {list.length}
                </T>
                <View style={{ gap: space.md }}>
                  {list.map((p) => (
                    <Card key={p._id} padded={false} onPress={() => router.push(`/property/${p._id}`)}>
                      <Row style={{ padding: space.md, alignItems: 'flex-start' }} gap={space.md}>
                        <Img uri={p.coverImage} style={styles.cover} />
                        <View style={{ flex: 1 }}>
                          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <T bold lines={2} style={{ flex: 1 }}>{p.propertyName || 'Untitled'}</T>
                            <Badge label={p.isLive ? 'live' : p.status || 'pending'} tone={p.isLive ? 'success' : statusTone(p.status)} />
                          </Row>
                          <Row gap={4} style={{ marginTop: 2 }}>
                            <MapPin size={12} color={colors.textFaint} />
                            <T v="tiny" lines={1}>{[p.address?.city, p.address?.state].filter(Boolean).join(', ') || 'Unknown city'}</T>
                          </Row>
                          <T v="tiny" lines={2} style={{ marginTop: 4 }}>{p.shortDescription || 'No short description'}</T>
                        </View>
                      </Row>
                      <Row style={styles.actions}>
                        <Button title="Details" small variant="secondary" icon={<Eye size={14} color={colors.primary} />} onPress={() => router.push(`/property/${p._id}`)} style={{ flex: 1 }} />
                        <Button title="Edit" small variant="outline" icon={<Pencil size={14} color={colors.primary} />} onPress={() => router.push(`/join/${p.propertyType}?id=${p._id}`)} style={{ flex: 1 }} />
                        <Button title="" small variant="ghost" loading={deleting === p._id} icon={<Trash2 size={16} color={colors.danger} />} onPress={() => remove(p)} style={{ width: 44, backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft }} />
                      </Row>
                    </Card>
                  ))}
                </View>
              </View>
            ))
          )}
        </Screen>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cover: { width: 72, height: 72, borderRadius: 14 },
  actions: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
});

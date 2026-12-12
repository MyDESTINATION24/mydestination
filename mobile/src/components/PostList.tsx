import React from 'react';
import { FlatList, View } from 'react-native';
import { router } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import { stripHtml } from './HtmlView';
import { Badge, Card, Empty, ErrorView, Img, Loading, Row, T } from './ui';
import type { Post } from '@/lib/contentApi';
import { colors, space } from '@/theme';

/** List of blog posts / articles / section items, each opening its detail page. */
export default function PostList({
  q,
  hrefOf,
  emptyTitle,
}: {
  q: { data: Post[] | null; loading: boolean; error: string | null; refreshing: boolean; refresh: () => void; reload: () => void };
  hrefOf: (p: Post) => string;
  emptyTitle: string;
}) {
  if (q.loading) return <Loading />;
  if (q.error) return <ErrorView message={q.error} onRetry={q.reload} />;
  return (
    <FlatList
      data={q.data || []}
      keyExtractor={(p) => p._id}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }}
      refreshing={q.refreshing}
      onRefresh={q.refresh}
      renderItem={({ item }) => (
        <Card padded={false} style={{ overflow: 'hidden' }} onPress={() => router.push(hrefOf(item) as any)}>
          <Img uri={item.image} style={{ height: 180 }} />
          <View style={{ padding: space.md, gap: 6 }}>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {item.badge ? <Badge label={item.badge} tone="warning" /> : null}
              {item.category ? <Badge label={item.category} tone="brand" /> : null}
            </Row>
            <T v="h3" lines={2}>
              {stripHtml(item.title)}
            </T>
            {item.excerpt ? (
              <T v="small" lines={3}>
                {stripHtml(item.excerpt)}
              </T>
            ) : null}
            <T v="tiny">{[item.date, item.readTime].filter(Boolean).join(' · ')}</T>
          </View>
        </Card>
      )}
      ListEmptyComponent={<Empty title={emptyTitle} icon={<BookOpen size={28} color={colors.primary} />} />}
    />
  );
}

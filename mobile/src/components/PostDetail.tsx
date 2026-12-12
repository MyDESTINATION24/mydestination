import React from 'react';
import { Share, View, Pressable } from 'react-native';
import { Share2 } from 'lucide-react-native';
import HtmlView, { stripHtml } from './HtmlView';
import { Badge, ErrorView, Header, Img, Loading, Row, Screen, T } from './ui';
import type { Post } from '@/lib/contentApi';
import { colors, space } from '@/theme';

export default function PostDetail({
  title,
  post,
  loading,
  error,
  reload,
  shareUrl,
}: {
  title: string;
  post: Post | null | undefined;
  loading: boolean;
  error: string | null;
  reload: () => void;
  shareUrl?: string;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={title}
        right={
          post ? (
            <Pressable hitSlop={10} onPress={() => Share.share({ message: `${stripHtml(post.title)}${shareUrl ? `\n${shareUrl}` : ''}` })}>
              <Share2 size={20} color={colors.text} />
            </Pressable>
          ) : undefined
        }
      />
      {loading ? (
        <Loading />
      ) : error || !post ? (
        <ErrorView message={error || 'Not found'} onRetry={reload} />
      ) : (
        <Screen contentStyle={{ padding: 0 }}>
          {post.image ? <Img uri={post.image} style={{ height: 230 }} /> : null}
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {post.badge ? <Badge label={post.badge} tone="warning" /> : null}
              {post.category ? <Badge label={post.category} tone="brand" /> : null}
            </Row>
            <T v="h1">{stripHtml(post.title)}</T>
            <T v="small">{[post.date, post.readTime].filter(Boolean).join(' · ')}</T>
            <View style={{ marginTop: space.md }}>
              <HtmlView html={post.content || post.excerpt} />
            </View>
          </View>
        </Screen>
      )}
    </View>
  );
}

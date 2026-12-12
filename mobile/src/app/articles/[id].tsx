import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import PostDetail from '@/components/PostDetail';
import { contentApi } from '@/lib/contentApi';
import { SITE_URL } from '@/lib/config';
import { useApi } from '@/lib/useApi';

export default function ArticleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(async () => (await contentApi.articles()).find((a) => a._id === id) || null, [id]);
  return <PostDetail title="Article" post={q.data} loading={q.loading} error={q.error} reload={q.reload} shareUrl={`${SITE_URL}/articles/${id}`} />;
}

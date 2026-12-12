import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import PostDetail from '@/components/PostDetail';
import { contentApi } from '@/lib/contentApi';
import { SITE_URL } from '@/lib/config';
import { useApi } from '@/lib/useApi';

export default function BlogDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi(async () => (await contentApi.blogs()).find((b) => b._id === id) || null, [id]);
  return <PostDetail title="Blog" post={q.data} loading={q.loading} error={q.error} reload={q.reload} shareUrl={`${SITE_URL}/blogs/${id}`} />;
}

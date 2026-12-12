import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import PostDetail from '@/components/PostDetail';
import { contentApi } from '@/lib/contentApi';
import { SITE_URL } from '@/lib/config';
import { useApi } from '@/lib/useApi';

export default function SectionItem() {
  const { slug, id } = useLocalSearchParams<{ slug: string; id: string }>();
  const q = useApi(async () => {
    const data = await contentApi.sectionItem(String(slug), String(id));
    return data?.item || data;
  }, [slug, id]);
  return <PostDetail title="Read" post={q.data} loading={q.loading} error={q.error} reload={q.reload} shareUrl={`${SITE_URL}/sections/${slug}/${id}`} />;
}

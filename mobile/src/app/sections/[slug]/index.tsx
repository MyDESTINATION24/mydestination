import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import PostList from '@/components/PostList';
import { Header } from '@/components/ui';
import { contentApi } from '@/lib/contentApi';
import { useApi } from '@/lib/useApi';
import { colors } from '@/theme';

/** CMS content section (e.g. /sections/articles) and its items. */
export default function SectionPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useApi(() => contentApi.section(String(slug)), [slug]);
  const list = { ...q, data: (q.data?.items || []) as any[] };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={q.data?.section?.title || 'Explore'} subtitle={q.data?.section?.subtitle} />
      <PostList q={list} hrefOf={(p) => `/sections/${slug}/${p._id}`} emptyTitle="Nothing here yet" />
    </View>
  );
}

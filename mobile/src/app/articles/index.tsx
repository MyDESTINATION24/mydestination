import React from 'react';
import { View } from 'react-native';
import PostList from '@/components/PostList';
import { Header } from '@/components/ui';
import { contentApi } from '@/lib/contentApi';
import { useApi } from '@/lib/useApi';
import { colors } from '@/theme';

export default function Articles() {
  const q = useApi(() => contentApi.articles());
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Travel articles" />
      <PostList q={q} hrefOf={(p) => `/articles/${p._id}`} emptyTitle="No articles yet" />
    </View>
  );
}

import React from 'react';
import { View } from 'react-native';
import PostList from '@/components/PostList';
import { Header } from '@/components/ui';
import { contentApi } from '@/lib/contentApi';
import { useApi } from '@/lib/useApi';
import { colors } from '@/theme';

export default function Blogs() {
  const q = useApi(() => contentApi.blogs());
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Blogs & travel hacks" />
      <PostList q={q} hrefOf={(p) => `/blogs/${p._id}`} emptyTitle="No blogs yet" />
    </View>
  );
}

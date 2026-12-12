import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import HtmlView from '@/components/HtmlView';
import { Card, Empty, Header, Loading, Screen, T } from '@/components/ui';
import { userApi } from '@/lib/userApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

const TITLES: Record<string, string> = {
  about: 'About us',
  terms: 'Terms & conditions',
  privacy: 'Privacy policy',
  cancellation: 'Cancellation policy',
  careers: 'Careers',
  legal: 'Legal',
};

export default function LegalPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const key = String(slug || '').toLowerCase();
  const q = useApi(() => userApi.infoPage(key === 'legal' ? 'terms' : key).catch(() => null), [key], { enabled: key !== 'contact' });
  if (key === 'contact') return <Redirect href="/contact" />;

  const content: string = q.data?.content || '';
  const isHtml = /<[a-z][\s\S]*>/i.test(content);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={q.data?.title || TITLES[key] || 'Information'} />
      {q.loading ? (
        <Loading />
      ) : !content ? (
        <Empty title="Not available yet" message="This page hasn't been published. Please check back later or contact us." />
      ) : (
        <Screen>
          <Card>
            {isHtml ? (
              <HtmlView html={content} />
            ) : (
              <T style={{ lineHeight: 23 }} color={colors.text}>
                {content}
              </T>
            )}
          </Card>
          {q.data?.updatedAt ? (
            <T v="tiny" center style={{ marginTop: space.lg }}>
              Last updated {new Date(q.data.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </T>
          ) : null}
        </Screen>
      )}
    </View>
  );
}

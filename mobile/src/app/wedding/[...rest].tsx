import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import WebFallback from '@/components/WebFallback';

export default function WeddingFallback() {
  const { rest } = useLocalSearchParams<{ rest?: string[] }>();
  const sub = Array.isArray(rest) ? rest.join('/') : rest || '';
  return <WebFallback title="Weddings" path={`/wedding${sub ? `/${sub}` : ''}`} />;
}

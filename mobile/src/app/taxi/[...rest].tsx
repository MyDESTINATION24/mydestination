import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import WebFallback from '@/components/WebFallback';

export default function TaxiFallback() {
  const { rest } = useLocalSearchParams<{ rest?: string[] }>();
  const sub = Array.isArray(rest) ? rest.join('/') : rest || '';
  return <WebFallback title="Cabs & trips" path={`/taxi/user${sub ? `/${sub}` : ''}`} />;
}

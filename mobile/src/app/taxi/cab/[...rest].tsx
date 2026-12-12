import { Redirect, useLocalSearchParams } from 'expo-router';

/** /cab/shared -> cab share; /cab/airport and /cab/spiritual are normal rides. */
export default function CabRedirect() {
  const { rest } = useLocalSearchParams<{ rest?: string[] }>();
  const first = Array.isArray(rest) ? rest[0] : rest;
  return <Redirect href={String(first || '').startsWith('shared') ? '/taxi/pooling' : '/taxi/ride/select-location'} />;
}

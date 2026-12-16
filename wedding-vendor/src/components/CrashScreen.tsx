import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '@/theme';

/**
 * A released app closes without a word on a JavaScript error. Show the error
 * instead, so a screenshot is enough to find the cause. Uses plain parts only
 * (no fonts, icons or providers), since any of those may be what failed.
 */
export default function CrashScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const e = error as { message?: string; stack?: string } | null;
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.text}>Please send a screenshot of this page to support, then try again.</Text>
      <ScrollView style={styles.box}>
        <Text selectable style={styles.code}>{String(e?.message || error)}{'\n\n'}{String(e?.stack || '').slice(0, 1500)}</Text>
      </ScrollView>
      <Pressable style={styles.button} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

type Handler = (error: unknown, isFatal?: boolean) => void;
let show: ((error: unknown) => void) | null = null;
let early: unknown = null;

// Errors outside rendering (events, timers, start-up code). Rendering errors reach the ErrorBoundary.
const utils = (globalThis as any).ErrorUtils as { getGlobalHandler(): Handler; setGlobalHandler(h: Handler): void } | undefined;
if (utils && !__DEV__) {
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    if (!isFatal) return previous?.(error, isFatal);
    if (show) show(error);
    else early = error;
  });
}

export function CrashGuard({ children }: { children: React.ReactNode }) {
  const [error, setError] = useState<unknown>(() => early);
  useEffect(() => {
    show = setError;
    return () => {
      show = null;
    };
  }, []);
  if (error) return <CrashScreen error={error} onRetry={() => setError(null)} />;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pink, padding: 24, paddingTop: 72, paddingBottom: 48 },
  title: { fontSize: 22, fontWeight: '800', color: colors.maroon },
  text: { fontSize: 14, color: colors.text, marginTop: 8 },
  box: { flex: 1, backgroundColor: colors.white, borderRadius: 14, padding: 14, marginVertical: 20 },
  code: { fontSize: 12, color: colors.text },
  button: { backgroundColor: colors.maroon, borderRadius: 14, padding: 16, alignItems: 'center' },
  buttonText: { color: colors.white, fontWeight: '700', fontSize: 15 },
});

import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetInfo } from '@react-native-community/netinfo';
import { Wifi, WifiOff } from 'lucide-react-native';
import { colors } from '@/theme';

/**
 * Thin strip under the status bar: "You're offline" while there's no connection,
 * then "Back online" for a moment when it returns. Screens keep their own
 * retry buttons; this just explains why they failed.
 */
export default function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const { isConnected, isInternetReachable } = useNetInfo();
  // null = still unknown; only treat an explicit false as offline.
  const offline = isConnected === false || isInternetReachable === false;
  const [mode, setMode] = useState<'hidden' | 'offline' | 'back'>('hidden');
  const wasOffline = useRef(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (offline) {
      wasOffline.current = true;
      setMode('offline');
    } else if (wasOffline.current) {
      wasOffline.current = false;
      setMode('back');
      timer = setTimeout(() => setMode('hidden'), 2200);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [offline]);

  useEffect(() => {
    Animated.timing(anim, { toValue: mode === 'hidden' ? 0 : 1, duration: 220, useNativeDriver: true }).start();
  }, [mode, anim]);

  const back = mode === 'back';
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bar,
        { paddingTop: insets.top + 4, backgroundColor: back ? colors.success : '#334155' },
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] },
      ]}
      accessibilityLiveRegion="polite"
      aria-hidden={mode === 'hidden'}
      importantForAccessibility={mode === 'hidden' ? 'no-hide-descendants' : 'auto'}
    >
      {back ? <Wifi size={14} color={colors.white} /> : <WifiOff size={14} color={colors.white} />}
      <Text style={styles.text}>{back ? 'Back online' : "You're offline — check your connection"}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 90, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 6 },
  text: { color: colors.white, fontSize: 12, fontWeight: '700' },
});

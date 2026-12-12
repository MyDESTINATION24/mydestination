import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '@/theme';

export const SPLASH_BG = colors.bg;
const DURATION = 1600;
// brand-lockup.png: emblem + "MY DESTINATION" + "अतिथि देवो भवः", 925 × 532.
const LOCKUP_RATIO = 532 / 925;

/**
 * The full brand lockup, centred, picking up from the native splash (same image
 * and size): a soft glow and a gentle breath, then the whole splash fades into the app. Sizes are exact pixels from the screen width
 * (percentage sizes inside absolute views don't resolve on Android, which drew
 * the wordmark at its natural 925 px and cut it off).
 */
export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { width } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  const [markReady, setMarkReady] = useState(false);

  // 280 dp = the native splash imageWidth in app.json, so the handover is seamless.
  const lockupW = Math.round(Math.min(280, width * 0.8));
  const lockupH = Math.round(lockupW * LOCKUP_RATIO);
  const halo = Math.round(lockupW * 0.72);

  // Safety net: if the image's onLoadEnd never fires, don't keep the app on the splash.
  useEffect(() => {
    const t = setTimeout(() => setMarkReady(true), 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || !markReady) return;
    let mounted = true;
    const transition = Animated.timing(progress, {
      toValue: 1,
      duration: DURATION,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });

    const reveal = async () => {
      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (!mounted) return;
      await SplashScreen.hideAsync().catch(() => {});
      if (!mounted) return;
      if (reduceMotion) {
        onDone();
        return;
      }
      transition.start(({ finished }) => {
        if (finished && mounted) onDone();
      });
    };

    void reveal();
    return () => {
      mounted = false;
      transition.stop();
    };
  }, [ready, markReady, onDone, progress]);

  return (
    <Animated.View
      style={[styles.splash, { opacity: progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }) }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Soft glow behind the emblem (upper part of the lockup). */}
      <Animated.View
        style={[
          styles.halo,
          {
            width: halo,
            height: halo,
            borderRadius: halo / 2,
            marginTop: -lockupH * 0.28,
            opacity: progress.interpolate({ inputRange: [0, 0.3, 0.8, 1], outputRange: [0, 0.9, 0.6, 0] }),
            transform: [{ scale: progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.7, 1, 1.12] }) }],
          },
        ]}
      />
      <Animated.View
        style={{
          // Starts exactly like the native splash (visible, same size), then a gentle breath.
          transform: [{ scale: progress.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [1, 1.05, 1, 1.02] }) }],
        }}
      >
        <Image
          source={require('../../assets/images/brand-lockup.png')}
          resizeMode="contain"
          style={{ width: lockupW, height: lockupH }}
          onLoadEnd={() => setMarkReady(true)}
          accessibilityLabel="MY DESTINATION"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  splash: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SPLASH_BG,
  },
  halo: { position: 'absolute', backgroundColor: colors.primarySoft },
});

import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '@/theme';

export const SPLASH_BG = colors.bg;
const LOGO_SIZE = 200;
const DURATION = 1500;

export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [markReady, setMarkReady] = useState(false);

  // Safety net: if the logo's onLoadEnd never fires, don't keep the app on the splash.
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

  const logoLift = progress.interpolate({ inputRange: [0, 0.12, 0.44, 1], outputRange: [0, 0, -23, -23] });

  return (
    <Animated.View
      style={[styles.splash, { opacity: progress.interpolate({ inputRange: [0, 0.76, 1], outputRange: [1, 1, 0] }) }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          styles.halo,
          {
            opacity: progress.interpolate({ inputRange: [0, 0.26, 0.74, 1], outputRange: [0, 0.8, 0.5, 0] }),
            transform: [{ translateY: logoLift }, { scale: progress.interpolate({ inputRange: [0, 0.48, 1], outputRange: [0.65, 1, 1.16] }) }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          {
            opacity: progress.interpolate({ inputRange: [0, 0.14, 0.5, 1], outputRange: [0, 0.55, 0, 0] }),
            transform: [{ translateY: logoLift }, { scale: progress.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.75, 1.45, 1.45] }) }],
          },
        ]}
      />
      <Animated.View
        style={{
          transform: [
            { translateY: logoLift },
            { scale: progress.interpolate({ inputRange: [0, 0.23, 0.44, 1], outputRange: [1, 1.07, 0.98, 1.025] }) },
          ],
        }}
      >
        <Image
          source={require('../../assets/images/splash-icon.png')}
          resizeMode="contain"
          style={styles.logo}
          onLoadEnd={() => setMarkReady(true)}
        />
      </Animated.View>
      <View style={styles.wordmarkSlot}>
        <Animated.Image
          source={require('../../assets/images/brand-wordmark.png')}
          resizeMode="contain"
          style={[
            styles.wordmark,
            {
              opacity: progress.interpolate({ inputRange: [0, 0.24, 0.48, 1], outputRange: [0, 0, 1, 1] }),
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 0.24, 0.48, 1], outputRange: [14, 14, 0, 0] }) }],
            },
          ]}
        />
      </View>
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
  halo: { position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: colors.primarySoft },
  ring: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: colors.coral },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  wordmarkSlot: { position: 'absolute', top: '50%', marginTop: 74, width: '78%', maxWidth: 270 },
  wordmark: { width: '100%', aspectRatio: 925 / 132 },
});

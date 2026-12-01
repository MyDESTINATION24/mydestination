import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { colors } from '@/theme';

/**
 * Animated intro that takes over from the native splash.
 * The native splash shows the same circle logo (200dp image, logo 125dp)
 * centred on #123B2D, so the hand-off is seamless; then the logo springs,
 * rings ripple out, the name and tagline rise in, and it all fades away.
 */
const LOGO = 125;

export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { height } = useWindowDimensions();
  const logoScale = useRef(new Animated.Value(1)).current;
  const logoLift = useRef(new Animated.Value(0)).current;
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    // Hide the native splash only once this view is drawn underneath it.
    SplashScreen.hideAsync().catch(() => {});

    const ripple = (v: Animated.Value, delay: number) =>
      Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true })]);

    Animated.sequence([
      // Gentle "breath" on the logo.
      Animated.sequence([
        Animated.timing(logoScale, { toValue: 0.88, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1.12, friction: 4, tension: 120, useNativeDriver: true }),
      ]),
      Animated.parallel([
        ripple(ring1, 0),
        ripple(ring2, 220),
        Animated.timing(logoLift, { toValue: -46, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 6, useNativeDriver: true }),
        Animated.sequence([Animated.delay(160), Animated.timing(title, { toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
        Animated.sequence([Animated.delay(340), Animated.timing(tagline, { toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
        Animated.sequence([Animated.delay(420), Animated.timing(shimmer, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]),
      ]),
      Animated.delay(380),
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(logoScale, { toValue: 1.25, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    ]).start(() => onDone());
  }, [ready, logoScale, logoLift, ring1, ring2, title, tagline, shimmer, fade, onDone]);

  const ringStyle = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.45, 0] }),
    transform: [{ translateY: logoLift }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
  });
  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]} pointerEvents="none">
      <LinearGradient colors={['#123B2D', '#123B2D', '#1E5B45']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <Animated.View style={[styles.ring, ringStyle(ring1)]} />
        <Animated.View style={[styles.ring, ringStyle(ring2)]} />
        <Animated.Image
          source={require('../../assets/images/logo-circle.png')}
          style={{ width: LOGO, height: LOGO, transform: [{ translateY: logoLift }, { scale: logoScale }] }}
          resizeMode="contain"
        />
        <View style={[styles.text, { top: height / 2 + 20 }]}>
          <Animated.Text style={[styles.title, rise(title)]}>My Destination</Animated.Text>
          <Animated.View style={[styles.bar, { opacity: shimmer, transform: [{ scaleX: shimmer }] }]} />
          <Animated.Text style={[styles.tagline, rise(tagline)]}>Hotels · Cabs · Weddings · Tours</Animated.Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: LOGO, height: LOGO, borderRadius: LOGO / 2, borderWidth: 2, borderColor: colors.mint },
  text: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { color: colors.white, fontSize: 30, fontWeight: '800', letterSpacing: 0.5 },
  bar: { width: 64, height: 3, borderRadius: 2, backgroundColor: colors.mint, marginVertical: 10 },
  tagline: { color: '#CFE9DD', fontSize: 14, fontWeight: '600', letterSpacing: 1 },
});

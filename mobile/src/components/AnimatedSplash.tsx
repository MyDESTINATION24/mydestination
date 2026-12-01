import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';

/**
 * Animated intro that takes over from the native splash.
 * The native splash (app.json) shows splash-icon.png at 200dp on SPLASH_BG;
 * the logo fills ~98% of that image, so LOGO matches it and the hand-off is seamless.
 * Then a sunrise glow swells behind the logo, sky/sunset rings ripple out,
 * the logo lifts, the name and tagline rise in, and everything fades away.
 * Colours come from the logo: sunset orange, sun cream, sky blue.
 */
export const SPLASH_BG = '#FFF8EF';
const LOGO = 196;
const SUNSET = '#F2551F';
const SKY = '#22B5E5';

export default function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { height } = useWindowDimensions();
  const logoScale = useRef(new Animated.Value(1)).current;
  const logoLift = useRef(new Animated.Value(0)).current;
  const sky = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    // Hide the native splash only once this view is drawn underneath it.
    SplashScreen.hideAsync().catch(() => {});

    const ripple = (v: Animated.Value, delay: number) =>
      Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: true })]);
    const rise = (v: Animated.Value, delay: number) =>
      Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true })]);

    Animated.sequence([
      Animated.parallel([
        // Sky warms up and the sun glow swells behind the logo.
        Animated.timing(sky, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(logoScale, { toValue: 0.9, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(logoScale, { toValue: 1.08, friction: 4, tension: 110, useNativeDriver: true }),
        ]),
      ]),
      Animated.parallel([
        ripple(ring1, 0),
        ripple(ring2, 240),
        Animated.timing(logoLift, { toValue: -84, duration: 560, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 0.86, friction: 6, useNativeDriver: true }),
        rise(title, 160),
        rise(tagline, 340),
        Animated.sequence([Animated.delay(420), Animated.timing(bar, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]),
      ]),
      Animated.delay(420),
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(logoScale, { toValue: 1.1, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    ]).start(() => onDone());
  }, [ready, logoScale, logoLift, sky, glow, ring1, ring2, title, tagline, bar, fade, onDone]);

  const ringStyle = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
    transform: [{ translateY: logoLift }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 2.4] }) }],
  });
  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100, backgroundColor: SPLASH_BG }]} pointerEvents="none">
      {/* Starts flat (same as the native splash), then a sunrise wash fades in. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: sky }]}>
        <LinearGradient colors={['#E3F6FD', SPLASH_BG, '#FFE6D2']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.glow,
            {
              opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] }),
              transform: [{ translateY: logoLift }, { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            },
          ]}
        />
        <Animated.View style={[styles.ring, { borderColor: SKY }, ringStyle(ring1)]} />
        <Animated.View style={[styles.ring, { borderColor: SUNSET }, ringStyle(ring2)]} />
        <Animated.Image
          source={require('../../assets/images/splash-icon.png')}
          style={{ width: LOGO, height: LOGO, transform: [{ translateY: logoLift }, { scale: logoScale }] }}
          resizeMode="contain"
        />
        <View style={[styles.text, { top: height / 2 + 52 }]}>
          <Animated.Text style={[styles.title, rise(title)]}>My Destination</Animated.Text>
          <Animated.View style={[styles.barWrap, { opacity: bar, transform: [{ scaleX: bar }] }]}>
            <LinearGradient colors={[SKY, '#F9A825', SUNSET]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
          <Animated.Text style={[styles.tagline, rise(tagline)]}>Hotels · Cabs · Weddings · Tours</Animated.Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: LOGO * 1.12, height: LOGO * 1.12, borderRadius: LOGO, backgroundColor: '#FFF1C9' },
  ring: { position: 'absolute', width: LOGO, height: LOGO, borderRadius: LOGO / 2, borderWidth: 2 },
  text: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { color: '#B8360F', fontSize: 32, fontWeight: '900', letterSpacing: 0.5 },
  barWrap: { width: 76, height: 4, borderRadius: 2, overflow: 'hidden', marginVertical: 10 },
  tagline: { color: '#7A4A32', fontSize: 14, fontWeight: '600', letterSpacing: 1 },
});

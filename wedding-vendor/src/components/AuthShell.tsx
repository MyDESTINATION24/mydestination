import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Svg, { Path } from 'react-native-svg';
import { ArrowLeft } from 'lucide-react-native';
import { T } from './ui';
import { colors, space } from '@/theme';

/**
 * Frame for sign-in / sign-up / OTP in the logo's own colours: the artwork on its
 * pink, then its wave bands running into the white form sheet.
 */
export default function AuthShell({ children, onBack, hideBack }: { children: React.ReactNode; onBack?: () => void; hideBack?: boolean }) {
  const insets = useSafeAreaInsets();
  const back = onBack || (() => (router.canGoBack() ? router.back() : router.replace('/login')));
  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <SafeAreaView edges={['top']} style={styles.hero}>
          {hideBack ? null : (
            <Pressable onPress={back} style={[styles.back, { top: insets.top + space.sm }]} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
              <ArrowLeft size={20} color={colors.maroon} />
            </Pressable>
          )}
          <Image source={require('../../assets/images/logo.png')} style={[styles.logo, hideBack && styles.logoLarge]} accessibilityIgnoresInvertColors />
          <T style={styles.brand}>MY DESTINATION</T>
          <T style={styles.partner}>VENDOR</T>
        </SafeAreaView>
        <Svg width="100%" height={64} viewBox="0 0 375 64" preserveAspectRatio="none">
          <Path d="M0 30 C70 -6 130 2 200 22 C270 42 320 30 375 6 V64 H0 Z" fill={colors.coral} />
          <Path d="M0 42 C70 6 130 12 200 32 C270 52 320 42 375 20 V64 H0 Z" fill={colors.crimson} />
          <Path d="M0 52 C70 18 130 24 200 42 C270 60 320 54 375 34 V64 H0 Z" fill={colors.maroon} />
          <Path d="M0 62 C70 32 130 36 200 52 C270 66 320 64 375 48 V64 H0 Z" fill={colors.white} />
        </Svg>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {children}
        </SafeAreaView>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pink },
  hero: { alignItems: 'center', paddingBottom: space.md },
  back: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  logo: { width: 130, height: 130, marginTop: space.sm },
  logoLarge: { width: 210, height: 210, marginTop: space.lg },
  brand: { fontFamily: 'Inter_900Black', fontSize: 23, color: colors.maroon, letterSpacing: 1.5 },
  partner: { fontFamily: 'Inter_800ExtraBold', fontSize: 11, color: colors.crimson, letterSpacing: 6, marginTop: 2 },
  sheet: { flexGrow: 1, backgroundColor: colors.white, marginTop: -1, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
});

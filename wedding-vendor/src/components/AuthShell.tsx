import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { ArrowLeft } from 'lucide-react-native';
import { T } from './ui';
import { colors, space } from '@/theme';

/**
 * Branded frame for sign-in / sign-up / OTP: the logo on the wedding
 * maroon, with the form on a rounded white sheet.
 */
export default function AuthShell({ children, onBack, hideBack }: { children: React.ReactNode; onBack?: () => void; hideBack?: boolean }) {
  const insets = useSafeAreaInsets();
  const back = onBack || (() => (router.canGoBack() ? router.back() : router.replace('/login')));
  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <SafeAreaView edges={['top']} style={styles.hero}>
          {hideBack ? null : (
            <Pressable onPress={back} style={[styles.back, { top: insets.top + space.sm }]} hitSlop={8} accessibilityLabel="Back">
              <ArrowLeft size={20} color={colors.maroon} />
            </Pressable>
          )}
          <View style={styles.tile}>
            <Image source={require('../../assets/images/logo.png')} style={styles.logo} />
          </View>
          <T style={styles.brand}>MY DESTINATION</T>
          <T style={styles.partner}>WEDDING VENDOR</T>
        </SafeAreaView>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {children}
        </SafeAreaView>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.maroon },
  hero: { alignItems: 'center', paddingBottom: space.xl },
  back: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  // The logo's dark palm trees need a light tile on the maroon.
  tile: { width: 104, height: 104, borderRadius: 32, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center', marginTop: space.lg, marginBottom: space.sm },
  logo: { width: 96, height: 96 },
  brand: { fontFamily: 'Inter_900Black', fontSize: 20, color: colors.white, letterSpacing: 1, marginTop: 2 },
  partner: { fontSize: 10, fontWeight: '800', color: 'rgba(255,255,255,0.85)', letterSpacing: 4, marginTop: 2 },
  sheet: {
    flexGrow: 1,
    backgroundColor: '#FFFAFB',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.xl,
  },
});

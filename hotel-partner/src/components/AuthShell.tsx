import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { ArrowLeft } from 'lucide-react-native';
import { T } from './ui';
import { colors, space } from '@/theme';

/**
 * Branded frame for sign-in / sign-up / OTP: the logo on the brand yellow
 * (same as the welcome screen), with the form on a rounded white sheet.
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
          <Image source={require('../../assets/images/logo.png')} style={styles.logo} />
          <T style={styles.brand}>MY DESTINATION</T>
          <T style={styles.partner}>HOTEL PARTNER</T>
        </SafeAreaView>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          {children}
        </SafeAreaView>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brandYellow },
  hero: { alignItems: 'center', paddingBottom: space.xl },
  back: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  logo: { width: 112, height: 112, marginTop: space.lg },
  brand: { fontFamily: 'Inter_900Black', fontSize: 20, color: colors.maroon, letterSpacing: 1, marginTop: 2 },
  partner: { fontSize: 10, fontWeight: '800', color: colors.maroon, letterSpacing: 4, marginTop: 2 },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.xl,
  },
});

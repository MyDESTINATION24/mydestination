import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { T } from './ui';
import { colors, radius, space } from '@/theme';

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <LinearGradient colors={[colors.primaryDark, colors.primary, '#2E8A68']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View style={styles.hero}>
              <View style={styles.logoWrap}>
                <Image source={require('../../assets/images/logo.png')} style={{ width: 78, height: 78 }} contentFit="contain" />
              </View>
              <T v="h1" color={colors.white} center>
                My Destination
              </T>
              <T v="small" color="#CFE9DD" center>
                Hotels · Cabs · Weddings · Tours
              </T>
            </View>
            <View style={styles.sheet}>
              <T v="h2">{title}</T>
              <T v="small" style={{ marginTop: 4, marginBottom: space.xl }}>
                {subtitle}
              </T>
              {children}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 48, paddingBottom: 32, gap: 6 },
  logoWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl + 6,
    borderTopRightRadius: radius.xl + 6,
    padding: space.xl,
    paddingTop: space.xxl,
  },
});

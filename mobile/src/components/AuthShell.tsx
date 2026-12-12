import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin } from 'lucide-react-native';
import { T } from './ui';
import { colors, radius, shadow, space } from '@/theme';

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = width >= 880;

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.layout, wide && styles.layoutWide]}>
            {wide ? (
              <View style={styles.destination}>
                <Image source={require('../../assets/images/kedarnath.webp')} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient colors={['transparent', 'rgba(37,12,25,0.88)']} locations={[0.48, 1]} style={StyleSheet.absoluteFill} />
                <View style={styles.destinationLabel}>
                  <MapPin size={19} color={colors.white} />
                  <T v="h3" color={colors.white}>Kedarnath, Uttarakhand</T>
                </View>
              </View>
            ) : null}
            <View style={[styles.authentication, wide && styles.authenticationWide]}>
              <View style={[styles.hero, !wide && styles.mobileHero]}>
                {!wide ? (
                  <LinearGradient
                    colors={[colors.primaryDark, colors.primary, '#A64150']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                ) : null}
                <View style={[styles.brandPlate, !wide && styles.mobileBrandPlate]}>
                  <Image
                    source={require('../../assets/images/brand-lockup.png')}
                    style={styles.logo}
                    contentFit="contain"
                    accessible
                    accessibilityLabel="MY DESTINATION"
                  />
                </View>
              </View>
              <View style={styles.sheet}>
                <T v="h1">{title}</T>
                <T style={styles.subtitle}>{subtitle}</T>
                {children}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.xl },
  layout: { width: '100%', maxWidth: 460 },
  layoutWide: { flexDirection: 'row', flexGrow: 1, maxWidth: 1180, maxHeight: 850, gap: 40, padding: space.lg },
  authentication: { alignItems: 'center', gap: space.md },
  authenticationWide: { flex: 1, justifyContent: 'center', paddingHorizontal: space.lg },
  destination: { flex: 1.2, minHeight: 510, overflow: 'hidden', borderRadius: 32, backgroundColor: colors.primaryDark, justifyContent: 'flex-end' },
  destinationLabel: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.xxl },
  hero: { width: '100%', alignItems: 'center', justifyContent: 'center', padding: space.md },
  mobileHero: { minHeight: 156, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.primary },
  brandPlate: { width: '100%', maxWidth: 255, alignItems: 'center' },
  mobileBrandPlate: { maxWidth: 214, backgroundColor: colors.bg, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  logo: { width: '100%', aspectRatio: 925 / 532 },
  sheet: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: space.xl,
    ...shadow,
  },
  subtitle: { color: colors.textMuted, marginTop: space.xs, marginBottom: space.xl },
});

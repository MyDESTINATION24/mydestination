import React from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, ShieldCheck, TrendingUp, Wallet } from 'lucide-react-native';
import { Button, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { saveReg } from '@/lib/regSession';

/** Website DriverWelcome: hero, partner benefits, start / sign in. */
const BENEFITS = [
  { Icon: Wallet, title: 'Weekly Payouts', sub: 'Receive your earnings directly every week.' },
  { Icon: Clock, title: 'Set Your Schedule', sub: 'Drive whenever you want.' },
  { Icon: ShieldCheck, title: 'Premium Support', sub: 'Dedicated 24/7 help for our partners.' },
  { Icon: TrendingUp, title: 'Growth Incentives', sub: 'Earn bonuses for trips and ratings.' },
];

export default function Welcome() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <SafeAreaView edges={['top']} style={{ alignItems: 'center' }}>
            <Image source={require('../../assets/images/logo.png')} style={styles.logo} />
            <T style={styles.brand}>MY DESTINATION</T>
            <T style={styles.partner}>DRIVER PARTNER</T>
          </SafeAreaView>
        </View>
        <View style={{ padding: space.xl, gap: space.md }}>
          <T v="h1">Drive. Earn. Grow.</T>
          <T v="small">Join thousands of drivers earning on their own schedule with My Destination.</T>
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            {BENEFITS.map(({ Icon, title, sub }) => (
              <View key={title} style={styles.benefit}>
                <View style={styles.benefitIcon}>
                  <Icon size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T bold>{title}</T>
                  <T v="small">{sub}</T>
                </View>
              </View>
            ))}
          </View>
          <Button
            title="Get Started"
            style={{ marginTop: space.md }}
            onPress={() => {
              saveReg({ loginMode: false }, true);
              router.push({ pathname: '/login', params: { mode: 'register' } });
            }}
          />
          <Button
            title="I already have an account"
            variant="outline"
            onPress={() => {
              saveReg({ loginMode: true }, true);
              router.push({ pathname: '/login', params: { mode: 'login' } });
            }}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.brandYellow,
    paddingBottom: space.xl,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
  },
  logo: { width: 200, height: 200, marginTop: space.md },
  brand: { fontFamily: 'Inter_900Black', fontSize: 22, color: colors.maroon, letterSpacing: 1 },
  partner: { fontSize: 11, fontWeight: '800', color: colors.maroon, letterSpacing: 4, marginTop: 2 },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  benefitIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

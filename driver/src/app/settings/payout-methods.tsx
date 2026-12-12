import React from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { Button, Card, Header, Screen, T } from '@/components/ui';
import { colors, space } from '@/theme';

/**
 * Website PayoutMethods is a mock-up (sample accounts, no API). Payouts go through
 * wallet withdrawal requests that the admin settles, so this explains that.
 */
export default function PayoutMethods() {
  return (
    <View style={{ flex: 1 }}>
      <Header title="Payout methods" />
      <Screen contentStyle={{ padding: space.xl, gap: space.md }}>
        <Card style={{ alignItems: 'center', gap: space.sm }}>
          <ShieldCheck size={36} color={colors.success} />
          <T v="h3" center>
            Secure payouts
          </T>
          <T v="small" center>
            Request a withdrawal from your wallet. The admin team reviews it and transfers the money to your registered bank account. Settlements run daily.
          </T>
        </Card>
        <Button title="Open wallet" onPress={() => router.push('/settings/wallet')} />
        <Button title="Update bank details via support" variant="outline" onPress={() => Linking.openURL('https://wa.me/918006787878')} />
      </Screen>
    </View>
  );
}

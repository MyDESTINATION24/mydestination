import React from 'react';
import { Pressable, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, Gift, Share2 } from 'lucide-react-native';
import { Button, Card, Header, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, radius, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { SITE_URL } from '@/lib/config';

/** Website driver Referral: your code + share link (mydestination.in/r/CODE). */
export default function Referral() {
  const { driver } = useAuth();
  const toast = useToast();
  const code = String(driver?.referralCode || '').toUpperCase();
  const link = code ? `${SITE_URL}/r/${encodeURIComponent(code)}` : '';
  const message = `Join My Destination as a driver partner and start earning! Use my referral code ${code} when you sign up: ${link}`;

  return (
    <View style={{ flex: 1 }}>
      <Header title="Refer & Earn" />
      <Screen contentStyle={{ padding: space.xl, gap: space.lg }}>
        <View style={{ backgroundColor: colors.brandYellow, borderRadius: radius.xl, padding: space.xl, alignItems: 'center', gap: space.sm }}>
          <Gift size={44} color={colors.maroon} />
          <T v="h2" center color={colors.maroon}>
            Invite drivers, earn rewards
          </T>
          <T v="small" center color={colors.maroon}>
            Share your code. When a friend joins and completes trips, you both get rewarded.
          </T>
        </View>
        <Card style={{ alignItems: 'center', gap: space.sm }}>
          <T v="tiny" bold>
            YOUR REFERRAL CODE
          </T>
          <Pressable
            onPress={async () => {
              if (!code) return;
              await Clipboard.setStringAsync(code);
              toast('Code copied');
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, borderRadius: radius.md, paddingHorizontal: space.xl, paddingVertical: space.md }}
          >
            <T style={{ fontSize: 26, fontFamily: 'Inter_900Black', letterSpacing: 3 }}>{code || '—'}</T>
            <Copy size={18} color={colors.textMuted} />
          </Pressable>
        </Card>
        <Button title="Share invite" disabled={!code} icon={<Share2 size={18} color={colors.white} />} onPress={() => Share.share({ message })} />
      </Screen>
    </View>
  );
}

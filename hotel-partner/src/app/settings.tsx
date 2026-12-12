import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, ChevronRight, FileText, Landmark, LogOut, Shield, Trash2, User } from 'lucide-react-native';
import { Card, Header, ListItem, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Website PartnerSettings, limited to settings that do something: account links, logout, delete account. */
export default function Settings() {
  const { signOut } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const deleteAccount = () =>
    Alert.alert(
      'Delete partner account?',
      'Your partner account and listings are removed from My Destination. Upcoming bookings must be settled first. This cannot be undone from the app.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await req.delete('/partners/profile');
              await signOut();
              router.replace('/login');
            } catch (e) {
              toast(errorMessage(e, 'Could not delete account'), 'error');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  const link = (title: string, Icon: any, to: string) => (
    <ListItem key={to} title={title} left={<Icon size={18} color={colors.primary} />} right={<ChevronRight size={18} color={colors.textFaint} />} onPress={() => router.push(to as any)} />
  );

  return (
    <>
      <Header title="Settings" subtitle="Preferences" />
      <Screen>
        <Card padded={false}>
          {[link('Profile', User, '/(tabs)/profile'), link('Saved bank details', Landmark, '/bank-details'), link('Notifications', Bell, '/notifications')].map((el, i) => (
            <View key={i} style={i > 0 ? styles.border : undefined}>{el}</View>
          ))}
        </Card>
        <Card padded={false} style={{ marginTop: space.md }}>
          {[link('Terms & Conditions', FileText, '/page/terms'), link('Privacy Policy', Shield, '/page/privacy')].map((el, i) => (
            <View key={i} style={i > 0 ? styles.border : undefined}>{el}</View>
          ))}
        </Card>
        <Card padded={false} style={{ marginTop: space.md }}>
          <ListItem title="Log out" left={<LogOut size={18} color={colors.primary} />} onPress={() => signOut().then(() => router.replace('/login'))} />
          <View style={styles.border}>
            <ListItem title={busy ? 'Deleting…' : 'Delete account'} subtitle="Permanently close your partner account" danger left={<Trash2 size={18} color={colors.danger} />} onPress={busy ? undefined : deleteAccount} />
          </View>
        </Card>
        <T v="tiny" center style={{ marginTop: space.xl }}>Push notification preferences can be changed in your phone's settings.</T>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

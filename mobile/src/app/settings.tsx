import React, { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { router } from 'expo-router';
import { BellRing, ChevronRight, FileText, LogOut, MapPin, Shield, Star, Trash2, UserPen } from 'lucide-react-native';
import { Card, Header, ListItem, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PLAY_STORE_URL, userApi } from '@/lib/userApi';
import { colors, space } from '@/theme';

const chevron = <ChevronRight size={18} color={colors.textFaint} />;

export default function Settings() {
  const { signOut } = useAuth();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, bookings history and wallet. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await userApi.deleteAccount();
              await signOut();
              toast('Account deleted', 'success');
              router.replace('/login');
            } catch (e) {
              toast(errorMessage(e, 'Failed to delete account'), 'error');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Settings" />
      <Screen>
        <Card padded={false}>
          <ListItem title="Edit profile" left={<UserPen size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/profile/edit')} />
          <ListItem title="Saved addresses" left={<MapPin size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/addresses')} />
          <ListItem title="Notification permissions" subtitle="Manage in your phone settings" left={<BellRing size={18} color={colors.primary} />} right={chevron} onPress={() => Linking.openSettings()} />
        </Card>
        <Card padded={false} style={{ marginTop: space.lg }}>
          <ListItem title="Rate us on Play Store" left={<Star size={18} color={colors.primary} />} right={chevron} onPress={() => Linking.openURL(PLAY_STORE_URL)} />
          <ListItem title="Privacy policy" left={<Shield size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/privacy')} />
          <ListItem title="Terms & conditions" left={<FileText size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/terms')} />
          <ListItem title="Cancellation policy" left={<FileText size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/cancellation')} />
        </Card>
        <Card padded={false} style={{ marginTop: space.lg }}>
          <ListItem
            title="Log out"
            left={<LogOut size={18} color={colors.danger} />}
            danger
            onPress={async () => {
              await signOut();
              router.replace('/login');
            }}
          />
          <ListItem title={deleting ? 'Deleting…' : 'Delete account'} subtitle="Permanently remove your account and data" left={<Trash2 size={18} color={colors.danger} />} danger onPress={deleting ? undefined : deleteAccount} />
        </Card>
        <T v="tiny" center style={{ marginTop: space.xl }}>
          MY DESTINATION · version 2.0.0
        </T>
      </Screen>
    </View>
  );
}

import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bell, HelpCircle, LogOut, Trash2, User } from 'lucide-react-native';
import { Card, InfoRow, ListItem, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { useAuth } from '@/lib/auth';

/** Website ServiceCenterDashboard "profile": account and assigned center. */
export default function ServiceCenterProfile() {
  const { driver: p, role, signOut } = useAuth();
  const staff = role === 'service_center_staff';
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 110 }}>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: 4 }}>
          <T v="tiny" bold color={colors.accent}>
            {staff ? 'STAFF ACCOUNT' : 'SERVICE CENTER'}
          </T>
          <T v="h1" color={colors.white}>
            {p?.name || '-'}
          </T>
          <T v="small" color="#94A3B8">
            {p?.phone || p?.ownerPhone || '-'}
          </T>
        </View>
        <Card>
          <InfoRow label="Assigned center" value={p?.vehicleMake || p?.ownerName || '-'} />
          <InfoRow label="Service location" value={p?.serviceLocation?.name || 'No service location'} />
          <InfoRow label="Zone" value={p?.zone?.name || '-'} />
          <InfoRow label="Address" value={p?.address || '-'} />
          <InfoRow label="Work access" value={staff ? 'Staff' : 'Center admin'} />
        </Card>
        <Card padded={false}>
          <ListItem title="Personal information" left={<User size={18} color={colors.textMuted} />} onPress={() => router.push('/settings/edit-profile')} />
          <ListItem title="Notifications" left={<Bell size={18} color={colors.textMuted} />} onPress={() => router.push('/settings/notifications')} />
          <ListItem title="Help & support" left={<HelpCircle size={18} color={colors.textMuted} />} onPress={() => router.push('/settings/support')} />
          {!staff ? <ListItem title="Delete account" danger left={<Trash2 size={18} color={colors.danger} />} onPress={() => router.push('/settings/delete-account')} /> : null}
          <ListItem
            title="Log out"
            danger
            left={<LogOut size={18} color={colors.danger} />}
            onPress={async () => {
              await signOut();
              router.replace('/welcome');
            }}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

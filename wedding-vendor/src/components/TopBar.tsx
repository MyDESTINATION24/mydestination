import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Clock, Search, User } from 'lucide-react-native';
import { Img, Row, T } from './ui';
import { colors, space } from '@/theme';
import { isApproved, useAuth } from '@/lib/auth';
import { fetchNotifications } from '@/lib/notifications';

/** Website VendorNavbar: title, "Vendor Workspace", notifications, lead search, profile. */
export default function TopBar({ title }: { title: string }) {
  const { vendor } = useAuth();
  const [unread, setUnread] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      fetchNotifications()
        .then((list) => live && setUnread(list.some((n) => !n.isRead)))
        .catch(() => {});
      return () => {
        live = false;
      };
    }, []),
  );

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: isApproved(vendor) ? colors.bg : '#D97706' }}>
      {isApproved(vendor) ? null : (
        <Row gap={6} style={styles.banner}>
          <Clock size={13} color={colors.white} />
          <T style={styles.bannerText}>Account pending approval. Your profile is not live to users yet.</T>
        </Row>
      )}
      <View style={styles.bar}>
        <View style={{ flex: 1 }}>
          <T style={styles.title} lines={1}>{title}</T>
          <Row gap={6}>
            <View style={styles.dot} />
            <T v="label" style={{ fontSize: 9, letterSpacing: 2 }}>Vendor Workspace</T>
          </Row>
        </View>
        <Pressable style={styles.icon} onPress={() => router.push('/notifications')} accessibilityRole="button" accessibilityLabel={unread ? 'Notifications, unread' : 'Notifications'}>
          <Bell size={19} color={colors.primary} />
          {unread ? <View style={styles.unread} /> : null}
        </Pressable>
        <Pressable style={styles.icon} onPress={() => router.push('/search')} accessibilityRole="button" accessibilityLabel="Search leads">
          <Search size={19} color={colors.primary} />
        </Pressable>
        <Pressable style={styles.avatar} onPress={() => router.navigate('/(tabs)/profile')} accessibilityRole="button" accessibilityLabel="My profile">
          {vendor?.profileImage ? <Img uri={vendor.profileImage} style={{ width: 36, height: 36 }} /> : <User size={20} color={colors.primary} />}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  banner: { justifyContent: 'center', paddingVertical: 7, paddingHorizontal: space.md },
  bannerText: { color: colors.white, fontSize: 11.5, fontWeight: '700', flexShrink: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg, paddingVertical: 10, backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: '#DED0C5' },
  title: { fontSize: 17, fontFamily: 'Inter_900Black', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.text },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(176,106,108,0.1)', alignItems: 'center', justifyContent: 'center' },
  unread: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.bg },
  avatar: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: colors.white, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});

import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  ChevronRight,
  Copy,
  FileText,
  Gift,
  Heart,
  HelpCircle,
  Info,
  LogOut,
  MapPin,
  MessageCircle,
  Pencil,
  Settings,
  Shield,
  Tag,
  Ticket,
  Wallet,
} from 'lucide-react-native';
import { Card, Img, ListItem, Row, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { useAuth } from '@/lib/auth';
import ApplyReferralModal from '@/components/ApplyReferralModal';
import { hotelApi } from '@/lib/hotelApi';
import { playStoreLink, userApi } from '@/lib/userApi';
import { walletApi } from '@/lib/walletApi';
import { colors, radius, rupees, space } from '@/theme';

const chevron = <ChevronRight size={18} color={colors.textFaint} />;

export default function Profile() {
  const { user, signOut, refreshUser } = useAuth();
  const toast = useToast();
  const [balance, setBalance] = useState(0);
  const [code, setCode] = useState('');
  const [bookingCount, setBookingCount] = useState(0);
  const [applyOpen, setApplyOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshUser();
      walletApi.balance('user').then(setBalance).catch(() => {});
      userApi.referralStats().then((d) => setCode(d?.code || '')).catch(() => {});
      // Cancelled / rejected stays don't count as booked.
      hotelApi
        .myBookings()
        .then((b) => setBookingCount(b.filter((x: any) => !['cancelled', 'rejected', 'no_show'].includes(String(x.bookingStatus || x.status || '').toLowerCase())).length))
        .catch(() => {});
    }, [refreshUser]),
  );

  const myCode = code || user?.referralCode || '';

  const share = async () => {
    if (!myCode) return toast('Your referral code is not ready yet', 'error');
    await Share.share({ message: `Hey! Use my referral code ${myCode} to get rewards on MY DESTINATION. Install now: ${playStoreLink(myCode)}` });
  };

  const logout = () =>
    Alert.alert('Log out?', 'You will need your phone number to log in again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          toast('Logged out successfully', 'success');
          router.replace('/login');
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }}>
        <T v="h1">Profile</T>
        <T v="small" style={{ marginBottom: space.lg }}>
          Manage your travel, bookings & account
        </T>

        <Card onPress={() => router.push('/profile/edit')}>
          <Row gap={14}>
            <Img uri={user?.profileImage || user?.avatar} style={styles.avatar} />
            <View style={{ flex: 1 }}>
              <T v="h3" lines={1}>
                {user?.name || 'Traveller'}
              </T>
              <T v="small">{user?.phone ? `+91 ${user.phone}` : ''}</T>
              {user?.email ? <T v="small" lines={1}>{user.email}</T> : null}
            </View>
            <View style={styles.edit}>
              <Pencil size={16} color={colors.primary} />
            </View>
          </Row>
        </Card>

        <Row style={{ marginTop: space.md }}>
          <Card style={styles.stat} onPress={() => router.push('/(tabs)/wallet')}>
            <Wallet size={18} color={colors.primary} />
            <T v="h3">{rupees(balance)}</T>
            <T v="tiny">Wallet</T>
          </Card>
          <Card style={styles.stat} onPress={() => router.push('/(tabs)/bookings')}>
            <CalendarCheck size={18} color={colors.primary} />
            <T v="h3">{bookingCount}</T>
            <T v="tiny">Stays booked</T>
          </Card>
        </Row>

        {/* Referral */}
        <Card style={[styles.refer]} onPress={() => router.push('/refer')}>
          <Row gap={12}>
            <Gift size={26} color={colors.white} />
            <View style={{ flex: 1 }}>
              <T bold color={colors.white}>
                Refer & earn
              </T>
              <T v="tiny" color="#D7EFE4">
                Invite friends and earn wallet rewards
              </T>
            </View>
          </Row>
          {myCode ? (
            <Row style={{ marginTop: space.md }}>
              <Pressable
                style={styles.code}
                onPress={async () => {
                  await Clipboard.setStringAsync(myCode);
                  toast('Referral code copied!', 'success');
                }}
              >
                <T bold color={colors.primaryDark} style={{ letterSpacing: 2 }}>
                  {myCode}
                </T>
                <Copy size={15} color={colors.primaryDark} />
              </Pressable>
              <Pressable style={styles.shareBtn} onPress={share}>
                <MessageCircle size={16} color={colors.white} />
                <T v="small" bold color={colors.white}>
                  Share
                </T>
              </Pressable>
            </Row>
          ) : null}
        </Card>

        <T v="small" bold style={styles.group}>
          MY ACCOUNT
        </T>
        <Card padded={false}>
          <ListItem title="My bookings" left={<CalendarCheck size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/(tabs)/bookings')} />
          <ListItem title="Saved stays" left={<Heart size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/saved')} />
          <ListItem title="Saved addresses" left={<MapPin size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/addresses')} />
          <ListItem title="Notifications" left={<Bell size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/notifications')} />
          <ListItem title="Offers & coupons" left={<Tag size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/offers')} />
          <ListItem title="Refer & Earn" left={<Gift size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/refer')} />
          <ListItem title="Enter referral code" subtitle="Got a code from a friend?" left={<Ticket size={18} color={colors.primary} />} right={chevron} onPress={() => setApplyOpen(true)} />
        </Card>

        <T v="small" bold style={styles.group}>
          HELP & INFO
        </T>
        <Card padded={false}>
          <ListItem title="Help & support" left={<HelpCircle size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/support')} />
          <ListItem title="Contact us" left={<MessageCircle size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/contact')} />
          <ListItem title="Travel blogs" left={<BookOpen size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/blogs')} />
          <ListItem title="About us" left={<Info size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/about')} />
          <ListItem title="Privacy policy" left={<Shield size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/privacy')} />
          <ListItem title="Terms & conditions" left={<FileText size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/legal/terms')} />
        </Card>

        <Card padded={false} style={{ marginTop: space.lg }}>
          <ListItem title="Settings" left={<Settings size={18} color={colors.primary} />} right={chevron} onPress={() => router.push('/settings')} />
          <ListItem title="Log out" danger left={<LogOut size={18} color={colors.danger} />} onPress={logout} />
        </Card>
        <T v="tiny" center style={{ marginTop: space.xl }}>
          MY DESTINATION · version 2.0.0
        </T>
      </ScrollView>
      <ApplyReferralModal visible={applyOpen} onClose={() => setApplyOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 60, height: 60, borderRadius: 30 },
  edit: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, gap: 4 },
  refer: { marginTop: space.md, backgroundColor: colors.primary },
  code: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, borderStyle: 'dashed', borderWidth: 1.5, borderColor: colors.coral },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.md },
  group: { marginTop: space.xl, marginBottom: space.sm, letterSpacing: 1, color: colors.textMuted },
});

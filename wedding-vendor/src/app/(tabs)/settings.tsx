import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Bell, ChevronRight, Eye, EyeOff, FileText, LogOut, MessageCircle, Shield, Trash2, UserCircle } from 'lucide-react-native';
import { Button, Card, Field, Img, ListItem, Row, Screen, T } from '@/components/ui';
import TopBar from '@/components/TopBar';
import { useToast } from '@/components/toast';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SITE_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '@/lib/config';

const More = <ChevronRight size={18} color={colors.textFaint} />;

/** Website VendorSettings, limited to what the API really saves: password, account and links. */
export default function Settings() {
  const { vendor, signOut } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const leave = () => signOut().then(() => router.replace('/login'));
  const logout = () =>
    Alert.alert('Sign out?', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: leave },
    ]);

  const changePassword = async () => {
    setBusy(true);
    try {
      await req.patch('/wedding/vendor/password', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      toast('Password updated successfully!', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to update password'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // DELETE /users/profile only flags the user: wedding listings stay public and OTP login
  // still works, so deletion goes through support until the server handles vendors.
  const deleteAccount = () =>
    Alert.alert('Delete vendor account?', 'Our team closes the account and removes your listings. This opens an email to support with your request.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        style: 'destructive',
        onPress: () =>
          Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Delete my wedding vendor account')}&body=${encodeURIComponent(`Please delete my wedding vendor account and listings.\n\nName: ${vendor?.name || ''}\nPhone: ${vendor?.phone || ''}`)}`).catch(() =>
            toast(`Please email ${SUPPORT_EMAIL}`, 'error'),
          ),
      },
    ]);

  const eye = (
    <Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'}>
      {show ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Settings" />
      <Screen edges={[]}>
        <Card>
          <Row gap={space.lg}>
            <Img uri={vendor?.profileImage} style={styles.avatar} />
            <View style={{ flex: 1 }}>
              <T v="h3">{vendor?.name || 'Vendor'}</T>
              <T v="small" lines={1}>{vendor?.email}</T>
              <T v="small">{vendor?.phone ? `+91 ${vendor.phone}` : ''}</T>
            </View>
          </Row>
        </Card>

        <Card padded={false} style={styles.gap}>
          <ListItem title="Edit profile" left={<UserCircle size={18} color={colors.primary} />} right={More} onPress={() => router.navigate('/(tabs)/profile')} />
          <View style={styles.border}><ListItem title="Notifications" subtitle="New leads and account updates" left={<Bell size={18} color={colors.primary} />} right={More} onPress={() => router.push('/notifications')} /></View>
        </Card>

        <Card style={styles.gap}>
          <T v="h3">Change Password</T>
          <T v="small" style={{ marginTop: 4, marginBottom: space.md }}>Only needed if you have set a password before. You can always log in with an OTP.</T>
          <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry={!show} autoCapitalize="none" placeholder="Enter current password" right={eye} />
          <Field label="New password" value={next} onChangeText={setNext} secureTextEntry={!show} autoCapitalize="none" placeholder="At least 6 characters" error={next && next.length < 6 ? 'New password must be at least 6 characters' : ''} />
          <Button title="Update Password" onPress={changePassword} loading={busy} disabled={!current || next.length < 6} />
        </Card>

        <Card padded={false} style={styles.gap}>
          <ListItem title="Help & support" subtitle="Chat with us on WhatsApp" left={<MessageCircle size={18} color={colors.primary} />} right={More} onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}`)} />
          <View style={styles.border}><ListItem title="Terms & Conditions" left={<FileText size={18} color={colors.primary} />} right={More} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/terms`)} /></View>
          <View style={styles.border}><ListItem title="Privacy Policy" left={<Shield size={18} color={colors.primary} />} right={More} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`)} /></View>
        </Card>

        <Card padded={false} style={styles.gap}>
          <ListItem title="Sign out" left={<LogOut size={18} color={colors.primary} />} onPress={logout} />
          <View style={styles.border}><ListItem title="Delete account" subtitle="Ask us to close your vendor account" danger left={<Trash2 size={18} color={colors.danger} />} onPress={deleteAccount} /></View>
        </Card>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: space.md },
  avatar: { width: 64, height: 64, borderRadius: 20 },
  border: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
});

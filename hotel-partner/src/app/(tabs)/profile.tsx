import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  Bell, Camera, ChevronRight, FileText, Headphones, History, Info as InfoIcon, Landmark, LogOut, Phone, Settings, Shield, ShieldCheck, Star, Wallet,
} from 'lucide-react-native';
import { Badge, Button, Card, Field, Header, Img, ListItem, Row, Screen, statusTone, T } from '@/components/ui';
import { useUploader } from '@/components/ImageSlot';
import OtpSheet from '@/components/OtpSheet';
import { useToast } from '@/components/toast';
import { colors, shortDate, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/** Website PartnerProfile + PartnerSidebar menu: photo, details (phone change needs an OTP), links, logout. */
const addrString = (a: any) => (a && typeof a === 'object' ? [a.street, a.city, a.state].filter(Boolean).join(', ') : String(a || ''));
const parseAddress = (s: string) => {
  const parts = s.split(',').map((x) => x.trim()).filter(Boolean);
  return { street: parts[0] || '', city: parts[1] || '', state: parts[2] || '', zipCode: '', country: 'India' };
};

export default function Profile() {
  const { partner, setPartner, signOut, refreshMe } = useAuth();
  const toast = useToast();
  const photo = useUploader('property');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '' });

  const startEdit = () => {
    setForm({ name: partner?.name || '', email: partner?.email || '', phone: partner?.phone || '', address: addrString(partner?.address) });
    setEditing(true);
  };

  const save = async (phoneOtp?: string) => {
    setSaving(true);
    try {
      const res = await req.put('/auth/update-profile', {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone,
        address: parseAddress(form.address),
        ...(phoneOtp ? { phoneOtp } : {}),
      });
      if (res?.user) setPartner(res.user);
      setOtpOpen(false);
      setEditing(false);
      toast('Profile updated', 'success');
    } catch (e: any) {
      if (e?.data?.requiresPhoneOtp && !phoneOtp) {
        await sendPhoneOtp();
      } else {
        toast(errorMessage(e, 'Could not update profile'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const sendPhoneOtp = async () => {
    try {
      await req.post('/auth/phone-change/send-otp', { phone: form.phone });
      setOtpOpen(true);
      toast(`OTP sent to ${form.phone}`, 'success');
    } catch (e) {
      toast(errorMessage(e, 'Could not send OTP'), 'error');
    }
  };

  const changePhoto = async () => {
    const f = await photo.run();
    if (!f) return;
    try {
      await req.put('/auth/update-profile', { profileImage: f.url, profileImagePublicId: f.publicId });
      setPartner({ profileImage: f.url, profileImagePublicId: f.publicId });
      toast('Photo updated', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Could not update photo'), 'error');
    }
  };

  const logout = () =>
    Alert.alert('Log out?', 'You can sign in again with your phone number.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => signOut().then(() => router.replace('/login')) },
    ]);

  const menu: { title: string; Icon: any; to: string }[][] = [
    [
      { title: 'Wallet', Icon: Wallet, to: '/wallet' },
      { title: 'Transactions', Icon: History, to: '/transactions' },
      { title: 'Bank Details', Icon: Landmark, to: '/bank-details' },
      { title: 'KYC Verification', Icon: ShieldCheck, to: '/kyc' },
    ],
    [
      { title: 'Reviews & Ratings', Icon: Star, to: '/reviews' },
      { title: 'Notifications', Icon: Bell, to: '/notifications' },
      { title: 'Settings', Icon: Settings, to: '/settings' },
    ],
    [
      { title: 'Help & Support', Icon: Headphones, to: '/support' },
      { title: 'Terms & Conditions', Icon: FileText, to: '/page/terms' },
      { title: 'Privacy Policy', Icon: Shield, to: '/page/privacy' },
      { title: 'About My Destination Partner', Icon: InfoIcon, to: '/page/about' },
      { title: 'Contact My Destination Team', Icon: Phone, to: '/contact' },
    ],
  ];

  return (
    <>
      <Header title="Profile" back={false} right={!editing ? <Button title="Edit" small variant="secondary" onPress={startEdit} /> : undefined} />
      <Screen
        refreshing={refreshing}
        onRefresh={async () => {
          setRefreshing(true);
          await refreshMe();
          setRefreshing(false);
        }}
      >
        <Card style={{ alignItems: 'center' }}>
          <Pressable onPress={changePhoto} disabled={photo.busy} accessibilityLabel="Change photo">
            <Img uri={partner?.profileImage} style={styles.avatar} />
            <View style={styles.cam}>{photo.busy ? <ActivityIndicator size="small" color={colors.white} /> : <Camera size={14} color={colors.white} />}</View>
          </Pressable>
          <T v="h2" style={{ marginTop: space.md }}>{partner?.name || 'Partner'}</T>
          <T v="small">+91 {partner?.phone}</T>
          <Row style={{ marginTop: space.sm }}>
            <Badge label={partner?.partnerApprovalStatus || 'pending'} tone={statusTone(partner?.partnerApprovalStatus)} />
            {partner?.partnerSince || partner?.createdAt ? <T v="tiny">Partner since {shortDate(partner?.partnerSince || partner?.createdAt)}</T> : null}
          </Row>
        </Card>

        {editing ? (
          <Card style={{ marginTop: space.md }}>
            <Field label="Full name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
            <Field label="Email" value={form.email} onChangeText={(email) => setForm({ ...form, email })} keyboardType="email-address" autoCapitalize="none" />
            <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" left={<T bold>+91</T>} />
            <Field label="Address" value={form.address} onChangeText={(address) => setForm({ ...form, address })} placeholder="Street, City, State" />
            <Row>
              <Button title="Cancel" variant="secondary" onPress={() => setEditing(false)} style={{ flex: 1 }} />
              <Button title="Save" onPress={() => save()} loading={saving} style={{ flex: 1 }} />
            </Row>
          </Card>
        ) : (
          <Card style={{ marginTop: space.md }}>
            <Info label="Email" value={partner?.email} />
            <Info label="Address" value={addrString(partner?.address)} />
            <Info label="Aadhaar" value={partner?.aadhaarNumber ? `XXXX XXXX ${String(partner.aadhaarNumber).slice(-4)}` : ''} />
            <Info label="PAN" value={partner?.panNumber} />
          </Card>
        )}

        {menu.map((group, gi) => (
          <Card key={gi} padded={false} style={{ marginTop: space.md }}>
            {group.map((m, i) => (
              <View key={m.to} style={i > 0 ? styles.border : undefined}>
                <ListItem title={m.title} left={<m.Icon size={18} color={colors.primary} />} right={<ChevronRight size={18} color={colors.textFaint} />} onPress={() => router.push(m.to as any)} />
              </View>
            ))}
          </Card>
        ))}

        <Card padded={false} style={{ marginTop: space.md }}>
          <ListItem title="Log out" danger left={<LogOut size={18} color={colors.danger} />} onPress={logout} />
        </Card>
        <T v="tiny" center style={{ marginTop: space.lg }}>My Destination Hotel Partner · v1.0.0</T>
      </Screen>
      <OtpSheet open={otpOpen} phone={form.phone} title="Verify your new number" loading={saving} onSubmit={(otp) => save(otp)} onResend={sendPhoneOtp} onClose={() => setOtpOpen(false)} />
    </>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <View style={{ paddingVertical: 6 }}>
      <T v="tiny" bold>{label.toUpperCase()}</T>
      <T>{value || '—'}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 92, height: 92, borderRadius: 46 },
  cam: { position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.white },
  border: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});

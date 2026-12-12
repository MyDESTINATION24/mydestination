import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Camera, LocateFixed, Mail, Phone, User as UserIcon, X } from 'lucide-react-native';
import OtpInput from '@/components/OtpInput';
import { Button, Field, Header, Img, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { userApi } from '@/lib/userApi';
import { colors, space } from '@/theme';

type Address = { street: string; city: string; state: string; zipCode: string; country: string; coordinates?: { lat: number | null; lng: number | null } };

export default function EditProfile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', phone: '', email: '', profileImage: '', profileImagePublicId: '' });
  const [address, setAddress] = useState<Address>({ street: '', city: '', state: '', zipCode: '', country: 'India', coordinates: { lat: null, lng: null } });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      phone: user.phone || '',
      email: user.email || '',
      profileImage: user.profileImage || '',
      profileImagePublicId: user.profileImagePublicId || '',
    });
    setAddress({
      street: user.address?.street || '',
      city: user.address?.city || '',
      state: user.address?.state || '',
      zipCode: user.address?.zipCode || '',
      country: user.address?.country || 'India',
      coordinates: user.address?.coordinates || { lat: null, lng: null },
    });
  }, [user]);

  if (!user) return <Loading />;

  const pickPhoto = async (fromCamera: boolean) => {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast(fromCamera ? 'Allow camera access to take a photo' : 'Allow photo access to choose a picture', 'error');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    const result = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (result.canceled || !result.assets?.[0]) return;
    setUploading(true);
    try {
      const { url, publicId } = await userApi.uploadImage(result.assets[0]);
      setForm((f) => ({ ...f, profileImage: url, profileImagePublicId: publicId }));
      toast('Photo uploaded', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to upload image'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return toast('Allow location access to fill your address', 'error');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [place] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      setAddress({
        street: [place?.name, place?.street, place?.district].filter(Boolean).join(', '),
        city: place?.city || place?.subregion || '',
        state: place?.region || '',
        zipCode: place?.postalCode || '',
        country: place?.country || 'India',
        coordinates: { lat: pos.coords.latitude, lng: pos.coords.longitude },
      });
      toast('Address filled from your location', 'success');
    } catch {
      toast('Failed to get address details', 'error');
    } finally {
      setLocating(false);
    }
  };

  const save = async (phoneOtp?: string) => {
    if (!form.name || form.name.trim().length < 3) return toast('Please enter your full name', 'error');
    if (form.phone && form.phone.length !== 10) return toast('Please enter a valid 10-digit phone number', 'error');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Please enter a valid email', 'error');
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim(), email: form.email.trim(), address, ...(phoneOtp ? { phoneOtp } : {}) };
      const res = await userApi.updateProfile(payload);
      if (res?.user) setUser(res.user);
      setOtpOpen(false);
      toast('Profile updated', 'success');
      router.back();
    } catch (e: any) {
      if (e?.data?.requiresPhoneOtp && !phoneOtp) {
        try {
          await userApi.sendPhoneChangeOtp(form.phone);
          setOtp('');
          setOtpOpen(true);
          toast(`OTP sent to ${form.phone}`);
        } catch (err) {
          toast(errorMessage(err, 'Could not send OTP'), 'error');
        }
      } else toast(errorMessage(e, 'Failed to update profile'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Edit profile" />
      <Screen footer={<Button title="Save changes" loading={saving} onPress={() => save()} />}>
        <View style={{ alignItems: 'center', marginBottom: space.xl }}>
          <View>
            <Img uri={form.profileImage} style={{ width: 110, height: 110, borderRadius: 55 }} />
            {uploading ? (
              <View style={{ position: 'absolute', inset: 0, borderRadius: 55, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}>
                <Loading full={false} />
              </View>
            ) : null}
          </View>
          <Row style={{ marginTop: space.md }}>
            <Button small variant="secondary" title="Camera" icon={<Camera size={14} color={colors.primary} />} onPress={() => pickPhoto(true)} />
            <Button small variant="secondary" title="Gallery" onPress={() => pickPhoto(false)} />
          </Row>
        </View>

        <Field label="Full name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} left={<UserIcon size={18} color={colors.textMuted} />} autoCapitalize="words" />
        <Field
          label="Mobile number"
          value={form.phone}
          onChangeText={(v) => setForm((f) => ({ ...f, phone: v.replace(/\D/g, '').slice(0, 10) }))}
          keyboardType="number-pad"
          left={<Phone size={18} color={colors.textMuted} />}
        />
        {form.phone !== (user.phone || '') ? (
          <T v="tiny" style={{ marginTop: -6, marginBottom: 12 }}>
            We'll send an OTP to the new number to confirm it.
          </T>
        ) : null}
        <Field label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" autoCapitalize="none" left={<Mail size={18} color={colors.textMuted} />} />

        <SectionTitle title="Address" action={locating ? 'Locating…' : 'Use my location'} onAction={useMyLocation} />
        <Field label="Street / area" value={address.street} onChangeText={(v) => setAddress((a) => ({ ...a, street: v }))} left={<LocateFixed size={18} color={colors.textMuted} />} />
        <Row>
          <Field style={{ flex: 1 }} label="City" value={address.city} onChangeText={(v) => setAddress((a) => ({ ...a, city: v }))} />
          <Field style={{ flex: 1 }} label="State" value={address.state} onChangeText={(v) => setAddress((a) => ({ ...a, state: v }))} />
        </Row>
        <Row>
          <Field style={{ flex: 1 }} label="PIN code" keyboardType="number-pad" value={address.zipCode} onChangeText={(v) => setAddress((a) => ({ ...a, zipCode: v.replace(/\D/g, '').slice(0, 6) }))} />
          <Field style={{ flex: 1 }} label="Country" value={address.country} onChangeText={(v) => setAddress((a) => ({ ...a, country: v }))} />
        </Row>
        <Button title="Delete my account" variant="ghost" onPress={() => router.push('/settings')} style={{ marginTop: space.lg }} />
      </Screen>

      <Modal visible={otpOpen} transparent animationType="slide" onRequestClose={() => setOtpOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl, gap: space.lg }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="h2">Verify new number</T>
              <Pressable onPress={() => setOtpOpen(false)} hitSlop={10}>
                <X size={22} color={colors.text} />
              </Pressable>
            </Row>
            <T v="small">Enter the 6-digit code sent to +91 {form.phone}</T>
            <OtpInput value={otp} onChange={setOtp} />
            <Button title="Verify & save" loading={saving} disabled={otp.length !== 6} onPress={() => save(otp)} />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

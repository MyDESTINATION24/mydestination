import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Camera, Mail, Phone, User } from 'lucide-react-native';
import { Button, Field, Header, Img, Screen, T } from '@/components/ui';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { pickImage } from '@/lib/pickImage';
import { uploadImage } from '@/lib/documents';

const NAME = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Website EditProfile: name, email, photo → PATCH /drivers/me. */
export default function EditProfile() {
  const { driver, refreshMe } = useAuth();
  const [name, setName] = useState(driver?.name || '');
  const [email, setEmail] = useState(driver?.email || '');
  const [photo, setPhoto] = useState(driver?.profileImage || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});

  const changePhoto = async (camera: boolean) => {
    try {
      const img = await pickImage(camera, { square: true, quality: 0.7 });
      if (!img) return;
      setUploading(true);
      setPhoto(await uploadImage(img.dataUrl, 'driver-profiles'));
    } catch (e) {
      Alert.alert('Photo', errorMessage(e, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const n = name.trim();
    const e = email.trim().toLowerCase();
    const next: typeof errors = {};
    if (!n) next.name = 'Name is required';
    else if (!NAME.test(n)) next.name = 'Use alphabets only';
    if (e && (!EMAIL.test(e) || e.includes('..'))) next.email = 'Please enter a valid email address, example aa@gmail.com';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await req.patch('/drivers/me', { name: n, email: e, phone: driver?.phone, profileImage: photo });
      await refreshMe();
      router.back();
    } catch (err) {
      Alert.alert('Could not save', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="Personal information" />
      <Screen contentStyle={{ padding: space.xl }} footer={<Button title="Save changes" loading={saving} disabled={uploading} onPress={save} />}>
        <View style={{ alignItems: 'center', marginBottom: space.xl }}>
          <Pressable
            onPress={() =>
              Alert.alert('Profile photo', '', [
                { text: 'Camera', onPress: () => changePhoto(true) },
                { text: 'Gallery', onPress: () => changePhoto(false) },
                { text: 'Cancel', style: 'cancel' },
              ])
            }
          >
            <Img uri={photo} style={{ width: 104, height: 104, borderRadius: 52 }} />
            <View style={{ position: 'absolute', right: 0, bottom: 0, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              {uploading ? <ActivityIndicator color={colors.white} size="small" /> : <Camera size={16} color={colors.accent} />}
            </View>
          </Pressable>
        </View>
        <Field label="Full name" value={name} onChangeText={setName} error={errors.name} left={<User size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
        <Field label="Phone number" value={`+91 ${driver?.phone || ''}`} editable={false} left={<Phone size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
        <T v="tiny" style={{ marginTop: -6, marginBottom: space.md }}>
          {"Your phone number is your login and can't be changed here."}
        </T>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={errors.email} left={<Mail size={18} color={colors.textMuted} style={{ marginRight: 8 }} />} />
      </Screen>
    </View>
  );
}

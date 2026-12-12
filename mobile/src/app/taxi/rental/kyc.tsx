import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { BadgeCheck, Camera, IdCard, ShieldCheck } from 'lucide-react-native';
import { Button, Card, Header, Img, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { getRental, setRental } from '@/lib/taxi/rentalStore';
import { colors, radius, space } from '@/theme';

type Doc = { imageUrl: string; fileName: string; uploadedAt: string };

export default function RentalKyc() {
  const toast = useToast();
  const flow = getRental();
  const existing = flow.rentalKyc?.documents || {};
  const [dl, setDl] = useState<Doc | null>(existing.drivingLicense || null);
  const [aadhaar, setAadhaar] = useState<Doc | null>(existing.aadhaarCard || null);
  const [busy, setBusy] = useState<'' | 'dl' | 'aadhaar'>('');

  if (!flow.vehicle) {
    router.replace('/taxi/rental');
    return null;
  }

  const pick = async (which: 'dl' | 'aadhaar', camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast('Allow access to add the document photo', 'error');
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = res.canceled ? null : res.assets?.[0];
    if (!asset?.base64) return;
    setBusy(which);
    try {
      const dataUrl = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
      const up = await taxi.uploadImage(dataUrl);
      const url = up?.url || up?.secureUrl || up?.data?.url || '';
      if (!url) throw { message: 'Upload failed' };
      const doc = { imageUrl: url, fileName: asset.fileName || (which === 'dl' ? 'driving-license' : 'aadhaar-card'), uploadedAt: new Date().toISOString() };
      if (which === 'dl') setDl(doc);
      else setAadhaar(doc);
    } catch (e) {
      toast(errorMessage(e, `${which === 'dl' ? 'Driving license' : 'Aadhaar'} upload failed`), 'error');
    } finally {
      setBusy('');
    }
  };

  const slot = (which: 'dl' | 'aadhaar', title: string, doc: Doc | null) => (
    <Card style={{ marginBottom: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <IdCard size={20} color={colors.primary} />
          <T bold>{title}</T>
        </Row>
        {doc ? <BadgeCheck size={20} color={colors.success} /> : null}
      </Row>
      {doc ? <Img uri={doc.imageUrl} style={{ height: 150, borderRadius: radius.md, marginTop: space.md }} fit="contain" /> : null}
      <Row style={{ marginTop: space.md }}>
        <Button title={doc ? 'Retake' : 'Take photo'} small variant="secondary" style={{ flex: 1 }} loading={busy === which} icon={<Camera size={14} color={colors.primary} />} onPress={() => pick(which, true)} />
        <Button title="Gallery" small variant="outline" style={{ flex: 1 }} disabled={!!busy} onPress={() => pick(which, false)} />
      </Row>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Verify your ID" subtitle="Needed for self-drive rentals" />
      <Screen
        footer={
          <Button
            title="Continue to payment"
            disabled={!dl || !aadhaar || !!busy}
            onPress={() => {
              setRental({ rentalKyc: { completedAt: new Date().toISOString(), documents: { drivingLicense: dl, aadhaarCard: aadhaar } } });
              router.push('/taxi/rental/deposit');
            }}
          />
        }
      >
        <Row gap={8} style={{ marginBottom: space.lg }}>
          <ShieldCheck size={18} color={colors.success} />
          <T v="small" style={{ flex: 1 }}>
            Your documents are stored securely and only used to verify this rental.
          </T>
        </Row>
        {slot('dl', 'Driving licence', dl)}
        {slot('aadhaar', 'Aadhaar card', aadhaar)}
        <Pressable onPress={() => router.back()}>
          <T v="small" center color={colors.primary}>
            Change rental time
          </T>
        </Pressable>
      </Screen>
    </View>
  );
}

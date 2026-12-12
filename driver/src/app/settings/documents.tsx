import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, View } from 'react-native';
import { Camera, FileText, ImagePlus } from 'lucide-react-native';
import { Badge, Button, Card, Empty, ErrorView, Header, Img, Loading, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { docExpiry, fetchTemplates, matchesDocumentRole, previewUrl, uploadImage } from '@/lib/documents';
import { pickImage } from '@/lib/pickImage';

const reviewStatus = (d: any = {}) => String(d?.status || d?.verificationStatus || d?.approvalStatus || d?.reviewStatus || '').trim().toLowerCase();
const reasonOf = (d: any = {}) => String(d?.comment || d?.remarks || d?.reason || d?.admin_comment || d?.rejection_reason || '').trim();
const expired = (d: any) => {
  const e = docExpiry(d);
  return !!e && !Number.isNaN(Date.parse(e)) && Date.parse(e) < Date.now();
};

/** Website DriverDocuments: list required documents, status, and re-upload (PATCH /drivers/documents/:key). */
export default function Documents() {
  const { role, driver: me, refreshMe } = useAuth();
  const portal = role === 'owner' ? 'owner' : 'driver';
  const { data, loading, error, reload, refresh, refreshing } = useApi(
    () =>
      Promise.all([req.get('/drivers/me'), fetchTemplates(portal)]).then(([b, t]) => ({ driver: unwrap(b)?.driver || unwrap(b), templates: t })),
    [portal],
  );
  const [docs, setDocs] = useState<Record<string, any> | null>(null);
  const [busy, setBusy] = useState('');
  const documents = docs || data?.driver?.documents || me?.documents || {};

  const fields = useMemo(
    () =>
      (data?.templates || [])
        .filter((t: any) => matchesDocumentRole(t.account_type, portal))
        .flatMap((t: any) => t.fields.map((f: any) => ({ key: f.key, label: f.label || f.key, template: t.name }))),
    [data?.templates, portal],
  );

  const upload = async (key: string, camera: boolean) => {
    try {
      const img = await pickImage(camera);
      if (!img) return;
      setBusy(key);
      const url = await uploadImage(img.dataUrl, 'driver-documents');
      const doc = { key, fileName: key, previewUrl: url, secureUrl: url, uploaded: true, uploadedAt: new Date().toISOString() };
      const body = await req.patch(`/drivers/documents/${encodeURIComponent(key)}`, { document: doc });
      setDocs(unwrap(body)?.documents || { ...documents, [key]: doc });
      refreshMe().catch(() => {});
    } catch (e) {
      Alert.alert('Upload failed', errorMessage(e, 'Unable to update document image'));
    } finally {
      setBusy('');
    }
  };

  const verifiedCount = fields.filter((f: any) => ['verified', 'approved'].includes(reviewStatus(documents[f.key]))).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Documents" subtitle={fields.length ? `${verifiedCount}/${fields.length} verified` : undefined} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
          {fields.length === 0 ? <Empty title="No documents required" icon={<FileText size={28} color={colors.textFaint} />} /> : null}
          {fields.map((f: any) => {
            const d = documents[f.key];
            const url = previewUrl(d);
            const st = reviewStatus(d);
            const verified = ['verified', 'approved'].includes(st);
            const rejected = ['rejected', 'declined'].includes(st);
            const label = verified ? 'Verified' : rejected ? 'Rejected' : expired(d) ? 'Expired' : url ? (st === 'pending' ? 'Under review' : 'Uploaded') : 'Missing';
            const tone = verified ? 'success' : rejected || label === 'Expired' || label === 'Missing' ? 'danger' : 'warning';
            const reason = reasonOf(d);
            return (
              <Card key={f.key} style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <View style={{ flex: 1 }}>
                    <T bold>{f.label}</T>
                    {f.template && f.template !== f.label ? <T v="tiny">{f.template}</T> : null}
                  </View>
                  <Badge label={label} tone={tone as any} />
                </View>
                <View style={{ height: 150, borderRadius: radius.md, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                  {url ? <Img uri={url} style={{ position: 'absolute', width: '100%', height: '100%' }} /> : <ImagePlus size={30} color={colors.textFaint} />}
                  {busy === f.key ? <ActivityIndicator color={colors.white} size="large" style={{ position: 'absolute' }} /> : null}
                </View>
                {docExpiry(d) ? <T v="tiny">Expires {docExpiry(d)}</T> : null}
                {rejected && reason ? (
                  <T v="small" color={colors.danger}>
                    {reason}
                  </T>
                ) : null}
                {!verified ? (
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    <Button small variant="secondary" title="Gallery" icon={<ImagePlus size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!busy} onPress={() => upload(f.key, false)} />
                    <Button small variant="secondary" title="Camera" icon={<Camera size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!busy} onPress={() => upload(f.key, true)} />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Camera, CheckCircle2, ImagePlus } from 'lucide-react-native';
import { Button, Card, Field, Img, T } from '@/components/ui';
import StepShell from '@/components/StepShell';
import { colors, radius, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { normalizeRole, useAuth } from '@/lib/auth';
import { getReg, saveReg } from '@/lib/regSession';
import { docExpiry, docIdentify, fetchTemplates, matchesDocumentRole, previewUrl } from '@/lib/documents';
import { pickImage } from '@/lib/pickImage';

const norm = (doc: any) => {
  if (!doc) return null;
  if (typeof doc === 'string') return { previewUrl: doc, secureUrl: doc, uploaded: true };
  return { ...doc, previewUrl: previewUrl(doc), uploaded: doc.uploaded ?? Boolean(previewUrl(doc)) };
};
const metaLabel = (v: string) =>
  String(v || '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/** Website StepDocuments: upload each image (PATCH /onboarding/documents), then POST /onboarding/complete. */
export default function StepDocuments() {
  const s = getReg();
  const { signIn } = useAuth();
  const signupRole = String(s.role || 'driver').toLowerCase() === 'owner' ? 'owner' : 'driver';
  const [templates, setTemplates] = useState<any[]>([]);
  const [loadingT, setLoadingT] = useState(true);
  const [docs, setDocs] = useState<Record<string, any>>(() =>
    Object.fromEntries(Object.entries(s.documents || {}).map(([k, v]) => [k, norm(v)])),
  );
  const [meta, setMeta] = useState<Record<string, { identifyNumber: string; expiryDate: string }>>({});
  const [uploading, setUploading] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTemplates(signupRole)
      .then(setTemplates)
      .catch(() => setTemplates([]))
      .finally(() => setLoadingT(false));
  }, [signupRole]);

  const list = useMemo(() => templates.filter((t) => matchesDocumentRole(t.account_type, signupRole)), [templates, signupRole]);

  useEffect(() => {
    setMeta((cur) => {
      const next = { ...cur };
      for (const t of list) {
        if (next[t.id]) continue;
        const first = t.fields.map((f: any) => docs[f.key]).find(Boolean);
        next[t.id] = { identifyNumber: docIdentify(first), expiryDate: docExpiry(first) };
      }
      return next;
    });
  }, [list, docs]);

  const withMeta = (templateId: string, doc: any) => {
    const m = meta[templateId] || { identifyNumber: '', expiryDate: '' };
    const n = String(m.identifyNumber || '').trim();
    const e = String(m.expiryDate || '').trim();
    return doc ? { ...doc, identifyNumber: n, identify_number: n, documentNumber: n, document_number: n, expiryDate: e, expiry_date: e } : doc;
  };

  const upload = async (templateId: string, key: string, camera: boolean) => {
    setError('');
    let img;
    try {
      img = await pickImage(camera);
    } catch (e) {
      return setError(errorMessage(e));
    }
    if (!img) return;
    setUploading(key);
    setDocs((d) => ({ ...d, [key]: { ...(d[key] || {}), previewUrl: img.dataUrl, uploaded: false } }));
    try {
      const body = await req.patch('/drivers/onboarding/documents', {
        registrationId: s.registrationId,
        phone: s.phone,
        documents: {
          [key]: {
            dataUrl: img.dataUrl,
            fileName: img.fileName,
            mimeType: img.mimeType,
            identifyNumber: meta[templateId]?.identifyNumber || '',
            expiryDate: meta[templateId]?.expiryDate || '',
          },
        },
      });
      const payload = unwrap(body);
      const uploaded = payload?.documents?.[key] || payload?.session?.documents?.[key];
      const doc = withMeta(templateId, norm(uploaded) || { previewUrl: img.dataUrl, secureUrl: img.dataUrl, uploaded: true });
      setDocs((d) => {
        const next = { ...d, [key]: doc };
        // keep only hosted URLs in storage, not the base64 preview
        saveReg({ documents: Object.fromEntries(Object.entries(next).filter(([, v]) => v?.secureUrl && !String(v.secureUrl).startsWith('data:'))) });
        return next;
      });
    } catch (e) {
      setError(errorMessage(e, 'Unable to upload document'));
      setDocs((d) => ({ ...d, [key]: norm(s.documents?.[key]) }));
    } finally {
      setUploading('');
    }
  };

  const fields = list.flatMap((t) => t.fields.map((f: any) => ({ ...f, templateId: t.id, isRequired: f.required ?? t.is_required ?? false })));
  const complete =
    fields.filter((f) => f.isRequired).every((f) => Boolean(docs[f.key]?.uploaded || docs[f.key]?.secureUrl)) &&
    list.every((t) => {
      if (!t.is_required) return true;
      const m = meta[t.id] || ({} as any);
      return (!t.has_identify_number || String(m.identifyNumber || '').trim()) && (!t.has_expiry_date || String(m.expiryDate || '').trim());
    }) &&
    !uploading &&
    !loadingT;

  const submit = async () => {
    if (!complete) return setError(uploading ? 'Please wait for the current upload to finish' : 'Please upload every required document');
    setLoading(true);
    setError('');
    try {
      const submitted: Record<string, any> = {};
      for (const t of list) {
        for (const f of t.fields) {
          const d = docs[f.key];
          if (d?.uploaded || d?.secureUrl) submitted[f.key] = withMeta(t.id, d);
        }
      }
      const payload = unwrap(await req.post('/drivers/onboarding/complete', { registrationId: s.registrationId, phone: s.phone, documents: submitted }));
      const role = normalizeRole(s.role);
      if (payload?.token) await signIn({ token: payload.token, refreshToken: payload.refreshToken, role, driver: payload.driver });
      saveReg({ completedRegistration: true });
      router.replace('/register/status');
    } catch (e) {
      setError(errorMessage(e, 'Unable to complete registration'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <StepShell
      step={4}
      kicker="Identity verification"
      title="Upload documents"
      subtitle="Upload clear photos of the required documents to verify your identity."
      error={error}
      footer={<Button title="Submit application" loading={loading} disabled={!complete} onPress={submit} />}
    >
      {loadingT ? <ActivityIndicator color={colors.primary} /> : null}
      {!loadingT && list.length === 0 ? <T v="small">No documents are required right now. Submit to finish.</T> : null}
      <View style={{ gap: space.md }}>
        {list.map((t) => (
          <Card key={t.id}>
            <T v="h3">
              {t.name}
              {t.is_required ? <T color={colors.danger}> *</T> : null}
            </T>
            <View style={{ gap: space.md, marginTop: space.md }}>
              {t.fields.map((f: any) => {
                const d = docs[f.key];
                const busy = uploading === f.key;
                return (
                  <View key={f.key}>
                    <T v="tiny" bold color={colors.textMuted}>
                      {String(f.label || f.key).toUpperCase()}
                    </T>
                    <View style={{ height: 140, borderRadius: radius.md, backgroundColor: colors.primarySoft, marginTop: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                      {d?.previewUrl ? <Img uri={d.previewUrl} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} /> : <ImagePlus size={30} color={colors.textFaint} />}
                      {busy ? <ActivityIndicator color={colors.white} style={{ position: 'absolute' }} size="large" /> : null}
                      {d?.uploaded && !busy ? (
                        <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: colors.white, borderRadius: 99 }}>
                          <CheckCircle2 size={22} color={colors.success} />
                        </View>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
                      <Button small variant="secondary" title="Gallery" icon={<ImagePlus size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!uploading} onPress={() => upload(t.id, f.key, false)} />
                      <Button small variant="secondary" title="Camera" icon={<Camera size={16} color={colors.primary} />} style={{ flex: 1 }} disabled={!!uploading} onPress={() => upload(t.id, f.key, true)} />
                    </View>
                  </View>
                );
              })}
              {t.has_identify_number ? (
                <Field
                  label={metaLabel(t.identify_number_key) || `${t.name} Number`}
                  value={meta[t.id]?.identifyNumber || ''}
                  autoCapitalize="characters"
                  onChangeText={(v) => setMeta((m) => ({ ...m, [t.id]: { ...(m[t.id] || { expiryDate: '' }), identifyNumber: v } }))}
                />
              ) : null}
              {t.has_expiry_date ? (
                <Field
                  label="Expiry date (YYYY-MM-DD)"
                  value={meta[t.id]?.expiryDate || ''}
                  placeholder="2030-12-31"
                  keyboardType="numbers-and-punctuation"
                  onChangeText={(v) => setMeta((m) => ({ ...m, [t.id]: { ...(m[t.id] || { identifyNumber: '' }), expiryDate: v } }))}
                />
              ) : null}
            </View>
          </Card>
        ))}
      </View>
    </StepShell>
  );
}

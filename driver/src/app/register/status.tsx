import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Clock, FileWarning, LogOut, RefreshCw } from 'lucide-react-native';
import { Badge, Button, Card, Img, Screen, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { homeFor, isApproved, normalizeRole, useAuth } from '@/lib/auth';
import { clearReg } from '@/lib/regSession';
import { fetchTemplates, previewUrl } from '@/lib/documents';

const POLL_MS = 15000;
const docStatus = (d: any = {}) => String(d?.status || d?.verificationStatus || d?.approvalStatus || d?.reviewStatus || 'pending').toLowerCase();
const docReason = (d: any = {}) => String(d?.comment || d?.remarks || d?.reason || d?.admin_comment || d?.rejection_reason || '').trim();
const tone = (s: string) => (['approved', 'active', 'verified', 'true', '1'].includes(s) ? 'success' : ['rejected', 'declined', 'failed'].includes(s) ? 'danger' : 'warning');

/** Website RegistrationStatus: polls GET /drivers/approval-status, then opens the role's home. */
export default function RegistrationStatus() {
  const { token, role, signOut, setDriver } = useAuth();
  const [driver, setLocal] = useState<any>(null);
  const [templates, setTemplates] = useState<any[]>([]);
  const [message, setMessage] = useState('Waiting for admin approval');
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);

  const check = useCallback(async () => {
    if (inFlight.current) return;
    if (!token) {
      router.replace('/login');
      return;
    }
    inFlight.current = true;
    setChecking(true);
    try {
      const d = unwrap(await req.get('/drivers/approval-status', { params: { t: Date.now() } }));
      setLocal(d);
      const r = normalizeRole(d?.role || role);
      if (isApproved(d, r)) {
        clearReg();
        setDriver(d);
        router.replace(homeFor(r) as any);
        return;
      }
      setMessage('Your application is being reviewed by our verification team.');
    } catch (e: any) {
      if (e?.status === 401 || e?.status === 404) {
        await signOut();
        router.replace('/login');
        return;
      }
      setMessage(errorMessage(e, 'Your request is still under review.'));
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, [token, role, signOut, setDriver]);

  useEffect(() => {
    fetchTemplates(role === 'owner' ? 'owner' : 'driver').then(setTemplates).catch(() => {});
    check();
    const t = setInterval(check, POLL_MS);
    return () => clearInterval(t);
  }, [check, role]);

  const docs = driver?.documents || {};
  const details = templates.flatMap((t) =>
    t.fields.map((f: any) => {
      const d = docs[f.key] || {};
      return { key: f.key, label: f.label || t.name, status: docs[f.key] ? docStatus(d) : 'missing', reason: docReason(d), image: previewUrl(d) };
    }),
  );
  const rejected = details.filter((d) => d.status === 'rejected' || d.status === 'declined');

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ padding: space.xl }} refreshing={checking} onRefresh={check}>
      <View style={{ alignItems: 'center', marginTop: space.xl }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: rejected.length ? colors.dangerSoft : colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          {rejected.length ? <FileWarning size={38} color={colors.danger} /> : <Clock size={38} color={colors.warning} />}
        </View>
        <T v="h1" center style={{ marginTop: space.lg }}>
          {rejected.length ? 'Action needed' : 'Application under review'}
        </T>
        <T v="small" center style={{ marginTop: 6 }}>
          {rejected.length ? 'Some of your documents were rejected. Please re-upload them to continue.' : message}
        </T>
      </View>

      {details.length ? (
        <Card style={{ marginTop: space.xl, gap: space.md }}>
          <T v="h3">Documents</T>
          {details.map((d) => (
            <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              {d.image ? <Img uri={d.image} style={{ width: 44, height: 44, borderRadius: radius.sm }} /> : <View style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.primarySoft }} />}
              <View style={{ flex: 1 }}>
                <T bold lines={1}>
                  {d.label}
                </T>
                {d.reason ? (
                  <T v="tiny" color={colors.danger}>
                    {d.reason}
                  </T>
                ) : null}
              </View>
              <Badge label={d.status} tone={d.status === 'missing' ? 'neutral' : (tone(d.status) as any)} />
            </View>
          ))}
          {rejected.length ? <Button title="Re-upload documents" onPress={() => router.push('/settings/documents')} /> : null}
        </Card>
      ) : null}

      <Button title="Check status" variant="secondary" icon={<RefreshCw size={16} color={colors.primary} />} loading={checking} onPress={check} style={{ marginTop: space.xl }} />
      <Button title="Contact support" variant="ghost" onPress={() => router.push('/settings/support')} style={{ marginTop: space.sm }} />
      <Button
        title="Sign out"
        variant="ghost"
        icon={<LogOut size={16} color={colors.danger} />}
        onPress={async () => {
          await signOut();
          router.replace('/welcome');
        }}
      />
    </Screen>
  );
}

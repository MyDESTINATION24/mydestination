import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { CheckCircle, Clock, LayoutDashboard, LogOut, MessageSquare, RefreshCw, XCircle } from 'lucide-react-native';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, space } from '@/theme';
import { approvalOf, homeFor, isApproved, useAuth } from '@/lib/auth';
import { SUPPORT_WHATSAPP } from '@/lib/config';

/** Website VendorPendingApproval: application status, checked on open, every 30 s and on tap. */
export default function Pending() {
  const { token, vendor, refreshMe, signOut } = useAuth();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const rejected = approvalOf(vendor) === 'rejected';

  useEffect(() => {
    const t = setInterval(refreshMe, 30000);
    return () => clearInterval(t);
  }, [refreshMe]);

  const check = async () => {
    setChecking(true);
    const me = await refreshMe();
    setChecking(false);
    if (!me) toast('Could not check status. Please try again.', 'error');
    else if (isApproved(me)) toast('Your vendor account is approved!', 'success');
    else toast(approvalOf(me) === 'rejected' ? 'Your application was not approved.' : 'Still under review.');
  };

  if (!token) return <Redirect href="/login" />;
  if (isApproved(vendor)) return <Redirect href={homeFor(vendor) as any} />;

  return (
    <Screen edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'flex-end', marginBottom: space.md }}>
        <Button title="Logout" small variant="secondary" icon={<LogOut size={14} color={colors.primary} />} onPress={() => signOut().then(() => router.replace('/login'))} />
      </Row>
      <Card style={{ alignItems: 'center', paddingVertical: space.xxl }}>
        <View style={[styles.icon, { backgroundColor: rejected ? colors.dangerSoft : colors.warningSoft }]}>
          {rejected ? <XCircle size={44} color={colors.danger} /> : <Clock size={44} color={colors.warning} />}
        </View>
        <T v="h2" center>{rejected ? 'Application Not Approved' : 'Application Submitted!'}</T>
        <T v="small" center style={{ marginTop: space.sm, lineHeight: 19 }}>
          {rejected
            ? 'Your application to join My Destination was not approved. Please contact support for details.'
            : 'Thank you for applying to join My Destination. Our team is currently reviewing your business details and documents.'}
        </T>
        <View style={styles.steps}>
          <Step done label="Application submitted" />
          <Step label={`Admin verification (${rejected ? 'not approved' : 'in progress'})`} tone={rejected ? colors.danger : colors.warning} />
          <Step label="Your profile goes live" tone={colors.textFaint} faded />
        </View>
        {rejected ? null : (
          <Row style={styles.note}>
            <MessageSquare size={18} color={colors.info} />
            <T v="small" color={colors.info} style={{ flex: 1 }}>
              Verification typically takes 24-48 hours. Stay signed in: if you log out, you can log in again only after approval.
            </T>
          </Row>
        )}
      </Card>
      {rejected ? null : (
        <>
          <Button title="Check Status" variant="outline" icon={<RefreshCw size={16} color={colors.primary} />} onPress={check} loading={checking} style={{ marginTop: space.xl }} />
          <Button title="Open my workspace" variant="maroon" icon={<LayoutDashboard size={16} color={colors.white} />} onPress={() => router.push('/(tabs)/dashboard')} style={{ marginTop: space.md }} />
        </>
      )}
      <Button
        title="Contact support"
        variant={rejected ? 'maroon' : 'ghost'}
        onPress={() => Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hello, I applied as a wedding vendor on My Destination and need help with my application.')}`)}
        style={{ marginTop: space.md }}
      />
    </Screen>
  );
}

function Step({ label, done, tone = colors.success, faded }: { label: string; done?: boolean; tone?: string; faded?: boolean }) {
  return (
    <Row gap={space.md} style={{ opacity: faded ? 0.6 : 1 }}>
      <View style={[styles.dot, { backgroundColor: tone }]}>{done ? <CheckCircle size={14} color={colors.white} /> : <Clock size={14} color={colors.white} />}</View>
      <T v="small" bold color={colors.text}>{label}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  icon: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  steps: { alignSelf: 'stretch', backgroundColor: colors.bg, borderRadius: 18, padding: space.lg, gap: space.md, marginTop: space.xl },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  note: { alignSelf: 'stretch', backgroundColor: colors.infoSoft, borderRadius: 14, padding: space.md, marginTop: space.lg },
});

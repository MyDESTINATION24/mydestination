import React, { useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CheckCircle, Clock, Edit3, LogOut, MessageSquare, RefreshCw } from 'lucide-react-native';
import { Badge, Button, Card, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { colors, radius, space } from '@/theme';
import { isApprovedPartner, useAuth } from '@/lib/auth';
import { SUPPORT_WHATSAPP } from '@/lib/config';

/** Website PartnerPendingApproval: status, timeline, edit after rejection, refresh, support. Checks again every 30 s. */
export default function Pending() {
  const { token, partner, refreshMe, signOut } = useAuth();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const rejected = partner?.partnerApprovalStatus === 'rejected';

  const check = async (manual: boolean) => {
    setChecking(true);
    const me = await refreshMe();
    setChecking(false);
    if (!me) {
      if (manual) toast('Could not refresh status. Try again.', 'error');
      return;
    }
    if (isApprovedPartner(me)) {
      toast('Congratulations! Your partner account is approved.', 'success');
      router.replace('/(tabs)/dashboard');
    } else if (manual) {
      toast(me.partnerApprovalStatus === 'rejected' ? 'Your application was rejected. Please contact support.' : 'Status checked: Still under review.', me.partnerApprovalStatus === 'rejected' ? 'error' : 'info');
    }
  };

  useEffect(() => {
    const t = setInterval(() => check(false), 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!token) return <Redirect href="/login" />;
  if (isApprovedPartner(partner)) return <Redirect href="/(tabs)/dashboard" />;

  const steps = [
    { label: 'Account created', done: true },
    { label: 'Documents submitted', done: true },
    { label: rejected ? 'Application rejected' : 'Admin review', done: false },
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row style={styles.top}>
        <Image source={require('../../assets/images/logo.png')} style={{ width: 40, height: 40 }} />
        <T v="h3" style={{ flex: 1 }} color={colors.maroon}>My Destination</T>
        <Button title="Logout" small variant="secondary" icon={<LogOut size={14} color={colors.primary} />} onPress={() => signOut().then(() => router.replace('/login'))} />
      </Row>
      <Screen>
        <Card style={{ alignItems: 'center' }}>
          <View style={[styles.icon, { backgroundColor: rejected ? colors.dangerSoft : colors.warningSoft }]}>
            {rejected ? <AlertTriangle size={40} color={colors.danger} /> : <Clock size={40} color={colors.warning} />}
          </View>
          <T v="h2" center>{rejected ? 'Application Rejected' : 'Pending Admin Approval'}</T>
          <T v="small" center style={{ marginTop: space.sm }}>
            {rejected
              ? 'Your partner onboarding request was reviewed and rejected by our team. Edit and resubmit your details, or contact partner support.'
              : 'Thank you for registering! Your partner profile and uploaded documents (Aadhaar & PAN) have been submitted to our team for verification.'}
          </T>

          <View style={{ alignSelf: 'stretch', marginTop: space.xl, gap: space.md }}>
            {steps.map((s, i) => (
              <Row key={s.label} gap={space.md}>
                <View style={[styles.dot, { backgroundColor: s.done ? colors.success : rejected ? colors.danger : colors.warning }]}>
                  {s.done ? <CheckCircle size={14} color={colors.white} /> : <T v="tiny" bold color={colors.white}>{i + 1}</T>}
                </View>
                <T bold={!s.done}>{s.label}</T>
              </Row>
            ))}
          </View>
        </Card>

        {partner ? (
          <Card style={{ marginTop: space.lg }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T bold>{partner.name || 'Partner'}</T>
                <T v="small">{partner.email}</T>
                <T v="small">+91 {partner.phone}</T>
                {partner.aadhaarNumber || partner.panNumber ? (
                  <T v="tiny" style={{ marginTop: 4 }}>
                    {partner.aadhaarNumber ? `Aadhaar: ${partner.aadhaarNumber}` : ''}
                    {partner.panNumber ? `  |  PAN: ${partner.panNumber}` : ''}
                  </T>
                ) : null}
              </View>
              <Badge label={partner.partnerApprovalStatus || 'pending'} tone={rejected ? 'danger' : 'warning'} />
            </Row>
            <Button
              title="Edit Application"
              variant="outline"
              small
              icon={<Edit3 size={14} color={colors.primary} />}
              onPress={() => router.push('/register?mode=edit')}
              style={{ marginTop: space.md }}
            />
          </Card>
        ) : null}

        <Button
          title={checking ? 'Checking Status...' : 'Refresh Status'}
          icon={<RefreshCw size={16} color={colors.white} />}
          onPress={() => check(true)}
          loading={checking}
          style={{ marginTop: space.xl }}
        />
        <Button
          title="Partner Support"
          variant="outline"
          icon={<MessageSquare size={16} color={colors.primary} />}
          onPress={() =>
            Linking.openURL(
              `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hello Partner Support, I registered as a hotel partner and my account is pending approval.')}`,
            )
          }
          style={{ marginTop: space.md }}
        />
        <Button title="Add your property meanwhile" variant="ghost" onPress={() => router.push('/join')} style={{ marginTop: space.sm }} />
        <T v="tiny" center style={{ marginTop: space.lg }}>
          Verification usually takes 24-48 hours. We'll notify you once your account is approved.
        </T>
      </Screen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  icon: { width: 80, height: 80, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  dot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});

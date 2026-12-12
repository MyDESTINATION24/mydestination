import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CheckCircle, Clock, FileText, Landmark, ShieldCheck, X, XCircle } from 'lucide-react-native';
import { Badge, Button, Card, Header, Img, Row, Screen, T } from '@/components/ui';
import { colors, radius, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';
import { maskAccount } from '@/lib/bank';
import { fetchMyProperties, fetchWallet } from '@/lib/partner';

/**
 * KYC status. The website's PartnerKYC page shows placeholder rows; this shows
 * the partner's real state: identity (Aadhaar/PAN from /auth/me, judged by the
 * account approval), the payout bank account and the property documents.
 */
export default function Kyc() {
  const { partner, refreshMe } = useAuth();
  const [viewing, setViewing] = useState<string | null>(null);
  const { data, refreshing, refresh } = useApi(async () => {
    await refreshMe();
    const [wallet, props] = await Promise.all([fetchWallet().catch(() => null), fetchMyProperties().catch(() => [])]);
    return { wallet, props };
  });
  const status = String(partner?.partnerApprovalStatus || 'pending');
  const bank = data?.wallet?.bankDetails?.accountNumber ? data.wallet.bankDetails : null;
  const docs: [string, any][] = [
    ['Aadhaar front', partner?.aadhaarFront],
    ['Aadhaar back', partner?.aadhaarBack],
    ['PAN card', partner?.panCardImage],
  ];

  const rowStatus = (s: 'verified' | 'pending' | 'rejected' | 'none') =>
    s === 'verified' ? <Badge label="verified" tone="success" /> : s === 'rejected' ? <Badge label="rejected" tone="danger" /> : s === 'pending' ? <Badge label="under review" tone="warning" /> : <Badge label="not added" />;
  const identity = status === 'approved' ? 'verified' : status === 'rejected' ? 'rejected' : 'pending';

  return (
    <>
      <Header title="KYC Verification" subtitle="Identity, payouts and property documents" />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <Card style={styles.hero}>
          <ShieldCheck size={28} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <T bold color={colors.white}>{identity === 'verified' ? 'Your account is verified' : identity === 'rejected' ? 'Verification failed' : 'Verification in progress'}</T>
            <T v="tiny" color="rgba(255,255,255,0.75)">{identity === 'verified' ? 'You can list properties and receive payouts.' : identity === 'rejected' ? 'Update your documents and resubmit.' : 'Our team is reviewing your documents.'}</T>
          </View>
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
            <Row><FileText size={18} color={colors.primary} /><T bold>Identity proof (Aadhaar / PAN)</T></Row>
            {rowStatus(identity)}
          </Row>
          <T v="small">Aadhaar {partner?.aadhaarNumber ? `XXXX XXXX ${String(partner.aadhaarNumber).slice(-4)}` : '—'} · PAN {partner?.panNumber || '—'}</T>
          <Row gap={space.sm} style={{ marginTop: space.md }}>
            {docs.map(([label, url]) => (
              <Pressable key={label} onPress={() => url && setViewing(typeof url === 'object' ? url.url : url)} style={{ flex: 1 }}>
                <Img uri={typeof url === 'object' ? url?.url : url} style={styles.doc} />
                <T v="tiny" center style={{ marginTop: 4 }}>{label}</T>
              </Pressable>
            ))}
          </Row>
          {identity === 'rejected' ? <Button title="Re-upload documents" small onPress={() => router.push('/register?mode=edit')} style={{ marginTop: space.md }} /> : null}
        </Card>

        <Card style={{ marginTop: space.md }} onPress={() => router.push('/bank-details')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row><Landmark size={18} color={colors.primary} /><T bold>Bank account</T></Row>
            {rowStatus(bank ? (bank.verified ? 'verified' : 'pending') : 'none')}
          </Row>
          <T v="small" style={{ marginTop: 4 }}>{bank ? `${bank.bankName} ${maskAccount(bank.accountNumber)}` : 'Required for withdrawals. Tap to add.'}</T>
        </Card>

        <T v="h3" style={{ marginTop: space.lg, marginBottom: space.sm }}>Property documents</T>
        {(data?.props || []).length ? (
          <Card padded={false}>
            {data!.props.map((p: any, i: number) => (
              <Pressable key={p._id} onPress={() => router.push(`/property/${p._id}`)} style={[styles.prop, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                {p.status === 'approved' ? <CheckCircle size={18} color={colors.success} /> : p.status === 'rejected' ? <XCircle size={18} color={colors.danger} /> : <Clock size={18} color={colors.warning} />}
                <T style={{ flex: 1 }} lines={1}>{p.propertyName}</T>
                <Badge label={p.status || 'pending'} tone={p.status === 'approved' ? 'success' : p.status === 'rejected' ? 'danger' : 'warning'} />
              </Pressable>
            ))}
          </Card>
        ) : (
          <Card><T v="small">Ownership documents are uploaded with each property.</T></Card>
        )}
      </Screen>
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={styles.viewer}>
          <Img uri={viewing} style={{ width: '100%', height: '80%', backgroundColor: 'transparent' }} fit="contain" />
          <Pressable onPress={() => setViewing(null)} style={styles.close} accessibilityLabel="Close"><X size={22} color={colors.white} /></Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.maroon },
  doc: { width: '100%', aspectRatio: 1.4, borderRadius: radius.sm },
  prop: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: 48, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
});

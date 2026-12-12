import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { Button, Field, Header, Row, Screen, T } from '@/components/ui';
import ImageSlot from '@/components/ImageSlot';
import OtpSheet from '@/components/OtpSheet';
import { useToast } from '@/components/toast';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';

/**
 * Website HotelSignupPage: 1) identity, 2) owner KYC (Aadhaar + PAN with photos),
 * then an OTP to the phone → POST /auth/partner/register.
 * `?mode=edit` (from Pending Approval after a rejection) re-submits through
 * PUT /auth/update-profile instead, like the website's edit mode.
 */
const NAME_RE = /^[a-zA-Z\s]{3,50}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[6-9]\d{9}$/;
const AADHAAR_RE = /^\d{12}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

const docUrl = (v: any) => (v && typeof v === 'object' ? v.url || '' : v || '');

export default function Register() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const editing = params.mode === 'edit';
  const { partner, signIn, setPartner } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpOpen, setOtpOpen] = useState(false);
  const [form, setForm] = useState(() => ({
    full_name: editing ? partner?.name || '' : '',
    email: editing ? partner?.email || '' : '',
    phone: editing ? partner?.phone || '' : '',
    termsAccepted: editing,
    aadhaar_number: editing ? partner?.aadhaarNumber || '' : '',
    aadhaar_front: editing ? docUrl(partner?.aadhaarFront) : '',
    aadhaar_back: editing ? docUrl(partner?.aadhaarBack) : '',
    pan_number: editing ? partner?.panNumber || '' : '',
    pan_card_image: editing ? docUrl(partner?.panCardImage) : '',
  }));
  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const sendOtp = async () => {
    try {
      await req.post('/auth/send-otp', { phone: form.phone, type: 'register', role: 'partner', email: form.email });
      setOtpOpen(true);
      toast(`OTP sent to ${form.phone}`, 'success');
    } catch (e) {
      setError(errorMessage(e, 'Could not send OTP'));
    }
  };

  const next = async () => {
    setError('');
    if (step === 1) {
      if (!NAME_RE.test(form.full_name.trim())) return setError('Please enter a valid full name (at least 3 letters, alphabets only)');
      if (!EMAIL_RE.test(form.email.trim())) return setError('Please enter a valid business email address');
      if (!PHONE_RE.test(form.phone)) return setError('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9');
      if (!form.termsAccepted) return setError('You must accept the Terms & Conditions');
      if (editing) return setStep(2);
      setLoading(true);
      try {
        await req.post('/auth/validate-exists', { phone: form.phone, email: form.email, role: 'partner' });
        setStep(2);
      } catch (e) {
        setError(errorMessage(e, 'Validation failed'));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!AADHAAR_RE.test(form.aadhaar_number)) return setError('Please enter a valid 12-digit Aadhaar number');
    if (!form.aadhaar_front) return setError('Please upload Aadhaar Front image');
    if (!form.aadhaar_back) return setError('Please upload Aadhaar Back image');
    if (!PAN_RE.test(form.pan_number)) return setError('Please enter a valid 10-character PAN number (e.g. ABCDE1234F)');
    if (!form.pan_card_image) return setError('Please upload PAN Card image');

    setLoading(true);
    try {
      if (editing) {
        const res = await req.put('/auth/update-profile', {
          name: form.full_name,
          email: form.email,
          aadhaarNumber: form.aadhaar_number,
          aadhaarFront: form.aadhaar_front,
          aadhaarBack: form.aadhaar_back,
          panNumber: form.pan_number,
          panCardImage: form.pan_card_image,
        });
        setPartner({ ...(res?.user || {}), partnerApprovalStatus: 'pending' });
        toast('Application details updated & resubmitted!', 'success');
        router.replace('/pending');
      } else {
        // The server only registers a number proven with an OTP.
        await sendOtp();
      }
    } catch (e) {
      setError(errorMessage(e, 'Submission failed'));
    } finally {
      setLoading(false);
    }
  };

  const submit = async (otp: string) => {
    setLoading(true);
    try {
      const res = await req.post('/auth/partner/register', { ...form, role: 'partner', otp });
      setOtpOpen(false);
      if (res?.token && res?.user) await signIn(res.token, res.user);
      router.replace('/pending');
    } catch (e: any) {
      toast(errorMessage(e, 'Submission failed'), 'error');
      if (!e?.data?.requiresOtp) {
        setOtpOpen(false);
        setError(errorMessage(e, 'Submission failed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const back = () => {
    if (step > 1) return setStep(step - 1);
    if (router.canGoBack()) router.back();
    else router.replace(editing ? '/pending' : '/login');
  };

  return (
    <>
      <Header
        title={editing ? 'Update & Resubmit Details' : step === 1 ? 'Identity' : 'Verification'}
        subtitle={editing ? 'Editing application' : `Step ${step} of 2 · ${step === 1 ? 'Create partner account' : 'Verify ownership'}`}
        onBack={back}
      />
      <View style={{ height: 3, backgroundColor: colors.border }}>
        <View style={{ height: 3, width: `${step * 50}%`, backgroundColor: colors.primary }} />
      </View>
      <Screen
        footer={
          <Row>
            {step > 1 ? <Button title="Back" variant="secondary" onPress={back} style={{ paddingHorizontal: space.xl }} /> : null}
            <Button title={step === 2 ? (editing ? 'Resubmit' : 'Submit') : 'Continue'} onPress={next} loading={loading} style={{ flex: 1 }} />
          </Row>
        }
      >
        {error ? (
          <View style={styles.error}>
            <T v="small" color={colors.danger} bold>{error}</T>
          </View>
        ) : null}

        {step === 1 ? (
          <>
            <T v="h2">Create your partner account</T>
            <T v="small" style={{ marginBottom: space.lg, marginTop: 4 }}>List your property on My Destination.</T>
            <Field label="Full name" value={form.full_name} onChangeText={(v) => set('full_name', v.replace(/[^a-zA-Z\s]/g, ''))} placeholder="As per Aadhaar" />
            <Field label="Business email" value={form.email} onChangeText={(v) => set('email', v.trim())} keyboardType="email-address" autoCapitalize="none" placeholder="you@business.com" />
            <Field
              label="Mobile number"
              value={form.phone}
              onChangeText={(v) => set('phone', v.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
              maxLength={10}
              editable={!editing}
              left={<T bold>+91</T>}
            />
            <Pressable onPress={() => set('termsAccepted', !form.termsAccepted)} style={styles.terms}>
              <View style={[styles.check, form.termsAccepted && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                {form.termsAccepted ? <Check size={14} color={colors.white} /> : null}
              </View>
              <T v="small" style={{ flex: 1 }}>
                I accept the{' '}
                <T v="small" bold color={colors.primary} onPress={() => router.push('/page/terms')}>
                  Partner Terms & Conditions
                </T>{' '}
                and{' '}
                <T v="small" bold color={colors.primary} onPress={() => router.push('/page/privacy')}>
                  Privacy Policy
                </T>
              </T>
            </Pressable>
          </>
        ) : (
          <>
            <T v="h2">Owner details</T>
            <T v="small" style={{ marginBottom: space.lg, marginTop: 4 }}>Your Aadhaar and PAN verify property ownership.</T>
            <Field
              label="Aadhaar number"
              value={form.aadhaar_number}
              onChangeText={(v) => set('aadhaar_number', v.replace(/\D/g, '').slice(0, 12))}
              keyboardType="number-pad"
              maxLength={12}
              placeholder="12-digit Aadhaar"
              error={form.aadhaar_number && !AADHAAR_RE.test(form.aadhaar_number) ? `${12 - form.aadhaar_number.length} digits remaining` : undefined}
            />
            <Row gap={space.md} style={{ alignItems: 'flex-start', marginBottom: space.lg }}>
              <View style={{ flex: 1 }}>
                <ImageSlot label="Aadhaar front" kind="document" value={form.aadhaar_front} onChange={(u) => set('aadhaar_front', u)} height={110} />
              </View>
              <View style={{ flex: 1 }}>
                <ImageSlot label="Aadhaar back" kind="document" value={form.aadhaar_back} onChange={(u) => set('aadhaar_back', u)} height={110} />
              </View>
            </Row>
            <Field
              label="PAN number"
              value={form.pan_number}
              onChangeText={(v) => set('pan_number', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
              autoCapitalize="characters"
              maxLength={10}
              placeholder="ABCDE1234F"
              error={form.pan_number && !PAN_RE.test(form.pan_number) ? 'Format: 5 letters, 4 digits, 1 letter' : undefined}
            />
            <ImageSlot label="PAN card" kind="document" value={form.pan_card_image} onChange={(u) => set('pan_card_image', u)} height={130} />
          </>
        )}
      </Screen>
      <OtpSheet open={otpOpen} phone={form.phone} loading={loading} onSubmit={submit} onResend={sendOtp} onClose={() => setOtpOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  terms: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', marginTop: space.sm },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
});

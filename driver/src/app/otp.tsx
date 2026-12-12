import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Button, T } from '@/components/ui';
import AuthShell from '@/components/AuthShell';
import OtpInput from '@/components/OtpInput';
import { colors, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { homeFor, isApproved, normalizeRole, useAuth } from '@/lib/auth';
import { clearReg, getReg, saveReg } from '@/lib/regSession';

/** Website OTPVerification: 4-digit code, login or registration. */
export default function Otp() {
  const { signIn } = useAuth();
  // Read once: clearReg() after a successful sign-in must not empty the phone and bounce back to /login.
  const [session] = useState(() => getReg());
  const phone = String(session.phone || '').replace(/\D/g, '').slice(-10);
  const role = normalizeRole(session.role);
  const isLogin = Boolean(session.loginMode);
  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!phone) {
      router.replace('/login');
      return;
    }
    const t = setInterval(() => setTimer((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [phone]);

  const verify = async (code = otp) => {
    if (code.length !== 4) return setError('Please enter a valid 4-digit OTP');
    setLoading(true);
    setError('');
    try {
      if (isLogin) {
        const payload = unwrap(await req.post('/drivers/auth/verify-otp', { phone, otp: code, role }));
        const token = payload?.token;
        if (!token) throw new Error('Login failed. Please try again.');
        const driver = payload?.driver;
        const serverRole = normalizeRole(driver?.role || driver?.onboarding?.role || role);
        const finalRole = serverRole !== 'driver' ? serverRole : role;
        await signIn({ token, refreshToken: payload?.refreshToken, role: finalRole, driver });
        clearReg();
        const needsApproval = ['driver', 'owner', 'pooling', 'bus_driver'].includes(finalRole) && driver && !isApproved(driver, finalRole);
        router.replace((needsApproval ? '/register/status' : homeFor(finalRole)) as any);
        return;
      }
      const payload = unwrap(await req.post('/drivers/onboarding/verify-otp', { registrationId: session.registrationId, phone, otp: code }));
      saveReg({ otpVerified: true, otpSession: payload?.session || null });
      router.replace('/register/personal');
    } catch (e) {
      setError(errorMessage(e, 'Invalid OTP. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (timer > 0) return;
    setLoading(true);
    setError('');
    try {
      if (isLogin) {
        const body = await req.post('/drivers/auth/send-otp', { phone, role });
        saveReg({ debugOtp: body?.data?.session?.debugOtp || body?.session?.debugOtp || '' });
      } else {
        const body = await req.post('/drivers/onboarding/send-otp', { phone, role });
        const s = body?.data?.session || body?.session || {};
        saveReg({ registrationId: s.registrationId || '', debugOtp: s.debugOtp || '' });
      }
      setOtp('');
      setTimer(30);
      setInfo('OTP resent successfully');
    } catch (e) {
      setError(errorMessage(e, 'Failed to resend OTP'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
        <T v="h1" style={{ color: colors.maroon }}>Verify your number</T>
        <T v="small" style={{ marginTop: 4, marginBottom: space.xl }}>
          We sent a 4-digit code to +91 {phone}
        </T>
        <OtpInput
          length={4}
          value={otp}
          onChange={(v) => {
            setOtp(v);
            setError('');
            if (v.length === 4) verify(v);
          }}
        />
        {session.debugOtp ? (
          <T v="tiny" style={{ marginTop: space.sm }}>
            Test OTP: {session.debugOtp}
          </T>
        ) : null}
        {error ? (
          <T v="small" color={colors.danger} style={{ marginTop: space.md }}>
            {error}
          </T>
        ) : info ? (
          <T v="small" color={colors.success} style={{ marginTop: space.md }}>
            {info}
          </T>
        ) : null}
        <Button title="Verify & Continue" loading={loading} onPress={() => verify()} style={{ marginTop: space.xl, backgroundColor: colors.maroon, borderColor: colors.maroon, borderRadius: 16, paddingVertical: 16 }} disabled={otp.length !== 4} />
        <T v="small" center style={{ marginTop: space.lg }} color={timer > 0 ? colors.textMuted : colors.info} onPress={resend}>
          {timer > 0 ? `Resend code in ${timer}s` : 'Resend code'}
        </T>
    </AuthShell>
  );
}

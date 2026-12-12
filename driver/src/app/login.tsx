import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Briefcase, Building2, Bus, Check, Sparkles, UserRound, Users } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { Button, Field, T } from '@/components/ui';
import AuthShell from '@/components/AuthShell';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { Role, useAuth } from '@/lib/auth';
import { getReg, saveReg } from '@/lib/regSession';
import { SITE_URL } from '@/lib/config';

/** Website PhoneRegistration (login + reg-phone): portal role, phone, send OTP. */
const LOGIN_ROLES: { id: Role; label: string; Icon: any }[] = [
  { id: 'driver', label: 'Driver', Icon: UserRound },
  { id: 'owner', label: 'Owner', Icon: Briefcase },
  { id: 'bus_driver', label: 'Bus', Icon: Bus },
  { id: 'pooling', label: 'Pooling', Icon: Sparkles },
  { id: 'service_center', label: 'Center', Icon: Building2 },
  // Staff have no sign-up: their centre creates them.
  { id: 'service_center_staff', label: 'Staff', Icon: Users },
];

const TITLES: Record<Role, string> = {
  driver: 'Driver',
  owner: 'Owner',
  bus_driver: 'Bus Driver',
  pooling: 'Pooling Driver',
  service_center: 'Service Center',
  service_center_staff: 'Service Staff',
};
const HIGHLIGHT: Record<Role, string> = {
  driver: 'Go online, get trips & earn daily.',
  owner: 'Manage fleet, payouts & drivers.',
  bus_driver: 'Manage your coach, schedules and seat desk.',
  pooling: 'Manage shared rides, bookings and routes.',
  service_center: 'Manage your center profile, staff and rental vehicles.',
  service_center_staff: 'Handle assigned bookings for your center.',
};

export default function Login() {
  const { token } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const isLogin = params.mode !== 'register';
  const stored = getReg();
  const [role, setRole] = useState<Role>((stored.role as Role) || 'driver');
  const [phone, setPhone] = useState(String(stored.phone || '').replace(/\D/g, '').slice(-10));
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // A message from the other mode (e.g. 'already registered') must not follow you across.
  useEffect(() => setError(''), [isLogin, role]);
  const roles = isLogin ? LOGIN_ROLES : LOGIN_ROLES.filter((r) => r.id !== 'service_center_staff');

  const send = async () => {
    if (phone.length !== 10) return setError('Please enter a valid 10-digit mobile number');
    if (!agreed) return setError('Please accept the terms before continuing');
    setLoading(true);
    setError('');
    try {
      let body: any;
      let isNew = false;
      try {
        body = isLogin
          ? await req.post('/drivers/auth/send-otp', { phone, role })
          : await req.post('/drivers/onboarding/send-otp', { phone, role });
      } catch (e: any) {
        const notFound = e?.status === 404 || /not found/i.test(String(e?.message || ''));
        if (isLogin && notFound) {
          // no account yet: start registration with the same number
          isNew = true;
          body = await req.post('/drivers/onboarding/send-otp', { phone, role });
        } else throw e;
      }
      const s = body?.data?.session || body?.session || {};
      saveReg(
        {
          phone,
          role,
          registrationId: s.registrationId || '',
          debugOtp: s.debugOtp || '',
          loginMode: !isNew && isLogin,
          referralCode: stored.referralCode || '',
        },
        true,
      );
      router.push('/otp');
    } catch (e) {
      setError(errorMessage(e, 'Unable to send OTP right now'));
    } finally {
      setLoading(false);
    }
  };

  // Already signed in: the entry route sends you to your portal.
  if (token) return <Redirect href="/" />;

  return (
    <AuthShell>
        <View style={styles.badge}>
          <T v="tiny" bold color={colors.maroon}>
            {isLogin ? `${TITLES[role].toUpperCase()} LOGIN` : 'JOIN MY DESTINATION'}
          </T>
        </View>
        <T v="h1" style={{ marginTop: space.md, color: colors.maroon }}>
          {isLogin ? `${TITLES[role]} Login` : `Become a ${TITLES[role]}`}
        </T>
        <T v="small" style={{ marginTop: 4 }}>
          {HIGHLIGHT[role]}
        </T>

        <T v="small" bold style={{ marginTop: space.xl, marginBottom: space.sm, color: colors.text }}>
          I am a
        </T>
        <View style={styles.roles}>
          {roles.map(({ id, label, Icon }) => {
            const active = role === id;
            return (
              <Pressable key={id} onPress={() => setRole(id)} style={[styles.role, active && styles.roleActive]}>
                <Icon size={20} color={active ? colors.brandYellow : colors.maroon} />
                <T v="tiny" bold color={active ? colors.white : colors.text}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>

        <Field
          label="Mobile number"
          value={phone}
          onChangeText={(v) => {
            setPhone(v.replace(/\D/g, '').slice(0, 10));
            setError('');
          }}
          keyboardType="phone-pad"
          maxLength={10}
          placeholder="10-digit mobile number"
          left={<T bold style={{ marginRight: 8 }}>+91</T>}
          error={error}
          style={{ marginTop: space.lg }}
        />

        <Pressable onPress={() => setAgreed((a) => !a)} style={styles.terms}>
          <View style={[styles.check, agreed && { backgroundColor: colors.maroon, borderColor: colors.maroon }]}>
            {agreed ? <Check size={14} color={colors.white} /> : null}
          </View>
          <T v="small" style={{ flex: 1 }}>
            I agree to the Terms of Service and Privacy Policy.
          </T>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.lg }}>
          <T v="tiny" color={colors.info} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/terms`)}>
            Read terms
          </T>
          <T v="tiny" color={colors.info} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`)}>
            Read privacy policy
          </T>
        </View>

        <Button title="Send OTP" loading={loading} onPress={send} disabled={phone.length !== 10} style={styles.cta} />
        <Button
          title={isLogin ? 'New here? Create an account' : 'Already registered? Sign in'}
          variant="ghost"
          style={{ marginTop: space.sm }}
          onPress={() => router.setParams({ mode: isLogin ? 'register' : 'login' })}
        />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandYellow,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  role: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  roleActive: { backgroundColor: colors.maroon, borderColor: colors.maroon },
  cta: { backgroundColor: colors.maroon, borderColor: colors.maroon, borderRadius: 16, paddingVertical: 16 },
  terms: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 6 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

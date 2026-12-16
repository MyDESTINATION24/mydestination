import React, { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Button, Field, T } from '@/components/ui';
import AuthShell from '@/components/AuthShell';
import Select from '@/components/Select';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { digits, fetchCategories, lettersOnly, SIGNUP_EMAIL, toOptions } from '@/lib/forms';
import { homeFor, useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

/** Website VendorSignup: POST /wedding/vendor/register signs the vendor in, then onboarding. */
export default function Register() {
  const { token, vendor, onboarding, signIn } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', category: '' });
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const categories = useApi(fetchCategories);

  if (token && !loading) return <Redirect href={homeFor(vendor, onboarding) as any} />;

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const errors = {
    name: form.name.trim() ? '' : 'Name is required',
    email: SIGNUP_EMAIL.test(form.email.trim()) ? '' : 'Please enter a valid email address',
    phone: form.phone.length === 10 ? '' : 'Phone number must be exactly 10 digits',
    category: form.category ? '' : 'Please select a category',
  };

  const submit = async () => {
    setTouched(true);
    setError('');
    if (Object.values(errors).some(Boolean)) return;
    setLoading(true);
    try {
      const res = await req.post('/wedding/vendor/register', { ...form, name: form.name.trim(), email: form.email.trim() });
      if (!res?.token) throw new Error(res?.message || 'Signup failed');
      await signIn(res.token, res.user, true);
      router.replace('/onboarding');
    } catch (e) {
      setError(errorMessage(e, 'Signup failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <T v="h1" center>Create an Account</T>
      <T v="small" center style={{ marginTop: 6, marginBottom: space.xl }}>Join our network of premium wedding vendors</T>
      <Field label="Full name / business name" value={form.name} onChangeText={(v) => set({ name: lettersOnly(v) })} placeholder="e.g. Royal Lens Photography" autoCapitalize="words" error={touched ? errors.name : ''} />
      <Field label="Email address" value={form.email} onChangeText={(v) => set({ email: v.replace(/\s/g, '') })} placeholder="you@business.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={touched ? errors.email : ''} />
      <Field label="Phone number" value={form.phone} onChangeText={(v) => set({ phone: digits(v) })} placeholder="10 digits" keyboardType="phone-pad" maxLength={10} error={touched ? errors.phone : ''} />
      <Select label="Vendor category" value={form.category} onChange={(category) => set({ category })} options={toOptions(categories.data || [])} placeholder={categories.loading ? 'Loading categories…' : 'Select vendor category'} disabled={categories.loading} />
      {touched && errors.category ? <T v="small" color={colors.danger} style={{ marginTop: -6, marginBottom: space.md }}>{errors.category}</T> : null}
      {error ? <T v="small" color={colors.danger} style={{ marginBottom: space.md }}>{error}</T> : null}
      <Button title="Create Account" variant="maroon" onPress={submit} loading={loading} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.xl }}>
        <T v="small">Already have an account? </T>
        <T v="small" bold color={colors.maroon} onPress={() => router.replace('/login')}>Log in here</T>
      </View>
    </AuthShell>
  );
}

import { Redirect } from 'expo-router';
import { homeFor, useAuth } from '@/lib/auth';

/** Entry: sign-in, or the right screen for a signed-in vendor. */
export default function Index() {
  const { token, vendor, onboarding } = useAuth();
  if (!token) return <Redirect href="/login" />;
  return <Redirect href={homeFor(vendor, onboarding) as any} />;
}

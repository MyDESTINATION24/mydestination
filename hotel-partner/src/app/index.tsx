import { Redirect } from 'expo-router';
import { homeFor, useAuth } from '@/lib/auth';

/** Entry: website /hotel → login, or the dashboard / pending page for a signed-in partner. */
export default function Index() {
  const { token, partner } = useAuth();
  if (!token) return <Redirect href="/login" />;
  return <Redirect href={homeFor(partner) as any} />;
}

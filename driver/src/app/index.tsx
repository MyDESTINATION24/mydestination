import { Redirect } from 'expo-router';
import { homeFor, useAuth } from '@/lib/auth';

/** Entry: like the website's DriverEntryRedirect + DriverLayout approval check. */
export default function Index() {
  const { token, role, driver, approved } = useAuth();
  if (!token) return <Redirect href="/welcome" />;
  if (driver && !approved) return <Redirect href="/register/status" />;
  return <Redirect href={homeFor(role) as any} />;
}

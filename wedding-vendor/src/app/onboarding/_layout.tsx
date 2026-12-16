import { Redirect, Stack } from 'expo-router';
import { homeFor, isApproved, useAuth } from '@/lib/auth';
import { OnboardingProvider } from '@/lib/onboarding';

/** Website VendorOnboardingLayout: the steps share one draft. */
export default function OnboardingLayout() {
  const { token, vendor } = useAuth();
  if (!token) return <Redirect href="/login" />;
  if (isApproved(vendor)) return <Redirect href={homeFor(vendor) as any} />;
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </OnboardingProvider>
  );
}

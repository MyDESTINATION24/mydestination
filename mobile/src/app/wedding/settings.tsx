import { Redirect } from 'expo-router';

/** Account settings live on the main profile. */
export default function WeddingSettings() {
  return <Redirect href="/profile/edit" />;
}

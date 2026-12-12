import { Redirect } from 'expo-router';

/** Account settings live on the main profile. */
export default function WeddingAccount() {
  return <Redirect href="/profile/edit" />;
}

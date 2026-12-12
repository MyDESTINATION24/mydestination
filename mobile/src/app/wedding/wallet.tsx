import { Redirect } from 'expo-router';

/** The website's wedding wallet is the main wallet. */
export default function WeddingWallet() {
  return <Redirect href="/(tabs)/wallet" />;
}

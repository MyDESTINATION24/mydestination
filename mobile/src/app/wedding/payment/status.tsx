import { Redirect } from 'expo-router';

/** PhonePe results are checked by payment-return; land on the enquiries list. */
export default function WeddingPaymentStatus() {
  return <Redirect href="/wedding/my-enquiries" />;
}

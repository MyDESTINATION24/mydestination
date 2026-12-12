import { Redirect } from 'expo-router';

/** Tickets are a tab of the support screen. */
export default function WeddingMyTickets() {
  return <Redirect href="/wedding/support?tab=mine" />;
}

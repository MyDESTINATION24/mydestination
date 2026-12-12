import React from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Card, Header, Loading, Screen, T } from '@/components/ui';
import { colors, shortDate, space } from '@/theme';
import { req } from '@/lib/api';
import { SITE_URL } from '@/lib/config';
import { useApi } from '@/lib/useApi';

/** Website PartnerTerms / PartnerPrivacy / PartnerAbout: admin-managed copy from GET /info/partner/:slug. */
const TITLES: Record<string, string> = { terms: 'Partner Agreement', privacy: 'Privacy Policy', about: 'About My Destination Partner' };
const FALLBACK: Record<string, string> = {
  terms:
    'By listing a property on My Destination you confirm you own or are authorised to manage it, that listing details, prices and availability are accurate, and that you honour confirmed bookings. A platform commission is deducted from each booking payout. Payouts are sent to your verified bank account after admin approval.',
  privacy:
    'We use your contact, identity (Aadhaar / PAN) and bank details only to verify your partner account, list your properties and send your payouts. Guest details shared with you are for managing their stay only.',
  about:
    'My Destination Partner helps hotels, resorts, villas, hostels, PGs and homestays reach travellers. Manage properties, inventory, bookings, reviews and payouts from one app.',
};

const plain = (html: string) =>
  String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h\d|li)>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export default function LegalPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const key = String(slug || 'terms');
  const { data, loading } = useApi(async () => (await req.get(`/info/partner/${key}`).catch(() => null))?.page || null, [key]);
  const title = data?.title || TITLES[key] || 'Information';
  return (
    <>
      <Header title={title} />
      {loading ? (
        <Loading />
      ) : (
        <Screen>
          <Card>
            <T v="h3" style={{ marginBottom: space.md }}>{title}</T>
            <T style={{ lineHeight: 22 }}>{data?.content ? plain(data.content) : FALLBACK[key] || 'This page is not available yet.'}</T>
            {data?.updatedAt ? <T v="tiny" style={{ marginTop: space.lg }}>Last updated {shortDate(data.updatedAt)}</T> : null}
          </Card>
          {!data?.content ? (
            <Button title="Read the full version online" variant="ghost" textColor={colors.primary} onPress={() => Linking.openURL(`${SITE_URL}/hotel/${key}`)} style={{ marginTop: space.md }} />
          ) : null}
        </Screen>
      )}
    </>
  );
}

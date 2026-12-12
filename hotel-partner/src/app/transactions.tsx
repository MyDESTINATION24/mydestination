import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { History } from 'lucide-react-native';
import { Card, Chip, Empty, ErrorView, Header, Loading, Screen } from '@/components/ui';
import TxnRow from '@/components/TxnRow';
import { colors, space } from '@/theme';
import { req } from '@/lib/api';
import { useApi } from '@/lib/useApi';

/** Website PartnerTransactions: all wallet transactions, filtered by credit / debit. */
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'credit', label: 'Credits' },
  { id: 'debit', label: 'Debits' },
];

export default function Transactions() {
  const [filter, setFilter] = useState('all');
  const { data, loading, error, refreshing, refresh, reload } = useApi(async () => {
    const res = await req.get('/wallet/transactions', { params: { viewAs: 'partner', limit: 100, ...(filter === 'all' ? {} : { type: filter }) } });
    return (res?.transactions || []) as any[];
  }, [filter]);

  return (
    <>
      <Header title="Transactions" subtitle="Wallet history" />
      <View style={{ paddingVertical: space.md, backgroundColor: colors.card }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
          {FILTERS.map((f) => (
            <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </ScrollView>
      </View>
      {loading && !refreshing ? (
        <Loading />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <Screen refreshing={refreshing} onRefresh={refresh}>
          {data?.length ? (
            <Card padded={false}>{data.map((t, i) => <TxnRow key={t._id || i} t={t} first={i === 0} />)}</Card>
          ) : (
            <Empty title="No transactions" message="Earnings, withdrawals and top-ups show up here." icon={<History size={28} color={colors.primary} />} />
          )}
        </Screen>
      )}
    </>
  );
}

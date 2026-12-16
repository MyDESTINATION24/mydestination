import React, { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { Inbox, Search } from 'lucide-react-native';
import { Chip, Empty, ErrorView, Field, Loading } from '@/components/ui';
import LeadRow from '@/components/LeadRow';
import TopBar from '@/components/TopBar';
import { colors, space } from '@/theme';
import { fetchLeads, LEAD_FILTERS, matchesLead } from '@/lib/leads';
import { useApi } from '@/lib/useApi';
import { useFocusRefetch } from '@/lib/useFocusRefetch';

/** Website LeadsInbox: search, status filter, lead cards. */
export default function Leads() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const { data, loading, error, refreshing, refresh, reload } = useApi(fetchLeads);
  useFocusRefetch(refresh);
  const all = data || [];
  const list = all.filter((l) => (filter === 'All' || l.status === filter) && matchesLead(l, query));

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Leads Inbox" />
      {loading && !data ? (
        <Loading label="Loading leads…" />
      ) : error && !data ? (
        <ErrorView message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(l) => l._id}
          renderItem={({ item }) => <LeadRow lead={item} />}
          contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListHeaderComponent={
            <View>
              <Field value={query} onChangeText={setQuery} placeholder="Search leads…" accessibilityLabel="Search leads" left={<Search size={17} color={colors.textFaint} />} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: space.md }}>
                {LEAD_FILTERS.map((f) => {
                  const n = f === 'All' ? all.length : all.filter((l) => l.status === f).length;
                  return <Chip key={f} label={n ? `${f} (${n})` : f} active={f === filter} onPress={() => setFilter(f)} />;
                })}
              </ScrollView>
            </View>
          }
          ListEmptyComponent={
            <Empty title="No leads found" message={all.length ? 'Try another search or status.' : 'Enquiries from couples will appear here.'} icon={<Inbox size={28} color={colors.primary} />} />
          }
        />
      )}
    </View>
  );
}

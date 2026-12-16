import React, { useState } from 'react';
import { Search } from 'lucide-react-native';
import { Empty, ErrorView, Field, Header, Loading, Screen, T } from '@/components/ui';
import LeadRow from '@/components/LeadRow';
import { colors, space } from '@/theme';
import { fetchLeads, matchesLead } from '@/lib/leads';
import { useApi } from '@/lib/useApi';

/** Website GlobalSearch: leads by name, email, phone or message (2+ letters, 5 results). */
export default function SearchLeads() {
  const [query, setQuery] = useState('');
  const { data, loading, error, reload } = useApi(fetchLeads);
  const ready = query.trim().length >= 2;
  const hits = ready ? (data || []).filter((l) => matchesLead(l, query)).slice(0, 5) : [];
  return (
    <>
      <Header title="Search leads" />
      <Screen>
        <Field value={query} onChangeText={setQuery} autoFocus placeholder="Name, email or message" accessibilityLabel="Search leads" left={<Search size={17} color={colors.textFaint} />} />
        {!ready ? (
          <T v="small" center style={{ marginTop: space.lg }}>Type at least 2 letters.</T>
        ) : loading ? (
          <Loading full={false} />
        ) : error ? (
          <ErrorView message={error} onRetry={reload} />
        ) : hits.length ? (
          hits.map((l) => <LeadRow key={l._id} lead={l} />)
        ) : (
          <Empty title="No matches" message={`Nothing found for "${query.trim()}".`} />
        )}
      </Screen>
    </>
  );
}

import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ErrorView, Header, Loading } from '@/components/ui';
import VenueForm from '@/components/VenueForm';
import { useApi } from '@/lib/useApi';
import { fetchVenues } from '@/lib/venues';

/** Edit a venue. The website passes it along from the list; the API has no single-venue vendor endpoint. */
export default function EditVenue() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, reload } = useApi(async () => {
    const venue = (await fetchVenues()).find((v) => v._id === id);
    if (!venue) throw new Error('Venue not found');
    return venue;
  }, [id]);
  return (
    <>
      <Header title="Edit Venue" />
      {loading ? <Loading /> : data ? <VenueForm venue={data} onSaved={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/my-venues'))} /> : <ErrorView message={error || 'Venue not found'} onRetry={reload} />}
    </>
  );
}

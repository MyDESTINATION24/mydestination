import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import TopBar from '@/components/TopBar';
import VenueForm from '@/components/VenueForm';

/** Website /wedding/vendor/venues/add. */
export default function AddVenue() {
  const [round, setRound] = useState(0);
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Add Venue" />
      <VenueForm
        key={round}
        edges={[]}
        onSaved={() => {
          setRound((n) => n + 1); // blank form for the next venue
          router.navigate('/(tabs)/my-venues');
        }}
      />
    </View>
  );
}

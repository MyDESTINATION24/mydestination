import React from 'react';
import { View } from 'react-native';
import Plans from '@/components/Plans';
import TopBar from '@/components/TopBar';

export default function Subscription() {
  return (
    <View style={{ flex: 1 }}>
      <TopBar title="My Plan" />
      <Plans edges={[]} />
    </View>
  );
}

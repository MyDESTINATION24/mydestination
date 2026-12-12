import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { Empty, Header } from '@/components/ui';
import { colors } from '@/theme';

export default function NotFound() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Not found" />
      <Empty title="This page doesn't exist" message="It may have moved." icon={<Compass size={28} color={colors.primary} />} action="Go home" onAction={() => router.replace('/(tabs)')} />
    </View>
  );
}

import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import SuperTabBar from '@/components/home/SuperTabBar';
import { useAuth } from '@/lib/auth';

export default function TabsLayout() {
  const { token } = useAuth();
  if (!token) return <Redirect href="/login" />;
  return (
    <Tabs
      // Back retraces the tabs you opened (Wallet -> Profile -> Home); Home itself exits (lib/backButton).
      backBehavior="history"
      tabBar={(props) => <SuperTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      {/* Website bar: Home · Hotels · Taxi · Wedding · Profile (see SuperTabBar). Bookings and Wallet open from Profile. */}
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

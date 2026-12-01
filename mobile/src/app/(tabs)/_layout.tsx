import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import SuperTabBar from '@/components/home/SuperTabBar';
import { useAuth } from '@/lib/auth';

export default function TabsLayout() {
  const { token } = useAuth();
  if (!token) return <Redirect href="/login" />;
  return (
    <Tabs
      // Back from Bookings / Wallet / Profile returns to Home, not out of the app.
      backBehavior="initialRoute"
      tabBar={(props) => <SuperTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      {/* Website bar: Home · Hotels · Taxi · Wedding · Profile (see SuperTabBar). Bookings and Wallet open from Profile. */}
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="bookings" options={{ title: 'Bookings', href: null }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', href: null }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

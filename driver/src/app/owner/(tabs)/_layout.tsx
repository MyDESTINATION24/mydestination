import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Bus, Car, Home, User, Users } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';
import { useBusEnabled } from '@/lib/owner';

/** Owner portal tabs (website DriverBottomNav for owners): Dashboard · Drivers · Vehicle · Bus · Account. */
export default function OwnerTabs() {
  const { token, role, driver, approved } = useAuth();
  const bus = useBusEnabled();
  if (!token) return <Redirect href="/welcome" />;
  if (role !== 'owner') return <Redirect href="/" />;
  if (driver && !approved) return <Redirect href="/register/status" />;
  const items: TabItem[] = [
    { name: 'index', label: 'Dashboard', Icon: Home },
    { name: 'drivers', label: 'Drivers', Icon: Users },
    { name: 'vehicles', label: 'Vehicle', Icon: Car },
    ...(bus ? [{ name: 'bus', label: 'Bus', Icon: Bus }] : []),
    { name: 'account', label: 'Account', Icon: User },
  ];
  return (
    <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={items} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="drivers" />
      <Tabs.Screen name="vehicles" />
      <Tabs.Screen name="bus" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}

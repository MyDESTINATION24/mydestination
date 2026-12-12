import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Building2, CarFront, ClipboardList, UserRound, Users } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';

/** Service center portal (website ServiceCenterDashboard tabs). Staff accounts don't see Team/Fleet. */
export default function ServiceCenterTabs() {
  const { token, role } = useAuth();
  if (!token) return <Redirect href="/welcome" />;
  if (role !== 'service_center' && role !== 'service_center_staff') return <Redirect href="/" />;
  const staff = role === 'service_center_staff';
  const items: TabItem[] = [
    { name: 'index', label: 'Home', Icon: Building2 },
    { name: 'bookings', label: 'Jobs', Icon: ClipboardList },
    ...(staff
      ? []
      : [
          { name: 'staff', label: 'Team', Icon: Users },
          { name: 'vehicles', label: 'Fleet', Icon: CarFront },
        ]),
    { name: 'profile', label: 'Me', Icon: UserRound },
  ];
  return (
    <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={items} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bookings" />
      <Tabs.Screen name="staff" />
      <Tabs.Screen name="vehicles" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

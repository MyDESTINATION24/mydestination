import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Bus, CalendarDays, ClipboardList, LayoutDashboard } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';
import { BusDeskProvider } from '@/lib/busDesk';

const ITEMS: TabItem[] = [
  { name: 'index', label: 'Home', Icon: LayoutDashboard },
  { name: 'schedule', label: 'Schedule', Icon: CalendarDays },
  { name: 'desk', label: 'Desk', Icon: Bus },
  { name: 'bookings', label: 'Bookings', Icon: ClipboardList },
];

/** Bus driver console tabs (website BusDriverBottomNav). Logout lives on Home. */
export default function BusTabs() {
  const { token, role, driver, approved } = useAuth();
  if (!token) return <Redirect href="/welcome" />;
  if (role !== 'bus_driver') return <Redirect href="/" />;
  if (driver && !approved) return <Redirect href="/register/status" />;
  return (
    <BusDeskProvider>
      <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={ITEMS} />}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="schedule" />
        <Tabs.Screen name="desk" />
        <Tabs.Screen name="bookings" />
      </Tabs>
    </BusDeskProvider>
  );
}

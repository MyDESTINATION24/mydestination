import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Briefcase, Building, CalendarDays, LayoutDashboard, UserCircle } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';

/** Website PartnerBottomNavbar: Dashboard · Properties · Bookings · Inventory · Profile. */
const ITEMS: TabItem[] = [
  { name: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { name: 'properties', label: 'Properties', Icon: Building },
  { name: 'bookings', label: 'Bookings', Icon: Briefcase },
  { name: 'inventory', label: 'Inventory', Icon: CalendarDays },
  { name: 'profile', label: 'Profile', Icon: UserCircle },
];

export default function PartnerTabs() {
  const { token, approved } = useAuth();
  if (!token) return <Redirect href="/login" />;
  // Website PartnerProtectedRoute: anything but 'approved' waits on the pending page.
  if (!approved) return <Redirect href="/pending" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={ITEMS} />}>
      {ITEMS.map((i) => (
        <Tabs.Screen key={i.name} name={i.name} />
      ))}
    </Tabs>
  );
}

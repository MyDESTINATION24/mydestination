import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Building2, CreditCard, LayoutDashboard, MessageSquare, PlusCircle, Settings, Star, UserCircle, Wallet } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import { approvalOf, hasPlan, isApproved, isVenueManager, useAuth } from '@/lib/auth';

/** Website VendorBottomNavbar, in its order; the venue entries are for Venue Managers. */
const ITEMS: (TabItem & { venueOnly?: boolean })[] = [
  { name: 'dashboard', label: 'Home', Icon: LayoutDashboard },
  { name: 'leads', label: 'Leads', Icon: MessageSquare },
  { name: 'add-venue', label: 'Add Venue', Icon: PlusCircle, venueOnly: true },
  { name: 'my-venues', label: 'My Venues', Icon: Building2, venueOnly: true },
  { name: 'reviews', label: 'Love', Icon: Star },
  { name: 'subscription', label: 'Plan', Icon: CreditCard },
  { name: 'wallet', label: 'Wallet', Icon: Wallet },
  { name: 'profile', label: 'Profile', Icon: UserCircle },
  { name: 'settings', label: 'Admin', Icon: Settings },
];

export default function WorkspaceTabs() {
  const { token, vendor } = useAuth();
  if (!token) return <Redirect href="/login" />;
  if (approvalOf(vendor) === 'rejected') return <Redirect href="/pending" />;
  if (isApproved(vendor) && !hasPlan(vendor)) return <Redirect href="/subscribe" />;
  const items = ITEMS.filter((i) => !i.venueOnly || isVenueManager(vendor));
  return (
    <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={items} />}>
      {ITEMS.map((i) => (
        <Tabs.Screen key={i.name} name={i.name} />
      ))}
    </Tabs>
  );
}

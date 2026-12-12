import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { History, Home, IndianRupee, Trophy, User } from 'lucide-react-native';
import TabBar, { TabItem } from '@/components/TabBar';
import IncomingRequest from '@/components/IncomingRequest';
import LowBalanceModal from '@/components/LowBalanceModal';
import { DutyProvider, useDuty } from '@/lib/duty';
import { useAuth } from '@/lib/auth';

const ITEMS: TabItem[] = [
  { name: 'home', label: 'Home', Icon: Home },
  { name: 'history', label: 'History', Icon: History },
  { name: 'wallet', label: 'Wallet', Icon: IndianRupee },
  { name: 'incentives', label: 'Milestone', Icon: Trophy },
  { name: 'profile', label: 'Accounts', Icon: User },
];

function Overlays() {
  const d = useDuty();
  return (
    <>
      <IncomingRequest request={d.request} accepting={d.accepting} onAccept={d.accept} onDecline={d.decline} onBid={d.submitBid} />
      <LowBalanceModal visible={d.lowBalanceOpen} alert={d.alert} onClose={() => d.setLowBalanceOpen(false)} />
    </>
  );
}

/** Cab driver tabs (website DriverBottomNav): Home · History · Wallet · Milestone · Accounts. */
export default function DriverTabs() {
  const { token, driver, approved } = useAuth();
  if (!token) return <Redirect href="/welcome" />;
  if (driver && !approved) return <Redirect href="/register/status" />;
  return (
    <DutyProvider>
      <Tabs screenOptions={{ headerShown: false }} backBehavior="initialRoute" tabBar={(p) => <TabBar {...p} items={ITEMS} />}>
        <Tabs.Screen name="home" />
        <Tabs.Screen name="history" />
        <Tabs.Screen name="wallet" />
        <Tabs.Screen name="incentives" />
        <Tabs.Screen name="profile" />
      </Tabs>
      <Overlays />
    </DutyProvider>
  );
}

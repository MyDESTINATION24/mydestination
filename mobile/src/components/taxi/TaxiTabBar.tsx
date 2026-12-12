import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusFront, Clock, Home, LayoutGrid, Map, User } from 'lucide-react-native';
import { T } from '../ui';

/**
 * The website's taxi bottom bar (taxi/user/components/BottomNavbar.jsx):
 * Services · Ride · Rides · Bus · Support · Profile, yellow active tab.
 * Shown on the taxi section's main pages; the app's main bar is hidden there, as on the site.
 */
export type TaxiTab = 'Services' | 'Ride' | 'Rides' | 'Bus' | 'Support' | 'Profile' | null;

const ITEMS: { label: Exclude<TaxiTab, null>; Icon: typeof Home; to: string }[] = [
  { label: 'Services', Icon: LayoutGrid, to: '/(tabs)' },
  { label: 'Ride', Icon: Home, to: '/taxi' },
  { label: 'Rides', Icon: Clock, to: '/taxi/activity' },
  { label: 'Bus', Icon: BusFront, to: '/taxi/bus' },
  { label: 'Support', Icon: Map, to: '/taxi/support' },
  { label: 'Profile', Icon: User, to: '/(tabs)/profile' },
];

const ACTIVE_BG = 'rgba(250, 204, 21, 0.2)'; // yellow-400/20
const ACTIVE_FG = '#CA8A04'; // yellow-600
const IDLE = '#94A3B8'; // slate-400

export default function TaxiTabBar({ active }: { active: TaxiTab }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const go = (to: string) => {
    if (to === '/taxi') return router.dismissTo('/taxi'); // back to the taxi home already open
    if (to.startsWith('/(tabs)')) {
      // Leave the taxi section: back to the main tabs, then the tab itself.
      if (router.canDismiss()) router.dismissAll();
      return router.navigate(to as any);
    }
    // Rides / Bus / Support: open over taxi home; between them, swap instead of stacking.
    if (pathname === '/taxi') return router.push(to as any);
    return router.dismissTo(to as any);
  };
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      {ITEMS.map(({ label, Icon, to }) => {
        const on = label === active;
        return (
          <Pressable
            key={label}
            onPress={() => {
              if (on) return;
              go(to);
            }}
            style={({ pressed }) => [styles.item, pressed && !on && { opacity: 0.6 }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={label}
          >
            <View style={[styles.icon, on && { backgroundColor: ACTIVE_BG }]}>
              <Icon size={21} color={on ? ACTIVE_FG : IDLE} strokeWidth={on ? 2.5 : 1.8} />
            </View>
            <T style={[styles.label, { color: on ? ACTIVE_FG : IDLE }]}>{label.toUpperCase()}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 6,
    paddingHorizontal: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -6 },
    elevation: 10,
  },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  icon: { width: 46, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
});

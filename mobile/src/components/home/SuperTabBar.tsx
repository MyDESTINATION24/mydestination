import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, Car, Heart, Home, User } from 'lucide-react-native';
import { T } from '@/components/ui';
import { useSiteTheme } from '@/lib/siteTheme';

/**
 * The website's phone bottom bar on the home page (components/ui/BottomNavbar.jsx,
 * superAppNavItems): Home · Hotels · Taxi · Wedding · Profile. Home and Profile
 * are tabs here; Hotels, Taxi and Wedding open their own sections, as on the site.
 */
const ITEMS = [
  { name: 'Home', Icon: Home, tab: 'index' },
  { name: 'Hotels', Icon: Building2, path: '/hotels' },
  { name: 'Taxi', Icon: Car, path: '/taxi' },
  { name: 'Wedding', Icon: Heart, path: '/wedding' },
  { name: 'Profile', Icon: User, tab: 'profile' },
] as const;

type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const IDLE = '#94A3B8'; // slate-400

export type TabName = (typeof ITEMS)[number]['name'];

/** Used by the tab navigator (Home, Profile). */
export default function SuperTabBar({ state }: BottomTabBarProps) {
  const current = state.routes[state.index]?.name;
  // Bookings and Wallet live under Profile on the website.
  return <AppTabBar active={current === 'index' ? 'Home' : 'Profile'} />;
}

/**
 * The same bar on the Hotels, Taxi and Wedding landing screens, which sit on
 * top of the tabs, so it doesn't vanish when you open a section.
 */
export function AppTabBar({ active: activeName }: { active: TabName }) {
  const insets = useSafeAreaInsets();
  const site = useSiteTheme();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 4) }]}>
      {ITEMS.map((item) => {
        const active = item.name === activeName;
        const onPress = () => {
          if (active) return;
          // navigate (not push) goes back to the screen if it's already open, so hopping between sections doesn't pile up screens
          if ('path' in item) return router.navigate(item.path as any);
          router.navigate(item.tab === 'index' ? '/(tabs)' : '/(tabs)/profile');
        };
        return (
          <Pressable
            key={item.name}
            onPress={onPress}
            style={[styles.item, active && { transform: [{ scale: 1.05 }] }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.name}
          >
            <View style={[styles.iconBox, { borderRadius: Math.min(site.iconRadius, 18) }]}>
              {active ? <LinearGradient colors={site.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: Math.min(site.iconRadius, 18) }]} /> : null}
              <item.Icon size={22} color={active ? '#1A261A' : IDLE} strokeWidth={active ? 2.5 : 1.8} />
            </View>
            <T style={[styles.label, { color: active ? site.surface : IDLE }]}>{item.name.toUpperCase()}</T>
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
    paddingHorizontal: 4,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
  item: { minWidth: 64, alignItems: 'center', gap: 2, paddingVertical: 2 },
  iconBox: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1.08 },
});

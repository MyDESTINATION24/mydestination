import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, Tabs, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, Car, Heart, Home, User } from 'lucide-react-native';
import { T } from '@/components/ui';
import { colors } from '@/theme';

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

const IDLE = colors.textMuted;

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
  const pathname = usePathname();
  // On the Home/Profile/Bookings/Wallet tabs a section opens on top; inside a section it swaps.
  const onTab = ['/', '/profile', '/bookings', '/wallet'].includes(pathname);

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 4) }]}>
      {ITEMS.map((item) => {
        const active = item.name === activeName;
        const onPress = () => {
          if (active) return;
          // Sections (Hotels/Taxi/Wedding): go back to the one already open, or swap to it, so taps don't stack screens.
          if ('path' in item) return onTab ? router.push(item.path as any) : router.dismissTo(item.path as any);
          // Home/Profile are tabs at the bottom of the stack.
          if (router.canDismiss()) router.dismissAll();
          router.navigate(item.tab === 'index' ? '/(tabs)' : '/(tabs)/profile');
        };
        return (
          <Pressable
            key={item.name}
            onPress={onPress}
            style={({ pressed }) => [styles.item, pressed && !active && { opacity: 0.6 }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.name}
          >
            <View style={[styles.iconBox, active && styles.iconBoxActive]}>
              <item.Icon size={21} color={active ? colors.primary : IDLE} strokeWidth={active ? 2.4 : 1.8} />
            </View>
            <T style={[styles.label, { color: active ? colors.primary : IDLE }]}>{item.name}</T>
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
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    paddingHorizontal: 4,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
  item: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 3 },
  iconBox: { width: '82%', maxWidth: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconBoxActive: { backgroundColor: colors.primarySoft },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
});

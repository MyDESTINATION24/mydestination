import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T } from './ui';
import { colors } from '@/theme';

export type TabItem = { name: string; label: string; Icon: any };

/** Bottom bar like the website's VendorBottomNavbar: every section as a small icon, rose when active. */
export default function TabBar({ state, emitter, navigateToTab, items }: { state: any; emitter: any; navigateToTab: (routeKey: string) => void; items: TabItem[] }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {items.map((item) => {
        const index = state.routes.findIndex((r: any) => r.name === item.name);
        if (index < 0) return null;
        const focused = state.index === index;
        const route = state.routes[index];
        return (
          <Pressable
            key={item.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.item}
          >
            <View style={[styles.icon, focused && { backgroundColor: colors.primarySoft }]}>
              <item.Icon size={18} strokeWidth={focused ? 2.5 : 1.7} color={focused ? colors.primary : colors.textMuted} />
            </View>
            <T lines={1} style={styles.label} color={focused ? colors.primary : colors.textMuted}>
              {item.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontSize: 8.5, fontFamily: 'Inter_800ExtraBold', textTransform: 'uppercase', letterSpacing: -0.2 },
  icon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

import React, { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BadgePercent, Bell, Car, ChevronRight, FileText, Gift, HelpCircle, History, LogOut, Route, Shield, Star, Trash2, User, UserPlus, Wallet } from 'lucide-react-native';
import { Img, Screen, T } from './ui';
import { colors, radius, shadow, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { currentCoords } from '@/lib/location';
import { disconnectSocket } from '@/lib/socket';

type Item = { id: string; label: string; sub?: string; Icon: any; path?: string; toggle?: boolean; danger?: boolean };

/** Website DriverProfile (shared by cab drivers and owners): profile card, menu, route booking, logout. */
export default function AccountScreen({ owner = false }: { owner?: boolean }) {
  const { driver, setDriver, signOut, refreshMe } = useAuth();
  const [busy, setBusy] = useState(false);
  const route = driver?.routeBooking || {};
  const routeOn = Boolean(route.enabled && Array.isArray(route.coordinates));

  const toggleRoute = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let routeBooking: any = { enabled: false };
      if (!routeOn) {
        const c = await currentCoords();
        routeBooking = { enabled: true, coordinates: c, label: `${c[1].toFixed(4)}, ${c[0].toFixed(4)}` };
      }
      const d = unwrap(await req.patch('/drivers/me', { routeBooking }));
      setDriver({ ...(driver || {}), ...(d || {}), routeBooking: d?.routeBooking || routeBooking });
    } catch (e) {
      Alert.alert('Route booking', errorMessage(e, 'Could not update route booking.'));
    } finally {
      setBusy(false);
    }
  };

  const items: Item[] = owner
    ? [
        { id: 'fleet', label: 'Manage Fleet', Icon: Car, path: '/owner/vehicles' },
        { id: 'drivers', label: 'Manage Drivers', Icon: UserPlus, path: '/owner/drivers' },
        { id: 'personal', label: 'Personal Information', sub: driver?.phone, Icon: User, path: '/settings/edit-profile' },
        { id: 'wallet', label: 'Wallet', Icon: Wallet, path: '/settings/wallet' },
        { id: 'docs', label: 'Documents', Icon: FileText, path: '/settings/documents' },
        { id: 'notifications', label: 'Notifications', Icon: Bell, path: '/settings/notifications' },
        { id: 'refer', label: 'Refer & Earn', Icon: Gift, path: '/settings/referral' },
        { id: 'payout', label: 'Payout Methods', Icon: Wallet, path: '/settings/payout-methods' },
        { id: 'sos', label: 'Emergency SOS', Icon: Shield, path: '/settings/security' },
        { id: 'help', label: 'Help & Support', Icon: HelpCircle, path: '/settings/support' },
        { id: 'delete', label: 'Delete Account', Icon: Trash2, path: '/settings/delete-account', danger: true },
      ]
    : [
        { id: 'personal', label: 'Personal Information', sub: driver?.phone, Icon: User, path: '/settings/edit-profile' },
        { id: 'vehicle', label: 'My Vehicle', Icon: Car, path: '/settings/vehicle' },
        { id: 'docs', label: 'Documents', Icon: FileText, path: '/settings/documents' },
        { id: 'history', label: 'Ride History', Icon: History, path: '/(driver)/history' },
        { id: 'notifications', label: 'Notifications', Icon: Bell, path: '/settings/notifications' },
        { id: 'refer', label: 'Refer & Earn', Icon: Gift, path: '/settings/referral' },
        { id: 'incentives', label: 'Incentives', Icon: BadgePercent, path: '/(driver)/incentives' },
        { id: 'payout', label: 'Payout Methods', Icon: Wallet, path: '/settings/payout-methods' },
        { id: 'sos', label: 'Emergency SOS', Icon: Shield, path: '/settings/security' },
        { id: 'route', label: 'My Route Booking', sub: routeOn ? route.label || 'On' : 'Only get rides near a saved point', Icon: Route, toggle: true },
        { id: 'help', label: 'Help & Support', Icon: HelpCircle, path: '/settings/support' },
        { id: 'delete', label: 'Delete Account', Icon: Trash2, path: '/settings/delete-account', danger: true },
      ];

  const vehicle = [driver?.vehicleMake || driver?.vehicle?.make, driver?.vehicleModel || driver?.vehicle?.model].filter(Boolean).join(' ');
  const plate = driver?.vehicleNumber || driver?.vehicle?.number || '';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen edges={[]} onRefresh={() => refreshMe()} refreshing={false} contentStyle={{ padding: space.lg, gap: space.md }}>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md, ...shadow }}>
          <Img uri={driver?.profileImage || driver?.image || driver?.selfie} style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: colors.accent }} />
          <View style={{ flex: 1 }}>
            <T v="h3" color={colors.white}>
              {driver?.name || driver?.fullName || (owner ? 'Owner' : 'Driver')}
            </T>
            <T v="small" color="#CBD5E1">
              +91 {driver?.phone || ''}
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Star size={14} color={colors.accent} fill={colors.accent} />
              <T v="tiny" bold color={colors.accent}>
                {Number(driver?.rating || 0) ? Number(driver.rating).toFixed(1) : 'New'}
              </T>
              {!owner && (vehicle || plate) ? (
                <T v="tiny" color="#CBD5E1">
                  {' '}
                  · {[vehicle, plate].filter(Boolean).join(' · ')}
                </T>
              ) : null}
            </View>
          </View>
        </View>

        <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
          {items.map((it, i) => (
            <Pressable
              key={it.id}
              onPress={() => (it.toggle ? toggleRoute() : it.path ? router.push(it.path as any) : null)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                padding: space.md,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.border,
                backgroundColor: pressed ? colors.bg : colors.card,
              })}
            >
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: it.danger ? colors.dangerSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <it.Icon size={18} color={it.danger ? colors.danger : colors.text} />
              </View>
              <View style={{ flex: 1 }}>
                <T bold color={it.danger ? colors.danger : colors.text}>
                  {it.label}
                </T>
                {it.sub ? (
                  <T v="tiny" lines={1}>
                    {it.sub}
                  </T>
                ) : null}
              </View>
              {it.toggle ? <Switch value={routeOn} onValueChange={toggleRoute} disabled={busy} /> : <ChevronRight size={18} color={colors.textFaint} />}
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() =>
            Alert.alert('Log out?', 'You will stop receiving ride requests on this phone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Log out',
                style: 'destructive',
                onPress: async () => {
                  await req.patch('/drivers/offline').catch(() => null);
                  disconnectSocket();
                  await signOut();
                  router.replace('/welcome');
                },
              },
            ])
          }
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: space.lg }}
        >
          <LogOut size={18} color={colors.danger} />
          <T bold color={colors.danger}>
            Log out
          </T>
        </Pressable>
      </Screen>
    </SafeAreaView>
  );
}

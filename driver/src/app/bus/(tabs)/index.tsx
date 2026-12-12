import React from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Bus, LogOut, MapPin } from 'lucide-react-native';
import { Button, Card, Empty, Loading, SectionTitle, T } from '@/components/ui';
import { colors, radius, rupees, space } from '@/theme';
import { useAuth } from '@/lib/auth';
import { countSeats, useBusDesk } from '@/lib/busDesk';

/** Website BusDriverHome "overview": assigned coach, route stops and today's run. */
export default function BusHome() {
  const { signOut } = useAuth();
  const { profile, bus, schedules, scheduleId, date, layout, bookings, loading, deskLoading, refresh } = useBusDesk();
  if (loading) return <Loading />;

  const logout = () =>
    Alert.alert('Log out?', 'Do you want to log out and leave the bus driver console?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/welcome');
        },
      },
    ]);

  const schedule = schedules.find((s) => s.id === scheduleId);
  const total = countSeats(layout?.blueprint || bus?.blueprint);
  const available = Number(layout?.availableSeats ?? 0);
  const stops: any[] = Array.isArray(bus?.route?.stops) ? bus.route.stops : [];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={deskLoading} onRefresh={refresh} tintColor={colors.primary} />}>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T v="tiny" bold color={colors.accent} style={{ flex: 1 }}>
              BUS DRIVER CONSOLE
            </T>
            <Pressable onPress={logout} hitSlop={10} accessibilityLabel="Log out">
              <LogOut size={18} color="#94A3B8" />
            </Pressable>
          </View>
          <T v="h1" color={colors.white}>
            {profile?.name || 'Driver'}
          </T>
          <T v="small" color="#94A3B8">
            {bus ? `${bus.busName} • ${bus.registrationNumber || ''}` : 'No coach assigned yet'}
          </T>
        </View>

        {!bus ? (
          <Empty title="No bus assigned" message="Your operator hasn't assigned a coach to you yet. Pull to refresh once they do." icon={<Bus size={28} color={colors.textFaint} />} />
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              {[
                ['Seat fare', rupees(bus.seatPrice)],
                ['Available', `${available}/${total}`],
                ['Booked', String(Math.max(0, total - available))],
              ].map(([l, v]) => (
                <Card key={l} style={{ flex: 1, alignItems: 'center' }}>
                  <T v="h3">{v}</T>
                  <T v="tiny">{l}</T>
                </Card>
              ))}
            </View>
            <Card>
              <SectionTitle title="Next run" />
              <T bold style={{ marginTop: 6 }}>
                {schedule ? `${schedule.label || 'Run'} • ${schedule.departureTime} → ${schedule.arrivalTime}` : 'No schedule yet'}
              </T>
              <T v="small">
                {new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })} • {bookings.length} bookings
              </T>
              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                <Button small title="Open desk" style={{ flex: 1 }} onPress={() => router.push('/bus/desk')} />
                <Button small variant="outline" title="Bookings" style={{ flex: 1 }} onPress={() => router.push('/bus/bookings')} />
              </View>
            </Card>
            <Card>
              <SectionTitle title={`${bus.route?.originCity || 'Origin'} → ${bus.route?.destinationCity || 'Destination'}`} />
              {stops.length === 0 ? <T v="small">No stops configured.</T> : null}
              {stops.map((s: any, i: number) => (
                <View key={String(s.id || i)} style={{ flexDirection: 'row', gap: space.sm, paddingVertical: 6 }}>
                  <MapPin size={16} color={s.stopType === 'drop' ? colors.danger : s.stopType === 'both' ? colors.info : colors.success} />
                  <View style={{ flex: 1 }}>
                    <T bold>{s.pointName || s.city}</T>
                    <T v="tiny">
                      {s.city} • {s.stopType}
                      {s.time ? ` • ${s.time}` : ''}
                    </T>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

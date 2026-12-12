import React, { useState } from 'react';
import { FlatList, Pressable } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, BedDouble, Car, Heart } from 'lucide-react-native';
import HotelBookingCard from '@/components/HotelBookingCard';
import SegmentTabs from '@/components/SegmentTabs';
import { Empty, ErrorView, Loading, Row, T, Chip } from '@/components/ui';
import { hotelApi } from '@/lib/hotelApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

type Section = 'stays' | 'rides' | 'weddings';
type StayTab = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export default function Bookings() {
  const [section, setSection] = useState<Section>('stays');
  const [tab, setTab] = useState<StayTab>('upcoming');
  const stays = useApi(() => hotelApi.myBookings(tab), [tab], { enabled: section === 'stays' });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Row gap={12} style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
        <Pressable onPress={() => router.navigate('/(tabs)/profile')} hitSlop={12} accessibilityLabel="Back">
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <T v="h1">My bookings</T>
      </Row>
      <Row style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
        <Chip label="Stays" active={section === 'stays'} onPress={() => setSection('stays')} icon={<BedDouble size={14} color={section === 'stays' ? colors.white : colors.primary} />} />
        <Chip label="Rides & trips" active={section === 'rides'} onPress={() => router.push('/taxi/activity')} icon={<Car size={14} color={colors.primary} />} />
        <Chip label="Weddings" active={section === 'weddings'} onPress={() => router.push('/wedding/bookings')} icon={<Heart size={14} color={colors.primary} />} />
      </Row>
      <SegmentTabs<StayTab>
        tabs={[
          { id: 'upcoming', label: 'Upcoming' },
          { id: 'ongoing', label: 'Ongoing' },
          { id: 'completed', label: 'Completed' },
          { id: 'cancelled', label: 'Cancelled' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {stays.loading && !stays.data ? (
        <Loading />
      ) : stays.error ? (
        <ErrorView message={stays.error} onRetry={stays.reload} />
      ) : (
        <FlatList
          data={stays.data || []}
          keyExtractor={(b: any) => b._id}
          contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 40 }}
          refreshing={stays.refreshing}
          onRefresh={stays.refresh}
          renderItem={({ item }) => <HotelBookingCard booking={item} />}
          ListEmptyComponent={
            <Empty
              title={`No ${tab} stays`}
              message={tab === 'upcoming' ? 'Your next trip starts with a great stay.' : undefined}
              action={tab === 'upcoming' ? 'Find a stay' : undefined}
              onAction={() => router.push('/hotels')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

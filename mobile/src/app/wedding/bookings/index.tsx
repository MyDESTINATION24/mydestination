import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Calendar, ChevronRight, MapPin, Users } from 'lucide-react-native';
import { Badge, Card, Empty, ErrorView, Header, Img, Loading, Row, T } from '@/components/ui';
import { SignInPrompt, W, bookingTone, bookingView } from '@/components/wedding/kit';
import { useAuth } from '@/lib/auth';
import { prettyDate } from '@/lib/hotelPricing';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, space } from '@/theme';

export default function WeddingBookings() {
  const { token } = useAuth();
  const bookings = useApi(() => wedding.myEnquiries(), [token], { enabled: !!token });
  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="My wedding bookings" subtitle="Your wedding celebrations" />
      {!token ? (
        <SignInPrompt what="your bookings" />
      ) : bookings.loading ? (
        <Loading label="Loading your bookings..." />
      ) : bookings.error ? (
        <ErrorView message={bookings.error} onRetry={bookings.reload} />
      ) : (
        <FlatList
          data={bookings.data || []}
          keyExtractor={(b) => String(b._id)}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={bookings.refreshing}
          onRefresh={bookings.refresh}
          renderItem={({ item: b }) => {
            const v = bookingView(b);
            return (
              <Card padded={false} style={{ overflow: 'hidden' }} onPress={() => router.push(`/wedding/bookings/${b._id}`)}>
                <View style={{ height: 130 }}>
                  <Img uri={v.image} style={StyleSheet.absoluteFill} />
                  <View style={{ position: 'absolute', top: 10, left: 10 }}>
                    <Badge label={b.status || 'Pending'} tone={bookingTone(b.status)} />
                  </View>
                </View>
                <View style={{ padding: space.md, gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, paddingRight: space.sm }}>
                      <Row gap={4}>
                        <MapPin size={12} color={W.primary} />
                        <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                          {b.destination || 'Destination TBD'}
                        </T>
                      </Row>
                      <T v="h3" lines={1}>
                        {v.title}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="tiny">Total budget</T>
                      <T bold color={W.primary}>
                        {v.amount}
                      </T>
                    </View>
                  </Row>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row gap={12}>
                      <Row gap={4}>
                        <Calendar size={13} color={colors.textFaint} />
                        <T v="small">{prettyDate(b.weddingDate) || b.weddingDate || 'Flexible'}</T>
                      </Row>
                      <Row gap={4}>
                        <Users size={13} color={colors.textFaint} />
                        <T v="small" lines={1}>
                          {v.contact}
                        </T>
                      </Row>
                    </Row>
                    <ChevronRight size={18} color={colors.textFaint} />
                  </Row>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <Empty title="No bookings yet" message="You haven't made any bookings or enquiries yet." action="Start planning now" onAction={() => router.push('/wedding')} />
          }
        />
      )}
    </View>
  );
}

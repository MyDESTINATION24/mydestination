import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bus, Car, Clock, KeyRound, Mountain, Package, Plane, Users } from 'lucide-react-native';
import SegmentTabs from '@/components/SegmentTabs';
import { Badge, Card, Empty, ErrorView, Header, Loading, Row, statusTone, T } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { ActivityItem, detailRoute, fromAirway, fromBus, fromPooling, fromRental, fromRide, fromTour, Tab, TABS } from '@/lib/taxi/activity';
import { listOf, taxi } from '@/lib/taxi/api';
import { colors, rupees, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';

const ICON: Record<ActivityItem['type'], any> = { ride: Car, parcel: Package, bus: Bus, pooling: Users, rental: KeyRound, airways: Plane, tours: Mountain };
const LIMIT = 50;

async function load(tab: Tab): Promise<ActivityItem[]> {
  const rides = (category?: string) => taxi.rides({ limit: LIMIT, page: 1, ...(category ? { category } : {}) }).then((d) => listOf(d, 'results', 'rides').map(fromRide));
  const rental = () => taxi.myRentalBookings({ limit: LIMIT, page: 1 }).then((d) => listOf(d, 'results', 'bookings').map(fromRental));
  const bus = () => taxi.myBusBookings({ limit: LIMIT, page: 1 }).then((d) => listOf(d, 'results', 'bookings').map(fromBus));
  const pooling = () => taxi.myPoolingBookings().then((d) => listOf(d, 'bookings', 'results').map(fromPooling));
  const airways = () => taxi.airwayBookings({ limit: LIMIT, page: 1 }).then((d) => listOf(d, 'results', 'bookings').map(fromAirway));
  const tours = () => taxi.myTourBookings().then((d) => listOf(d, 'results', 'bookings').map(fromTour));
  const safe = (p: Promise<ActivityItem[]>) => p.catch(() => [] as ActivityItem[]);
  let items: ActivityItem[] = [];
  switch (tab) {
    case 'Rides':
      items = await rides('rides');
      break;
    case 'Parcels':
      items = await rides('parcels');
      break;
    case 'Outstation':
      items = await rides('outstation');
      break;
    case 'Scheduled':
      items = await rides('scheduled');
      break;
    case 'Rental':
      items = await rental();
      break;
    case 'Bus':
      items = await bus();
      break;
    case 'Pooling':
      items = await pooling();
      break;
    case 'Airways':
      items = await airways();
      break;
    case 'Tours':
      items = await tours();
      break;
    default:
      items = (await Promise.all([safe(rides()), safe(rental()), safe(bus()), safe(pooling()), safe(airways()), safe(tours())])).flat();
  }
  return items.filter((i) => i.id).sort((a, b) => b.sort - a.sort);
}

export default function Activity() {
  const [tab, setTab] = useState<Tab>('All');
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchTab = useCallback(async (t: Tab, mode: 'load' | 'refresh' = 'load') => {
    if (mode === 'load') setItems(null);
    else setRefreshing(true);
    setError('');
    try {
      setItems(await load(t));
    } catch (e) {
      setError(errorMessage(e, 'Could not load your trips'));
      setItems([]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchTab(tab);
    }, [fetchTab, tab]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="My rides & trips" right={<Clock size={20} color={colors.textMuted} />} />
      <View>
        <SegmentTabs<Tab> scroll tabs={TABS.map((t) => ({ id: t, label: t }))} value={tab} onChange={setTab} />
      </View>
      {items === null ? (
        <Loading />
      ) : error ? (
        <ErrorView message={error} onRetry={() => fetchTab(tab)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => `${i.type}-${i.id}`}
          contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
          refreshing={refreshing}
          onRefresh={() => fetchTab(tab, 'refresh')}
          renderItem={({ item }) => {
            const Icon = ICON[item.type];
            return (
              <Card onPress={() => router.push(detailRoute(item) as any)}>
                <Row gap={12} style={{ alignItems: 'flex-start' }}>
                  <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T bold lines={1} style={{ flex: 1 }}>
                        {item.title}
                      </T>
                      <T bold>{rupees(item.price)}</T>
                    </Row>
                    <T v="small" lines={2}>
                      {item.address}
                    </T>
                    <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                      <T v="tiny">{item.when}</T>
                      <Badge label={item.status} tone={statusTone(item.status)} />
                    </Row>
                  </View>
                </Row>
              </Card>
            );
          }}
          ListEmptyComponent={<Empty title={`No ${tab === 'All' ? '' : `${tab.toLowerCase()} `}trips yet`} message="Your bookings will show up here." action="Book a ride" onAction={() => router.replace('/taxi')} />}
        />
      )}
      <TaxiTabBar active={"Rides"} />
    </View>
  );
}

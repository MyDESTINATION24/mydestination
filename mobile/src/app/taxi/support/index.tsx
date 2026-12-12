import React, { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LifeBuoy, Plus, X } from 'lucide-react-native';
import SegmentTabs from '@/components/SegmentTabs';
import { Badge, Button, Card, Chip, Empty, Field, Header, Loading, Row, statusTone, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { errorMessage } from '@/lib/api';
import { listOf, taxi } from '@/lib/taxi/api';
import { colors, space } from '@/theme';
import TaxiTabBar from '@/components/taxi/TaxiTabBar';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

type Tab = 'All' | 'Open' | 'Closed';

export default function SupportTickets() {
  const params = useLocalSearchParams<{ rideId?: string }>();
  const toast = useToast();
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [titles, setTitles] = useState<any[]>([]);
  const [tab, setTab] = useState<Tab>('All');
  const [open, setOpen] = useState(Boolean(params.rideId));
  const [titleId, setTitleId] = useState('');
  const [custom, setCustom] = useState('');
  const [desc, setDesc] = useState(params.rideId ? `About my trip #${String(params.rideId).slice(-8).toUpperCase()}: ` : '');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [t, list] = await Promise.all([taxi.supportTitles('user').catch(() => null), taxi.myTickets().catch(() => null)]);
    setTitles(listOf(t, 'results'));
    setTickets(listOf(list, 'results', 'tickets'));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const create = async () => {
    if (!titleId && !custom.trim()) return toast('Choose a topic or write a title', 'error');
    if (desc.trim().length < 5) return toast('Describe the issue', 'error');
    setBusy(true);
    try {
      const created = await taxi.createTicket({ titleId: titleId || undefined, title: custom.trim() || undefined, description: desc.trim(), message: desc.trim() });
      toast('Ticket raised. Our team will reply soon.', 'success');
      setOpen(false);
      setTitleId('');
      setCustom('');
      setDesc('');
      setTickets((cur) => (created ? [created, ...(cur || [])] : cur));
    } catch (e) {
      toast(errorMessage(e, 'Could not raise the ticket'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const shown = (tickets || []).filter((t) => (tab === 'All' ? true : tab === 'Open' ? ['pending', 'assigned', 'open'].includes(String(t.status)) : String(t.status) === 'closed'));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title="Help & support"
        right={
          <Pressable onPress={() => setOpen(true)} hitSlop={10}>
            <Plus size={22} color={colors.primary} />
          </Pressable>
        }
      />
      <SegmentTabs<Tab> tabs={[{ id: 'All', label: 'All' }, { id: 'Open', label: 'Open' }, { id: 'Closed', label: 'Closed' }]} value={tab} onChange={setTab} />
      {tickets === null ? (
        <Loading />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(t, i) => String(t.ticketCode || t._id || i)}
          contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/taxi/support/${encodeURIComponent(item.ticketCode)}`)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T bold lines={1} style={{ flex: 1 }}>
                  {item.title}
                </T>
                <Badge label={item.status || 'pending'} tone={statusTone(item.status === 'closed' ? 'completed' : 'pending')} />
              </Row>
              <T v="small" lines={2} style={{ marginTop: 4 }}>
                {item.description || item.messages?.[0]?.message}
              </T>
              <T v="tiny" style={{ marginTop: 6 }}>
                #{item.ticketCode} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
              </T>
            </Card>
          )}
          ListEmptyComponent={<Empty title="No tickets yet" message="Raise a ticket and our team will help." icon={<LifeBuoy size={28} color={colors.primary} />} action="Raise a ticket" onAction={() => setOpen(true)} />}
        />
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: space.xl }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
                <T v="h2">New ticket</T>
                <Pressable onPress={() => setOpen(false)} hitSlop={10}>
                  <X size={22} color={colors.text} />
                </Pressable>
              </Row>
              {titles.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.md }}>
                  {titles.map((t) => (
                    <Chip
                      key={t._id || t.id}
                      label={t.title || t.name}
                      active={titleId === (t._id || t.id)}
                      onPress={() => {
                        setTitleId(t._id || t.id);
                        setCustom('');
                      }}
                    />
                  ))}
                </View>
              ) : null}
              <Field
                placeholder={titles.length ? 'Or write your own title' : 'Title'}
                value={custom}
                onChangeText={(v) => {
                  setCustom(v);
                  if (v) setTitleId('');
                }}
              />
              <Field placeholder="Describe what happened" value={desc} onChangeText={setDesc} multiline />
              <Button title="Submit ticket" loading={busy} onPress={create} />
            </SafeAreaView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <TaxiTabBar active={"Support"} />
    </View>
  );
}

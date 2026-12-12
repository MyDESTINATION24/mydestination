import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AlertCircle, CheckCircle2, Clock, Mail, MessageSquare, Phone, Send } from 'lucide-react-native';
import SegmentTabs from '@/components/SegmentTabs';
import { Badge, Card, Empty, Field, Header, Loading, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { W, WButton } from '@/components/wedding/kit';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { userApi } from '@/lib/userApi';
import { wedding, weddingTickets } from '@/lib/weddingApi';
import { colors, radius, space } from '@/theme';

const PRIORITIES = [
  { val: 3, label: 'Low', color: '#15803D' },
  { val: 2, label: 'Normal', color: W.primary },
  { val: 1, label: 'Critical', color: '#B91C1C' },
];
const ticketTone = (s?: string) => (s === 'Resolved' ? 'success' : s === 'In Progress' ? 'warning' : s === 'Critical' ? 'danger' : 'info');

/** Help & support: raise a ticket, and see tickets raised from this device (HelpSupportPage + MySupportTicketsPage). */
export default function WeddingSupport() {
  const { tab: initial } = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'raise' | 'mine'>(initial === 'mine' ? 'mine' : 'raise');
  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Help & support" subtitle="We usually reply within 24 hours" />
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
        <SegmentTabs
          tabs={[
            { id: 'raise', label: 'Raise a ticket' },
            { id: 'mine', label: 'My tickets' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'raise' ? <Raise onSent={() => setTab('mine')} /> : <MyTickets />}
    </View>
  );
}

function Raise({ onSent }: { onSent: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const [contact, setContact] = useState({ email: 'care@mydestination.in', phone: '+91 80 06 787878' });
  const [form, setForm] = useState({ user: String(user?.name || '').replace(/[^a-zA-Z\s]/g, ''), subject: '', priority: 2 });
  const [busy, setBusy] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  useEffect(() => {
    userApi
      .contactInfo()
      .then((f: any) => setContact((c) => ({ email: String(f?.email || '').trim() || c.email, phone: String(f?.phone || '').trim() || c.phone })))
      .catch(() => {});
  }, []);

  const submit = async () => {
    if (!form.user.trim() || !form.subject.trim()) return toast('Please fill all required fields', 'error');
    setBusy(true);
    try {
      const res = await wedding.createTicket(form);
      const id = res?.data?.ticketId || res?.ticketId;
      if (id) await weddingTickets.add(String(id));
      setTicketId(id ? String(id) : '—');
      setForm((f) => ({ ...f, subject: '', priority: 2 }));
      toast('Ticket submitted successfully!', 'success');
    } catch (e) {
      toast(errorMessage(e, 'Failed to submit ticket. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={{ backgroundColor: W.soft }}>
      <Row gap={space.md}>
        <Pressable style={styles.contact} onPress={() => Linking.openURL(`mailto:${contact.email}`)}>
          <View style={styles.icon}>
            <Mail size={18} color={W.primary} />
          </View>
          <T bold>Email us</T>
          <T v="tiny">General queries</T>
          <T v="small" bold color={W.primary} lines={1}>
            {contact.email}
          </T>
        </Pressable>
        <Pressable style={styles.contact} onPress={() => Linking.openURL(`tel:${contact.phone.replace(/[^\d+]/g, '')}`)}>
          <View style={styles.icon}>
            <Phone size={18} color={W.primary} />
          </View>
          <T bold>Call us</T>
          <T v="tiny">Mon–Fri, 9am–6pm</T>
          <T v="small" bold color={W.primary} lines={1}>
            {contact.phone}
          </T>
        </Pressable>
      </Row>

      <Card style={{ marginTop: space.lg }}>
        <Row gap={8} style={{ marginBottom: space.md }}>
          <MessageSquare size={20} color={W.primary} />
          <T v="h3">Raise a ticket</T>
        </Row>
        {ticketId ? (
          <View style={{ alignItems: 'center', gap: 6, paddingVertical: space.md }}>
            <CheckCircle2 size={36} color={colors.success} />
            <T v="h3">Ticket submitted!</T>
            <T v="small" center>
              We have received your request. Keep your ticket ID to track it.
            </T>
            <View style={styles.idBox}>
              <T v="tiny" bold style={{ textTransform: 'uppercase' }}>
                Your ticket ID
              </T>
              <T style={{ fontSize: 22, fontWeight: '900', color: W.primary }}>{ticketId}</T>
            </View>
            <Row gap={space.md} style={{ alignSelf: 'stretch' }}>
              <WButton title="Raise another" variant="secondary" style={{ flex: 1 }} onPress={() => setTicketId(null)} />
              <WButton title="My tickets" style={{ flex: 1 }} onPress={onSent} />
            </Row>
          </View>
        ) : (
          <>
            <Field label="Your name" placeholder="Enter your full name" value={form.user} onChangeText={(v) => /^[a-zA-Z\s]*$/.test(v) && setForm({ ...form, user: v })} />
            <Field label="Issue / message" placeholder="Describe your issue in detail..." value={form.subject} onChangeText={(subject) => setForm({ ...form, subject })} multiline />
            <T v="small" bold color={colors.text} style={{ marginBottom: 6 }}>
              Priority
            </T>
            <Row gap={space.sm} style={{ marginBottom: space.lg }}>
              {PRIORITIES.map((p) => {
                const on = form.priority === p.val;
                return (
                  <Pressable key={p.val} onPress={() => setForm({ ...form, priority: p.val })} style={[styles.prio, on && { backgroundColor: p.color, borderColor: p.color }]}>
                    <T v="small" bold color={on ? colors.white : colors.textMuted}>
                      {p.label}
                    </T>
                  </Pressable>
                );
              })}
            </Row>
            <WButton title="Submit ticket" loading={busy} onPress={submit} icon={<Send size={16} color={colors.white} />} />
            <Row gap={4} style={{ justifyContent: 'center', marginTop: space.sm }}>
              <AlertCircle size={11} color={colors.textFaint} />
              <T v="tiny">Our team usually responds within 24 hours.</T>
            </Row>
          </>
        )}
      </Card>
    </Screen>
  );
}

function MyTickets() {
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const ids = await weddingTickets.get();
    const results = await Promise.allSettled(ids.map((id) => wedding.ticket(id)));
    const list = results.filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && !!r.value?.ticketId).map((r) => r.value);
    list.sort((a, b) => +new Date(b.createdAt || 0) - +new Date(a.createdAt || 0));
    setTickets(list);
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (tickets === null) return <Loading label="Loading your tickets..." />;
  return (
    <Screen
      style={{ backgroundColor: W.soft }}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      {!tickets.length ? (
        <Empty title="No support tickets yet" message="Tickets you raise from this phone show up here." icon={<MessageSquare size={28} color={W.primary} />} />
      ) : (
        <View style={{ gap: space.md }}>
          {tickets.map((t) => (
            <Card key={t._id || t.ticketId}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, paddingRight: space.sm }}>
                  <T v="tiny" bold style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                    {t.ticketId}
                  </T>
                  <T v="h3">{t.subject}</T>
                </View>
                <Badge label={t.status || 'Open'} tone={ticketTone(t.status)} />
              </Row>
              {t.adminReply ? (
                <View style={styles.reply}>
                  <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', marginBottom: 4 }}>
                    Admin reply
                  </T>
                  <T v="small" color={colors.text}>
                    {t.adminReply}
                  </T>
                  {t.adminRepliedAt ? (
                    <Row gap={4} style={{ marginTop: 6 }}>
                      <Clock size={11} color={colors.textFaint} />
                      <T v="tiny">Replied on {new Date(t.adminRepliedAt).toLocaleString('en-IN')}</T>
                    </Row>
                  ) : null}
                </View>
              ) : (
                <Row gap={8} style={[styles.reply, { borderLeftColor: '#F59E0B' }]}>
                  <Clock size={16} color="#F59E0B" />
                  <T v="small" style={{ flex: 1 }}>
                    We have received your ticket. Our team will review and reply soon.
                  </T>
                </Row>
              )}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  contact: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, gap: 2, borderWidth: 1, borderColor: W.blush },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: W.blush, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  prio: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  idBox: { backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, alignItems: 'center', marginVertical: space.sm },
  reply: { marginTop: space.md, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md, borderLeftWidth: 3, borderLeftColor: W.primary },
});

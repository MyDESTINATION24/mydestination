import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Send } from 'lucide-react-native';
import { Badge, ErrorView, Header, Loading, Row, statusTone, T } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { taxi } from '@/lib/taxi/api';
import { colors, radius, space } from '@/theme';

export default function TicketDetail() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [ticket, setTicket] = useState<any>(null);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<any>>(null);

  const load = useCallback(async () => {
    try {
      setTicket(await taxi.ticket(String(code)));
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'Unable to load support ticket'));
    }
  }, [code]);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  const send = async () => {
    const text = reply.trim();
    if (!text) return;
    setSending(true);
    try {
      await taxi.replyTicket(String(code), { message: text });
      setReply('');
      await load();
      setTimeout(() => list.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      setError(errorMessage(e, 'Unable to send reply'));
    } finally {
      setSending(false);
    }
  };

  if (!ticket && !error) return <Loading />;
  if (!ticket)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Ticket" />
        <ErrorView message={error} onRetry={load} />
      </View>
    );

  const closed = String(ticket.status) === 'closed';
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={ticket.title || 'Support ticket'} subtitle={`#${ticket.ticketCode}`} right={<Badge label={ticket.status || 'pending'} tone={statusTone(closed ? 'completed' : 'pending')} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          ref={list}
          data={ticket.messages || []}
          keyExtractor={(m, i) => String(m.id || i)}
          contentContainerStyle={{ padding: space.lg, gap: 8 }}
          renderItem={({ item }) => {
            const mine = ['user', 'customer', 'rider'].includes(String(item.senderRole).toLowerCase());
            return (
              <View style={[styles.bubble, mine ? styles.me : styles.them]}>
                {!mine ? (
                  <T v="tiny" bold color={colors.primary}>
                    {item.senderName || 'Support team'}
                  </T>
                ) : null}
                <T color={mine ? colors.white : colors.text}>{item.message}</T>
                <T v="tiny" color={mine ? '#CFE9DD' : colors.textFaint} style={{ alignSelf: 'flex-end', marginTop: 2 }}>
                  {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                </T>
              </View>
            );
          }}
        />
        {error ? (
          <T v="small" color={colors.danger} style={{ paddingHorizontal: space.lg }}>
            {error}
          </T>
        ) : null}
        {closed ? (
          <T v="small" center style={{ padding: space.lg }}>
            This ticket is closed. Raise a new one if you still need help.
          </T>
        ) : (
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            <Row>
              <TextInput value={reply} onChangeText={setReply} placeholder="Type your reply…" placeholderTextColor={colors.textFaint} style={styles.input} multiline />
              <Pressable onPress={send} disabled={!reply.trim() || sending} style={[styles.send, !reply.trim() && { backgroundColor: colors.border }]}>
                <Send size={18} color={colors.white} />
              </Pressable>
            </Row>
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  me: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  them: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  footer: { padding: space.md, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.text, maxHeight: 120 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});

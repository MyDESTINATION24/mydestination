import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/AppText';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Send } from 'lucide-react-native';
import { Header, Loading, Row, T } from '@/components/ui';
import { errorMessage, req } from '@/lib/api';
import { colors, radius, space } from '@/theme';

type Msg = { id: string; mine: boolean; message: string; createdAt: string };
const norm = (m: any): Msg => ({
  id: String(m?.id || m?._id || `${m?.createdAt}-${m?.message}`),
  mine: String(m?.sender?.role || m?.senderRole || '').toLowerCase() !== 'admin',
  message: String(m?.message || '').trim(),
  createdAt: m?.createdAt || new Date().toISOString(),
});

/**
 * Website SupportChat (participant mode) over REST: GET /chats/conversations,
 * GET/PATCH /chats/messages/:key, POST /chats/messages. Refreshes every 5 s while open.
 */
export default function SupportChat() {
  const [key, setKey] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const list = useRef<FlatList<Msg>>(null);

  const load = useCallback(async () => {
    try {
      let k = key;
      if (!k) {
        const body: any = await req.get('/chats/conversations');
        k = body?.data?.conversations?.[0]?.conversationKey || '';
        if (k) setKey(k);
      }
      if (k) {
        const body: any = await req.get(`/chats/messages/${encodeURIComponent(k)}`);
        const next = (body?.data?.messages || []).map(norm).filter((m: Msg) => m.message);
        next.sort((a: Msg, b: Msg) => +new Date(a.createdAt) - +new Date(b.createdAt));
        setMessages(next);
        req.patch(`/chats/messages/${encodeURIComponent(k)}/read`).catch(() => {});
      }
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'Unable to load messages'));
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [messages.length]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const body: any = await req.post('/chats/messages', key ? { message: text, conversationKey: key } : { message: text });
      const saved = body?.data?.message;
      if (saved) {
        if (!key && saved.conversationKey) setKey(saved.conversationKey);
        setMessages((cur) => [...cur, norm(saved)]);
      }
      setInput('');
      setError('');
    } catch (e) {
      setError(errorMessage(e, 'Unable to send message'));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Support chat" subtitle="My Destination team" />
      {loading ? (
        <Loading />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: space.lg, gap: 8 }}
            renderItem={({ item }) => (
              <View style={[styles.bubble, item.mine ? styles.me : styles.them]}>
                <T color={item.mine ? colors.white : colors.text}>{item.message}</T>
                <T v="tiny" color={item.mine ? '#CBD5E1' : colors.textFaint} style={{ alignSelf: 'flex-end', marginTop: 2 }}>
                  {new Date(item.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </T>
              </View>
            )}
            ListEmptyComponent={
              <T v="small" center style={{ marginTop: space.xl }}>
                Send a message and our support team will reply here.
              </T>
            }
          />
          {error ? (
            <T v="small" color={colors.danger} style={{ paddingHorizontal: space.lg }}>
              {error}
            </T>
          ) : null}
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            <Row>
              <TextInput value={input} onChangeText={setInput} placeholder="Type a message" placeholderTextColor={colors.textFaint} style={styles.input} onSubmitEditing={send} returnKeyType="send" />
              <Pressable onPress={send} style={[styles.send, sending && { opacity: 0.6 }]} accessibilityLabel="Send">
                <Send size={18} color={colors.accent} />
              </Pressable>
            </Row>
          </SafeAreaView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  me: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  them: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  footer: { padding: space.md, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});

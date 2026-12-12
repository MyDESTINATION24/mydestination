import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/AppText';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Phone, Send } from 'lucide-react-native';
import { Header, Row, T } from '@/components/ui';
import { req, unwrap } from '@/lib/api';
import * as socket from '@/lib/socket';
import { colors, radius, space } from '@/theme';

type Msg = { id: string; senderRole: string; message: string; sentAt: string };
const norm = (m: any): Msg => ({
  id: String(m?.id || m?._id || `${m?.senderId || 'msg'}-${m?.sentAt || Date.now()}`),
  senderRole: String(m?.senderRole || '').toLowerCase(),
  message: String(m?.message || '').trim(),
  sentAt: m?.sentAt || new Date().toISOString(),
});
const QUICK = ["I'm at the pickup point", 'On my way', 'Reaching in 2 minutes', 'Please come to the pickup point', 'Okay, thanks!'];

/** Ride chat with the rider over the taxi socket (ride:message:send / ride:message:new). */
export default function DriverChat() {
  const { rideId = '', name = 'Rider', phone = '' } = useLocalSearchParams<{ rideId: string; name?: string; phone?: string }>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const list = useRef<FlatList<Msg>>(null);

  useEffect(() => {
    if (!rideId) return;
    req
      .get(`/rides/${rideId}`)
      .then((b) => {
        const r = unwrap(b);
        if (Array.isArray(r?.messages)) setMessages(r.messages.map(norm));
      })
      .catch(() => {});
    socket.joinRide(rideId);
    const offs = [
      socket.on('ride:state', (p: any) => {
        if (String(p?.rideId) === rideId && Array.isArray(p.messages)) setMessages(p.messages.map(norm));
      }),
      socket.on('ride:message:new', (p: any) => {
        const m = norm(p?.message || p);
        if (String(p?.rideId || rideId) !== rideId || !m.message) return;
        setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      }),
      socket.on('errorMessage', (p: any) => setError(p?.message || 'Could not send message')),
    ];
    return () => offs.forEach((o) => o());
  }, [rideId]);

  useEffect(() => {
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [messages.length]);

  const send = (text?: string) => {
    const out = String(text ?? input).trim();
    if (!out || !rideId) return;
    setInput('');
    setError('');
    socket.emit('ride:message:send', { rideId, message: out });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header
        title={String(name)}
        subtitle="Rider"
        right={
          phone ? (
            <Pressable onPress={() => Linking.openURL(`tel:${phone}`)} hitSlop={10}>
              <Phone size={20} color={colors.primary} />
            </Pressable>
          ) : undefined
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: 8 }}
          renderItem={({ item }) => {
            const me = item.senderRole === 'driver';
            return (
              <View style={[styles.bubble, me ? styles.me : styles.them]}>
                <T color={me ? colors.white : colors.text}>{item.message}</T>
                <T v="tiny" color={me ? '#CBD5E1' : colors.textFaint} style={{ alignSelf: 'flex-end', marginTop: 2 }}>
                  {new Date(item.sentAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </T>
              </View>
            );
          }}
          ListEmptyComponent={
            <T v="small" center style={{ marginTop: space.xl }}>
              Messages are only kept for this ride.
            </T>
          }
        />
        {error ? (
          <T v="small" color={colors.danger} style={{ paddingHorizontal: space.lg }}>
            {error}
          </T>
        ) : null}
        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <FlatList
            horizontal
            data={QUICK}
            keyExtractor={(q) => q}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
            renderItem={({ item }) => (
              <Pressable onPress={() => send(item)} style={styles.quick}>
                <T v="small">{item}</T>
              </Pressable>
            )}
          />
          <Row>
            <TextInput value={input} onChangeText={setInput} placeholder="Type a message" placeholderTextColor={colors.textFaint} style={styles.input} onSubmitEditing={() => send()} returnKeyType="send" />
            <Pressable onPress={() => send()} style={styles.send} accessibilityLabel="Send">
              <Send size={18} color={colors.accent} />
            </Pressable>
          </Row>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  me: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  them: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  footer: { padding: space.md, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  quick: { backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  input: { flex: 1, backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});

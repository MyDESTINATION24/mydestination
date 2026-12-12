import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Gift, Megaphone, PartyPopper, Plus, Sparkles, Users } from 'lucide-react-native';
import { colors } from '@/theme';

/** "Refer a friend" header art: a phone with a megaphone and floating gifts. */
export default function ReferIllustration({ height = 300 }: { height?: number }) {
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float]);
  const bob = (range: number) => ({ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -range] }) }] });

  return (
    <View style={[styles.wrap, { height }]}>
      <View style={styles.blob} />
      <Animated.View style={[styles.phone, bob(6)]}>
        <View style={styles.notch} />
        <View style={styles.person}>
          <Users size={46} color={colors.primary} />
        </View>
        <Text style={styles.refer}>REFER</Text>
        <Text style={styles.refer}>A FRIEND</Text>
      </Animated.View>
      <Animated.View style={[styles.float, { left: '16%', top: '30%' }, bob(10)]}>
        <Gift size={34} color={colors.primaryDark} />
      </Animated.View>
      <Animated.View style={[styles.float, { right: '13%', top: '26%' }, bob(8)]}>
        <Megaphone size={36} color={colors.primaryDark} />
      </Animated.View>
      <Animated.View style={[styles.float, { right: '18%', bottom: '14%' }, bob(12)]}>
        <Gift size={26} color={colors.primaryDark} />
      </Animated.View>
      <View style={[styles.circle, { left: '22%', bottom: '18%' }]}>
        <Plus size={20} color={colors.text} />
      </View>
      <Animated.View style={[styles.float, { left: '28%', top: '10%' }, bob(5)]}>
        <PartyPopper size={22} color="#7C3AED" />
      </Animated.View>
      <Animated.View style={[styles.float, { right: '30%', top: '8%' }, bob(7)]}>
        <Sparkles size={20} color={colors.accent} />
      </Animated.View>
      <View style={styles.shadow} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#CDB4F0', borderBottomLeftRadius: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute', width: '78%', aspectRatio: 1.25, borderRadius: 999, backgroundColor: '#DFF3EA', transform: [{ rotate: '-18deg' }] },
  phone: { width: 128, height: 210, borderRadius: 22, borderWidth: 5, borderColor: '#1F2937', backgroundColor: colors.white, alignItems: 'center', paddingTop: 16 },
  notch: { position: 'absolute', top: 6, width: 40, height: 5, borderRadius: 3, backgroundColor: '#1F2937' },
  person: { width: 82, height: 82, borderRadius: 41, backgroundColor: '#BDEBD3', alignItems: 'center', justifyContent: 'center', marginTop: 10, marginBottom: 12 },
  refer: { color: '#6FCF97', fontSize: 20, fontWeight: '900', letterSpacing: 0.5, lineHeight: 22 },
  float: { position: 'absolute' },
  circle: { position: 'absolute', width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.text, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  shadow: { position: 'absolute', bottom: '7%', width: 150, height: 10, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.75)' },
});

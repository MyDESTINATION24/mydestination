import React, { memo, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinear, Line, Path, RadialGradient, Rect, Stop, Circle } from 'react-native-svg';

/**
 * Drawn pieces of the website home (SuperAppDashboard.jsx), as static SVG so
 * they cost one draw each:
 *  - <Aurora/>: page background — soft emerald / sky / rose glows and a fine
 *    44px grid that fades out towards the bottom.
 *  - <DawnScene/>: the greeting card's sky, sun, mountain ranges and birds.
 */

export const PAGE_BG = '#F7F9FB';

export const Aurora = memo(function Aurora({ width, height }: { width: number; height: number }) {
  const cols = Math.ceil(width / 44);
  const rows = Math.ceil((height * 0.75) / 44);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          {/* blur-[110px] blobs ≈ radial gradients fading to transparent */}
          <RadialGradient id="em" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#A7F3D0" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#A7F3D0" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="sk" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#BAE6FD" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#BAE6FD" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="ro" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FECDD3" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#FECDD3" stopOpacity="0" />
          </RadialGradient>
          <SvgLinear id="gridFade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={rows * 44}>
            <Stop offset="0" stopColor="#0F172A" stopOpacity="0.016" />
            <Stop offset="1" stopColor="#0F172A" stopOpacity="0" />
          </SvgLinear>
        </Defs>
        <Circle cx={width * 0.08 + 210} cy={-128 + 210} r={330} fill="url(#em)" />
        <Circle cx={width * 0.95 - 190} cy={height * 0.18 + 190} r={300} fill="url(#sk)" />
        <Circle cx={width * 0.35 + 210} cy={height * 1.1 - 210} r={330} fill="url(#ro)" />
        {Array.from({ length: cols + 1 }).map((_, i) => (
          <Line key={`v${i}`} x1={i * 44} y1={0} x2={i * 44} y2={rows * 44} stroke="url(#gridFade)" strokeWidth={1} />
        ))}
        {Array.from({ length: rows + 1 }).map((_, i) => (
          <Line key={`h${i}`} x1={0} y1={i * 44} x2={width} y2={i * 44} stroke="#0F172A" strokeOpacity={0.016 * (1 - i / (rows + 1))} strokeWidth={1} />
        ))}
      </Svg>
    </View>
  );
});

const BIRD = 'M20 12.6 C16.4 6.2, 11.2 2.4, 4.2 1.8 C9.4 4.6, 13.6 8.4, 16.6 13.4 C17.8 15.1, 18.9 15.6, 20 15.6 C21.1 15.6, 22.2 15.1, 23.4 13.4 C26.4 8.4, 30.6 4.6, 35.8 1.8 C28.8 2.4, 23.6 6.2, 20 12.6 Z';
const BIRDS = [
  { top: 0.16, width: 46, opacity: 0.5, duration: 30, delay: 0, flap: 0.85 },
  { top: 0.3, width: 34, opacity: 0.4, duration: 38, delay: 5, flap: 1.05 },
  { top: 0.11, width: 26, opacity: 0.3, duration: 46, delay: 12, flap: 1.25 },
  { top: 0.42, width: 38, opacity: 0.42, duration: 34, delay: 19, flap: 0.95 },
];

function Bird({ w, h, bird, index }: { w: number; h: number; bird: (typeof BIRDS)[number]; index: number }) {
  const x = useRef(new Animated.Value(0)).current;
  const flap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const cross = Animated.loop(Animated.timing(x, { toValue: 1, duration: bird.duration * 1000, easing: Easing.linear, useNativeDriver: true }));
    const wings = Animated.loop(
      Animated.sequence([
        Animated.timing(flap, { toValue: 1, duration: (bird.flap * 1000) / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(flap, { toValue: 0, duration: (bird.flap * 1000) / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const t = setTimeout(() => {
      cross.start();
      wings.start();
    }, bird.delay * 1000 + index * 300);
    return () => {
      clearTimeout(t);
      cross.stop();
      wings.stop();
    };
  }, [x, flap, bird, index]);
  const tx = x.interpolate({ inputRange: [0, 1], outputRange: [-0.12 * w - bird.width, 1.12 * w] });
  const sy = flap.interpolate({ inputRange: [0, 1], outputRange: [1, 0.62] });
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: bird.top * h, transform: [{ translateX: tx }, { scaleY: sy }] }}>
      <Svg width={bird.width} height={bird.width * 0.4} viewBox="0 0 40 16">
        <Path d={BIRD} fill={`rgba(51,65,85,${bird.opacity})`} />
      </Svg>
    </Animated.View>
  );
}

/** Sky, sun, three mountain ranges, haze and a drifting flock (fills its parent). */
export const DawnScene = memo(function DawnScene() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);
  const { w, h } = size;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {w > 0 ? (
        <>
          <Svg width={w} height={h}>
            <Defs>
              <SvgLinear id="sky" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#E3F1FD" />
                <Stop offset="0.52" stopColor="#FDEEE0" />
                <Stop offset="1" stopColor="#FBDCC6" />
              </SvgLinear>
              <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
                <Stop offset="0.28" stopColor="#FFFDF4" />
                <Stop offset="0.45" stopColor="#FFF4D6" stopOpacity="0.85" />
                <Stop offset="0.72" stopColor="#FFF4D6" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={w} height={h} fill="url(#sky)" />
            <Circle cx={w * 0.58} cy={h + 34 - 56} r={56} fill="url(#sun)" />
          </Svg>
          {/* mountain ranges, back to front (viewBox stretched like preserveAspectRatio="none") */}
          <Svg width={w} height={h * 0.58} viewBox="0 0 1200 150" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: 0 }}>
            <Path d="M0 150 L0 96 L110 62 L215 98 L330 52 L455 104 L560 68 L690 110 L800 60 L920 102 L1030 72 L1130 98 L1200 80 L1200 150 Z" fill="#A8C3DD" opacity={0.55} />
            <Path d="M0 150 L0 118 L90 92 L200 122 L320 84 L430 124 L555 96 L670 128 L790 92 L900 124 L1020 100 L1120 126 L1200 108 L1200 150 Z" fill="#8FB0D1" opacity={0.65} />
            <Path d="M0 150 L0 136 L140 116 L280 140 L420 118 L560 142 L700 120 L840 142 L980 124 L1110 142 L1200 130 L1200 150 Z" fill="#7BA1C7" opacity={0.7} />
          </Svg>
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgLinear id="haze" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.75" />
                <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.3" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </SvgLinear>
            </Defs>
            <Rect x={0} y={0} width={w} height={h} fill="url(#haze)" />
          </Svg>
          {still ? null : BIRDS.map((b, i) => <Bird key={i} w={w} h={h} bird={b} index={i} />)}
        </>
      ) : null}
    </View>
  );
});

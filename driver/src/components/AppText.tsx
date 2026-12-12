import React from 'react';
import { Text as RNText, TextInput as RNTextInput, StyleSheet, TextStyle } from 'react-native';

/**
 * Text / TextInput that always render in the bundled Inter font. Without an
 * explicit family Android falls back to the phone's system font (a serif on
 * some phones). fontWeight picks the matching Inter file, since custom font
 * files on Android don't synthesise weights.
 */
const FAMILY: Record<string, string> = {
  '100': 'Inter_400Regular',
  '200': 'Inter_400Regular',
  '300': 'Inter_400Regular',
  '400': 'Inter_400Regular',
  normal: 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  bold: 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
  '900': 'Inter_900Black',
};

export function interStyle(style: any): TextStyle {
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  if (flat.fontFamily) return flat;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: FAMILY[String(fontWeight || '400')] || 'Inter_400Regular' };
}

// React 19: ref is an ordinary prop, so it passes straight through.
export function Text({ style, ...props }: React.ComponentProps<typeof RNText>) {
  return <RNText {...props} style={interStyle(style)} />;
}

export function TextInput({ style, ...props }: React.ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={interStyle(style)} />;
}

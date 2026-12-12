import React from 'react';
import { View } from 'react-native';
import { Header, Screen, T } from './ui';
import { colors, radius, space } from '@/theme';

/** Registration step frame: "Step n of 4", title, subtitle, error, sticky footer. */
export default function StepShell({
  step,
  kicker,
  title,
  subtitle,
  error,
  footer,
  children,
}: {
  step: number;
  kicker: string;
  title: string;
  subtitle?: string;
  error?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Header title={`Step ${step} of 4`} />
      <Screen contentStyle={{ padding: space.xl }} footer={footer}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: space.lg }}>
          {[1, 2, 3, 4].map((n) => (
            <View
              key={n}
              style={{ flex: 1, height: 5, borderRadius: radius.pill, backgroundColor: n <= step ? colors.primary : colors.border }}
            />
          ))}
        </View>
        <T v="tiny" bold color={colors.textFaint} style={{ letterSpacing: 2 }}>
          {kicker.toUpperCase()}
        </T>
        <T v="h1" style={{ marginTop: 4 }}>
          {title}
        </T>
        {subtitle ? (
          <T v="small" style={{ marginTop: 4 }}>
            {subtitle}
          </T>
        ) : null}
        {error ? (
          <View style={{ backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md, marginTop: space.lg }}>
            <T v="small" color={colors.danger} bold>
              {error}
            </T>
          </View>
        ) : null}
        <View style={{ marginTop: space.xl }}>{children}</View>
      </Screen>
    </View>
  );
}

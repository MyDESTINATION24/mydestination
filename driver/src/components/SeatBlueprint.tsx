import React from 'react';
import { Pressable, View } from 'react-native';
import { Armchair, CircleDot } from 'lucide-react-native';
import { T } from './ui';
import { colors, radius, space } from '@/theme';
import { Blueprint, Seat } from '@/lib/vehicleForm';

/** Tap a cell to cycle seat → empty → driver (website StepVehicle seat grid). */
export default function SeatBlueprint({ value, onChange }: { value: Blueprint; onChange?: (b: Blueprint) => void }) {
  const toggle = (s: Seat) => {
    if (!onChange) return;
    const next: Seat['type'] = s.type === 'seat' ? 'empty' : s.type === 'empty' ? 'driver' : 'seat';
    onChange({ ...value, layout: value.layout.map((x) => (x.r === s.r && x.c === s.c ? { ...x, type: next } : x)) });
  };
  const rows = Array.from({ length: value.rows }, (_, r) => value.layout.filter((s) => s.r === r).sort((a, b) => a.c - b.c));
  return (
    <View style={{ backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: space.md, gap: 8, alignItems: 'center' }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map((s) => (
            <Pressable
              key={`${s.r}-${s.c}`}
              onPress={() => toggle(s)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: s.type === 'seat' ? colors.card : s.type === 'driver' ? colors.primary : 'transparent',
                borderWidth: s.type === 'empty' ? 1 : 0,
                borderStyle: 'dashed',
                borderColor: colors.textFaint,
              }}
            >
              {s.type === 'seat' ? <Armchair size={20} color={colors.text} /> : s.type === 'driver' ? <CircleDot size={20} color={colors.white} /> : null}
            </Pressable>
          ))}
        </View>
      ))}
      {onChange ? (
        <T v="tiny" center>
          Tap a cell: seat → empty → driver
        </T>
      ) : null}
    </View>
  );
}

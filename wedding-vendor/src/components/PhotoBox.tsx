import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { ImagePlus, Upload, X } from 'lucide-react-native';
import { Img, T } from './ui';
import { useToast } from './toast';
import { colors, radius, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { pickImages } from '@/lib/pickImage';

/** Photo picking with a busy flag and an error toast. */
export function usePhotoPicker() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (max = 1): Promise<string[]> => {
    setBusy(true);
    try {
      return await pickImages(max);
    } catch (e) {
      toast(errorMessage(e, 'Could not add that photo. Try again.'), 'error');
      return [];
    } finally {
      setBusy(false);
    }
  };
  return { busy, pick };
}

/** One dashed upload box (website KYC / venue cover). */
export function PhotoBox({
  label,
  hint = 'JPG or PNG photo',
  value,
  onChange,
  error,
  optional,
  height = 150,
}: {
  label: string;
  hint?: string;
  value?: string | null;
  onChange: (v: string | null) => void;
  error?: string;
  optional?: boolean;
  height?: number;
}) {
  const { busy, pick } = usePhotoPicker();
  return (
    <View style={{ marginBottom: space.lg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <T v="label">{label}</T>
        {optional ? <T v="label" color={colors.textFaint}>Optional</T> : null}
      </View>
      <View>
        <Pressable
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Upload ${label}`}
          onPress={async () => {
            const [photo] = await pick(1);
            if (photo) onChange(photo);
          }}
          style={[styles.box, { height }, value ? styles.filled : null, error ? { borderColor: colors.danger } : null]}
        >
          {value ? (
            <Img uri={value} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Upload size={28} color={colors.textFaint} />
              <T v="small" bold color={colors.text}>Tap to upload</T>
              <T v="tiny">{hint}</T>
            </View>
          )}
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null}
        </Pressable>
        {value && !busy ? <RemoveButton onPress={() => onChange(null)} /> : null}
      </View>
      {error ? <T v="small" color={colors.danger} style={{ marginTop: 6 }}>{error}</T> : null}
    </View>
  );
}

function RemoveButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.remove} accessibilityRole="button" accessibilityLabel="Remove photo">
      <X size={14} color={colors.white} />
    </Pressable>
  );
}

/** Three-column photo grid with remove buttons and an "Add" tile. */
export function PhotoGrid({ photos, onRemove, onAdd, busy }: { photos: string[]; onRemove?: (index: number) => void; onAdd?: () => void; busy?: boolean }) {
  return (
    <View style={styles.grid}>
      {photos.map((src, i) => (
        <View key={`${i}-${src.slice(-24)}`} style={styles.tile}>
          <Img uri={src} style={StyleSheet.absoluteFill} />
          {onRemove ? <RemoveButton onPress={() => onRemove(i)} /> : null}
        </View>
      ))}
      {onAdd ? (
        <Pressable style={[styles.tile, styles.add]} onPress={onAdd} disabled={busy} accessibilityRole="button" accessibilityLabel="Add photos">
          {busy ? <ActivityIndicator color={colors.primary} /> : <ImagePlus size={22} color={colors.primary} />}
          <T v="tiny" bold color={colors.primary}>{busy ? 'Adding…' : 'Add'}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  filled: { borderColor: '#A7F3D0', borderStyle: 'solid' },
  busy: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgDeep },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.card },
});

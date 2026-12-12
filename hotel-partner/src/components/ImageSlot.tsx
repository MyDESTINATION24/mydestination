import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import { Img, T } from './ui';
import { useToast } from './toast';
import { colors, radius } from '@/theme';
import { errorMessage } from '@/lib/api';
import { pickAndUpload, Uploaded } from '@/lib/uploads';

/** Ask camera or gallery (web preview: gallery only, there's no camera there). */
export const chooseSource = (): Promise<boolean | null> =>
  new Promise((resolve) => {
    if (Platform.OS === 'web') return resolve(false);
    Alert.alert('Add photo', undefined, [
      { text: 'Camera', onPress: () => resolve(true) },
      { text: 'Gallery', onPress: () => resolve(false) },
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });

/** Pick + upload, with toast on failure. */
export function useUploader(kind: 'property' | 'document' = 'property') {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (): Promise<Uploaded | null> => {
    const fromCamera = await chooseSource();
    if (fromCamera === null) return null;
    setBusy(true);
    try {
      return await pickAndUpload(fromCamera, kind);
    } catch (e) {
      toast(errorMessage(e, 'Upload failed. Try again.'), 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** One image box: tap to upload, X to clear. */
export default function ImageSlot({
  label,
  value,
  onChange,
  kind = 'property',
  height = 140,
  width,
}: {
  label?: string;
  value?: string;
  onChange: (url: string) => void;
  kind?: 'property' | 'document';
  height?: number;
  width?: number | `${number}%`;
}) {
  const { busy, run } = useUploader(kind);
  return (
    <View style={{ width: width ?? '100%' }}>
      {label ? (
        <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
          {label}
        </T>
      ) : null}
      <Pressable
        onPress={async () => {
          const f = await run();
          if (f) onChange(f.url);
        }}
        disabled={busy}
        style={[styles.box, { height }]}
      >
        {value ? (
          <Img uri={value} style={StyleSheet.absoluteFill} />
        ) : busy ? null : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            {Platform.OS === 'web' ? <ImagePlus size={24} color={colors.textMuted} /> : <Camera size={24} color={colors.textMuted} />}
            <T v="tiny" bold>Tap to upload</T>
          </View>
        )}
        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
        {value && !busy ? (
          <Pressable onPress={() => onChange('')} hitSlop={8} style={styles.clear} accessibilityLabel="Remove image">
            <X size={14} color={colors.white} />
          </Pressable>
        ) : null}
      </Pressable>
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
  busy: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center' },
  clear: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});

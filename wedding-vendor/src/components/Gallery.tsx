import React, { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { FolderPlus, MapPin, Play, Plus, Trash2 } from 'lucide-react-native';
import { Button, Card, Chip, Empty, Field, Img, Row, T } from './ui';
import { PhotoGrid, usePhotoPicker } from './PhotoBox';
import { useToast } from './toast';
import { colors, radius, space } from '@/theme';
import { errorMessage } from '@/lib/api';
import { MAX_PORTFOLIO, Profile } from '@/lib/profile';
import { useProfile } from '@/lib/profileStore';

export const confirmRemove = (what: string, onYes: () => void) =>
  Alert.alert(`Remove this ${what}?`, 'It will no longer be shown to couples.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onYes },
  ]);

/** Save a profile change with a busy flag and toasts. */
export function useProfileSave() {
  const { save } = useProfile();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const run = async (change: (p: Profile) => Partial<Profile>, done: string) => {
    setSaving(true);
    try {
      await save(change);
      toast(done, 'success');
      return true;
    } catch (e) {
      toast(errorMessage(e, 'Could not save. Please try again.'), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, run };
}

/** Website VendorPortfolio: up to 20 photos, newest first. */
export function PortfolioPhotos({ profile }: { profile: Profile }) {
  const { saving, run } = useProfileSave();
  const { busy, pick } = usePhotoPicker();
  const photos = profile.portfolio;
  const room = MAX_PORTFOLIO - photos.length;
  const add = async () => {
    const more = await pick(Math.min(room, 10));
    if (more.length) await run((p) => ({ portfolio: [...more, ...p.portfolio].slice(0, MAX_PORTFOLIO) }), more.length === 1 ? 'Photo added' : `${more.length} photos added`);
  };
  return (
    <View>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.md }}>
        <T v="small">{photos.length} of {MAX_PORTFOLIO} photos</T>
        {saving ? <T v="small" bold color={colors.primary}>Saving…</T> : null}
      </Row>
      <PhotoGrid
        photos={photos}
        busy={busy || saving}
        onAdd={room > 0 ? add : undefined}
        onRemove={saving ? undefined : (i) => confirmRemove('photo', () => run((p) => ({ portfolio: p.portfolio.filter((src) => src !== photos[i]) }), 'Photo removed'))}
      />
    </View>
  );
}

function Albums({ profile }: { profile: Profile }) {
  return (
    <View>
      <Button title="New Album" variant="secondary" icon={<FolderPlus size={16} color={colors.primary} />} onPress={() => router.push('/album/new')} style={{ marginBottom: space.lg }} />
      {profile.albums.length ? (
        profile.albums.map((a, i) => (
          <Card key={a._id || i} padded={false} style={styles.album} onPress={() => router.push(`/album/${a._id}`)}>
            <Img uri={a.cover || a.images[0]} style={styles.cover} />
            <View style={{ flex: 1, padding: space.md, gap: 3 }}>
              <T bold lines={1}>{a.name || 'Untitled album'}</T>
              <Row gap={4}><MapPin size={12} color={colors.primary} /><T v="small" lines={1}>{a.location || 'No location'}</T></Row>
              <T v="tiny">{a.images.length} photo{a.images.length === 1 ? '' : 's'}</T>
            </View>
          </Card>
        ))
      ) : (
        <Empty title="No albums yet" message="Group photos from one wedding into an album." />
      )}
    </View>
  );
}

function Videos({ profile }: { profile: Profile }) {
  const { saving, run } = useProfileSave();
  const [url, setUrl] = useState('');
  const link = url.trim();
  const valid = /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(link);
  const add = async () => {
    if (await run((p) => ({ videos: [...p.videos, link] }), 'Video added')) setUrl('');
  };
  return (
    <View>
      <Field label="Video link" value={url} onChangeText={setUrl} placeholder="YouTube or Vimeo link" autoCapitalize="none" autoCorrect={false} keyboardType="url" error={link && !valid ? 'Enter a full link starting with https://' : ''} />
      <Button title="Add Video" icon={<Plus size={16} color={colors.white} />} onPress={add} disabled={!valid} loading={saving} style={{ marginBottom: space.lg }} />
      {profile.videos.length ? (
        profile.videos.map((v, i) => (
          <Card key={`${i}-${v}`} style={styles.video}>
            <Pressable style={styles.play} onPress={() => Linking.openURL(v).catch(() => {})} accessibilityRole="button" accessibilityLabel="Play video"><Play size={18} color={colors.primary} /></Pressable>
            <T v="small" lines={2} style={{ flex: 1 }}>{v}</T>
            <Pressable disabled={saving} hitSlop={10} onPress={() => confirmRemove('video', () => run((p) => ({ videos: p.videos.filter((x) => x !== v) }), 'Video removed'))} accessibilityRole="button" accessibilityLabel="Remove video">
              <Trash2 size={18} color={colors.danger} />
            </Pressable>
          </Card>
        ))
      ) : (
        <Empty title="No videos yet" message="Paste a link to your wedding films." />
      )}
    </View>
  );
}

const TABS = ['Portfolio', 'Albums', 'Videos'] as const;

/** Website WorkManager / ProfileEditor "Project": portfolio, albums and videos. */
export default function Gallery({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Portfolio');
  return (
    <View>
      <Row style={{ marginBottom: space.lg }}>
        {TABS.map((t) => <Chip key={t} label={t} active={t === tab} onPress={() => setTab(t)} />)}
      </Row>
      {tab === 'Portfolio' ? <PortfolioPhotos profile={profile} /> : tab === 'Albums' ? <Albums profile={profile} /> : <Videos profile={profile} />}
    </View>
  );
}

const styles = StyleSheet.create({
  album: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden', marginBottom: space.md },
  cover: { width: 92, height: 92 },
  video: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, marginBottom: 10 },
  play: { width: 42, height: 42, borderRadius: radius.sm, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

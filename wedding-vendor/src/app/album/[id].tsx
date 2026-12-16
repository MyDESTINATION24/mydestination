import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { Button, Card, ErrorView, Field, Header, Screen, T } from '@/components/ui';
import { confirmRemove, useProfileSave } from '@/components/Gallery';
import { PhotoGrid, usePhotoPicker } from '@/components/PhotoBox';
import ProfileGate from '@/components/ProfileGate';
import { colors, space } from '@/theme';
import { Album, MAX_ALBUM_PICK } from '@/lib/profile';

/** Website album form and gallery: name and location are required, 10 photos at a time. */
export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Header title={id === 'new' ? 'New Album' : 'Edit Album'} />
      <ProfileGate>
        {(p) => {
          const album = p.albums.find((a) => a._id === id);
          if (id !== 'new' && !album) return <ErrorView message="This album no longer exists." />;
          return <AlbumForm album={album} />;
        }}
      </ProfileGate>
    </>
  );
}

const leave = () => (router.canGoBack() ? router.back() : router.replace('/work'));

function AlbumForm({ album }: { album?: Album }) {
  const { saving, run } = useProfileSave();
  const { busy, pick } = usePhotoPicker();
  const [form, setForm] = useState({ name: album?.name || '', location: album?.location || '', description: album?.description || '' });
  const [images, setImages] = useState<string[]>(album?.images || []);
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setTouched(true);
    if (!form.name.trim() || !form.location.trim() || !images.length) return;
    const next = { ...form, name: form.name.trim(), location: form.location.trim(), images };
    const ok = await run(
      (p) => ({ albums: album ? p.albums.map((a) => (a._id === album._id ? { ...a, ...next } : a)) : [...p.albums, next] }),
      album ? 'Album saved' : 'Album created',
    );
    if (ok) leave();
  };
  const remove = () =>
    confirmRemove('album', async () => {
      if (await run((p) => ({ albums: p.albums.filter((a) => a._id !== album?._id) }), 'Album removed')) leave();
    });

  return (
    <Screen footer={<Button title={album ? 'Save Album' : 'Create Album'} onPress={save} loading={saving} disabled={busy} />}>
      <Card>
        <Field label="Album name *" value={form.name} onChangeText={(name) => set({ name })} placeholder="e.g. Riya & Arjun" error={touched && !form.name.trim() ? 'Album name is required' : ''} />
        <Field label="Location *" value={form.location} onChangeText={(location) => set({ location })} placeholder="e.g. Udaipur" error={touched && !form.location.trim() ? 'Location is required' : ''} />
        <Field label="Description" value={form.description} onChangeText={(description) => set({ description })} multiline placeholder="A few words about this wedding" />
        <T v="label" style={{ marginBottom: space.sm }}>Photos *</T>
        <PhotoGrid
          photos={images}
          busy={busy}
          onAdd={async () => {
            const more = await pick(MAX_ALBUM_PICK);
            if (more.length) setImages((list) => [...list, ...more]);
          }}
          onRemove={(i) => setImages((list) => list.filter((_, x) => x !== i))}
        />
        {touched && !images.length ? <T v="small" color={colors.danger} style={{ marginTop: space.sm }}>Add at least one photo</T> : null}
      </Card>
      {album ? <Button title="Delete album" variant="ghost" textColor={colors.danger} icon={<Trash2 size={16} color={colors.danger} />} onPress={remove} disabled={saving} style={{ marginTop: space.md }} /> : null}
    </Screen>
  );
}

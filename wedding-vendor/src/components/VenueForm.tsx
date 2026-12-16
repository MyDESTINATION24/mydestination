import React, { useState } from 'react';
import { Field, Button, Card, Screen, T } from './ui';
import { PhotoBox } from './PhotoBox';
import Select from './Select';
import { useToast } from './toast';
import { colors, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { digits, fetchDestinations, toOptions } from '@/lib/forms';
import { useApi } from '@/lib/useApi';
import { Edge } from 'react-native-safe-area-context';

const TYPES = ['Palace', 'Resort', 'Banquet', 'Farmhouse', 'Heritage Haveli'];

/** Website AddVenue, for a new venue or (with `venue`) an existing one. */
export default function VenueForm({ venue, onSaved, edges }: { venue?: any; onSaved: () => void; edges?: Edge[] }) {
  const toast = useToast();
  const places = useApi(fetchDestinations);
  const [form, setForm] = useState({
    name: String(venue?.name || ''),
    destinationId: String(venue?.destination?._id || venue?.destination || ''),
    type: String(venue?.type || 'Resort'),
    capacity: venue?.capacity ? String(venue.capacity) : '',
    pricePerDay: venue?.pricePerDay ? String(venue.pricePerDay) : '',
    description: String(venue?.description || ''),
    image: String(venue?.image || ''),
  });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const need = (ok: any, message: string) => (touched && !ok ? message : '');

  const submit = async () => {
    setTouched(true);
    if (!form.name.trim() || !form.destinationId || !Number(form.capacity) || !Number(form.pricePerDay) || !form.description.trim() || !form.image) {
      return toast('Please fill in the missing details.', 'error');
    }
    setBusy(true);
    try {
      // The four policies have no inputs on the website either; it sends these defaults.
      const payload = {
        ...form,
        name: form.name.trim(),
        capacity: Number(form.capacity),
        pricePerDay: Number(form.pricePerDay),
        amenities: venue?.amenities || [],
        rentalHours: venue?.rentalHours || '12 PM – 12 AM',
        cancellationPolicy: venue?.cancellationPolicy || 'Flexible (4 weeks)',
        outsideCatering: venue?.outsideCatering || 'Permitted',
        alcoholPolicy: venue?.alcoholPolicy || 'Allowed',
      };
      if (venue) {
        // The update endpoint saves `destination`, not `destinationId`.
        await req.put(`/wedding/vendor/venues/${venue._id}`, { ...payload, destination: form.destinationId }, { timeout: 120000 });
        toast('Venue updated and sent for verification again.', 'success');
      } else {
        await req.post('/wedding/vendor/venues', payload, { timeout: 120000 });
        toast('Venue sent for admin verification.', 'success');
      }
      onSaved();
    } catch (e) {
      toast(errorMessage(e, 'Submission failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={edges}>
      <Card>
        <T v="h2" color={colors.maroon}>{venue ? 'Edit Venue' : 'Venue Submission'}</T>
        <T v="small" style={{ marginTop: 4, marginBottom: space.lg }}>
          {venue ? 'Saving changes sends the venue for admin verification again.' : 'Tell us about your property. Our team verifies it before it goes live.'}
        </T>
        <Field label="Venue name *" value={form.name} onChangeText={(name) => set({ name })} placeholder="e.g. Moonlight Palace" error={need(form.name.trim(), 'Venue name is required')} />
        <Select label="Destination *" value={form.destinationId} onChange={(destinationId) => set({ destinationId })} options={(places.data || []).map((d) => ({ value: d._id, label: d.name }))} placeholder={places.loading ? 'Loading…' : 'Select destination'} />
        {places.error ? <T v="small" color={colors.danger} style={{ marginBottom: space.md }} onPress={places.reload}>Could not load destinations. Tap to try again.</T> : null}
        {need(form.destinationId, 'x') ? <T v="small" color={colors.danger} style={{ marginTop: -6, marginBottom: space.md }}>Please select a destination</T> : null}
        <Select label="Venue type *" value={form.type} onChange={(type) => set({ type })} options={toOptions([...TYPES, form.type])} />
        <Field label="Capacity (guests) *" value={form.capacity} onChangeText={(v) => set({ capacity: digits(v, 6) })} keyboardType="number-pad" placeholder="e.g. 500" error={need(Number(form.capacity), 'Capacity is required')} />
        <Field label="Price per day *" left={<T bold color={colors.textMuted}>₹</T>} value={form.pricePerDay} onChangeText={(v) => set({ pricePerDay: digits(v, 9) })} keyboardType="number-pad" placeholder="e.g. 150000" error={need(Number(form.pricePerDay), 'Price is required')} />
        <PhotoBox label="Cover image *" value={form.image} onChange={(v) => set({ image: v || '' })} height={180} error={need(form.image, 'Cover image is required')} />
        <Field label="Description *" value={form.description} onChangeText={(description) => set({ description })} multiline placeholder="Tell us what makes this venue special…" error={need(form.description.trim(), 'Description is required')} />
        <Button title={venue ? 'Save Changes' : 'Submit for Verification'} variant="maroon" onPress={submit} loading={busy} />
      </Card>
    </Screen>
  );
}

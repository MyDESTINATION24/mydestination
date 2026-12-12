import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Switch, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Circle, Fingerprint, ImagePlus, Phone, X } from 'lucide-react-native';
import { Badge, Button, Card, ErrorView, Field, Header, Img, Loading, Screen, SectionTitle, T, statusTone } from '@/components/ui';
import Select from '@/components/Select';
import { colors, radius, rupees, space } from '@/theme';
import { errorMessage, req, unwrap } from '@/lib/api';
import { pickImage } from '@/lib/pickImage';
import { uploadImage } from '@/lib/documents';
import {
  AFTER_RETURN,
  BEFORE_HANDOVER,
  BOOKING_STATUSES,
  PHOTO_SLOTS,
  canRequestEnd,
  completionMissing,
  loadBookings,
  slotImages,
  statusLabel,
  updateBooking,
} from '@/lib/serviceCenter';

const FINGERS = ['LEFT_THUMB', 'LEFT_INDEX', 'LEFT_MIDDLE', 'LEFT_RING', 'LEFT_LITTLE', 'RIGHT_THUMB', 'RIGHT_INDEX', 'RIGHT_MIDDLE', 'RIGHT_RING', 'RIGHT_LITTLE'];
const MODES = [
  { value: 'thumbs_only', label: 'Thumbs only' },
  { value: 'optional', label: 'Optional mix' },
  { value: 'all_ten', label: 'All 10 fingers' },
];
const mergeInspection = (cur: any = {}, patch: any = {}) => ({
  ...cur,
  ...patch,
  beforeHandover: { ...(cur.beforeHandover || {}), ...(patch.beforeHandover || {}) },
  afterReturn: { ...(cur.afterReturn || {}), ...(patch.afterReturn || {}) },
});

/** Website ServiceCenterDashboard booking drawer: job details, inspection, status and biometric consent. */
export default function ServiceCenterBooking() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const [booking, setBooking] = useState<any>(null);
  const [perm, setPerm] = useState<any>({});
  const [staff, setStaff] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState('');
  const [draft, setDraft] = useState({ status: 'pending', assignedStaffId: '', serviceCenterNote: '' });
  const [bio, setBio] = useState({ consentAccepted: false, consentNotes: '', enrollmentMode: 'optional', requiredFingerCount: '', notes: '' });
  const [preview, setPreview] = useState('');

  const apply = (b: any) => {
    setBooking(b);
    setDraft({ status: String(b.status || 'pending'), assignedStaffId: String(b.assignedStaff?.id || b.assignedStaff?._id || b.assignedStaffId || ''), serviceCenterNote: b.serviceCenterNote || '' });
    const m = b.biometrics || {};
    setBio({
      consentAccepted: !!m.consentAccepted,
      consentNotes: m.consentNotes || '',
      enrollmentMode: m.enrollmentMode || 'optional',
      requiredFingerCount: m.requiredFingerCount == null ? '' : String(m.requiredFingerCount),
      notes: m.notes || '',
    });
  };

  useEffect(() => {
    loadBookings()
      .then((d) => {
        const b = d.bookings.find((x: any) => String(x.id || x._id) === String(id));
        if (!b) return setLoadError('Booking not found');
        setPerm(d.permissions);
        setStaff(d.staffOptions);
        apply(b);
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, [id]);

  const inspection = booking?.rentalInspection || {};

  /** PATCH the booking and merge the reply like the website's patchBookingLocal. */
  const patch = async (payload: any, tag = 'save') => {
    setBusy(tag);
    setError('');
    try {
      const updated: any = await updateBooking(id, payload);
      setBooking((cur: any) => {
        const next = { ...cur, ...(updated || {}) };
        next.rentalInspection = updated?.rentalInspection
          ? mergeInspection(cur.rentalInspection, updated.rentalInspection)
          : payload.rentalInspection
            ? mergeInspection(cur.rentalInspection, payload.rentalInspection)
            : cur.rentalInspection;
        next.biometrics = updated?.biometrics || cur.biometrics;
        return next;
      });
      return true;
    } catch (e) {
      setError(errorMessage(e, 'Unable to update booking'));
      return false;
    } finally {
      setBusy('');
    }
  };

  const setLocalInspection = (p: any) => setBooking((cur: any) => ({ ...cur, rentalInspection: mergeInspection(cur.rentalInspection, p) }));

  const photo = async (field: 'beforeConditionImages' | 'afterConditionImages', slot: number) => {
    try {
      const img = await pickImage(true, { quality: 0.6 });
      if (!img) return;
      setBusy(`${field}:${slot}`);
      const url = await uploadImage(img.dataUrl, 'service-center-condition');
      const images = slotImages(inspection[field]);
      images[slot] = url;
      await patch({ rentalInspection: { [field]: images } }, `${field}:${slot}`);
    } catch (e) {
      setError(errorMessage(e, 'Unable to upload condition image'));
      setBusy('');
    }
  };
  const removePhoto = (field: string, slot: number) => {
    const images = slotImages(inspection[field]);
    images[slot] = '';
    patch({ rentalInspection: { [field]: images } }, `${field}:${slot}`);
  };

  const saveDraft = async () => {
    if (draft.status === 'completed') {
      const missing = completionMissing(booking);
      if (missing.length) return setError(`Before marking this booking as completed, finish the Return Inspection section: ${missing.join(', ')}.`);
    }
    const payload: any = { status: draft.status, serviceCenterNote: draft.serviceCenterNote };
    if (draft.status === 'completed') payload.rentalInspection = booking.rentalInspection;
    if (perm.canAssignBookings) payload.assignedStaffId = draft.assignedStaffId;
    if (await patch(payload)) Alert.alert('Saved', 'Booking updated.');
  };

  const complete = async () => {
    const missing = completionMissing(booking);
    if (missing.length) return setError(`Before marking this booking as completed, finish the Return Inspection section: ${missing.join(', ')}.`);
    if (await patch({ status: 'completed', rentalInspection: booking.rentalInspection }, 'complete')) setDraft((d) => ({ ...d, status: 'completed' }));
  };

  const saveBio = async () => {
    const n = bio.requiredFingerCount === '' ? 0 : Number(bio.requiredFingerCount);
    if (!Number.isInteger(n) || n < 0 || n > 10) return setError('Target finger count must be between 0 and 10');
    setBusy('bio');
    setError('');
    try {
      const body = await req.patch(`/drivers/service-center/bookings/${id}/biometrics`, { ...bio, requiredFingerCount: n });
      const u: any = unwrap(body);
      const b = u?.booking || u;
      if (b?.biometrics) setBooking((cur: any) => ({ ...cur, biometrics: b.biometrics }));
      Alert.alert('Saved', 'Biometric consent saved.');
    } catch (e) {
      setError(errorMessage(e, 'Unable to save biometric settings'));
    } finally {
      setBusy('');
    }
  };

  if (loadError) return <ErrorView message={loadError} />;
  if (!booking) return <Loading />;

  const status = String(booking.status || 'pending');
  const closed = ['completed', 'cancelled'].includes(status);
  const docs = booking.customerDocuments || {};
  const bioState = booking.biometrics || {};
  const enrolled = new Set(Array.isArray(bioState.enrolledFingerCodes) ? bioState.enrolledFingerCodes : []);

  const checklist = (section: 'beforeHandover' | 'afterReturn', items: { key: string; label: string }[]) =>
    items.map((it) => {
      const on = inspection[section]?.[it.key] === true;
      return (
        <Pressable
          key={it.key}
          disabled={closed}
          onPress={() => {
            setLocalInspection({ [section]: { [it.key]: !on } });
            patch({ rentalInspection: { [section]: { [it.key]: !on } } }, `${section}.${it.key}`);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 }}
        >
          {on ? <CheckCircle2 size={20} color={colors.success} /> : <Circle size={20} color={colors.textFaint} />}
          <T color={on ? colors.text : colors.textMuted}>{it.label}</T>
        </Pressable>
      );
    });

  const textField = (label: string, key: string, numeric = false, multiline = false) => (
    <Field
      label={label}
      value={inspection[key] == null ? '' : String(inspection[key])}
      editable={!closed}
      multiline={multiline}
      keyboardType={numeric ? 'number-pad' : 'default'}
      onChangeText={(v) => setLocalInspection({ [key]: numeric ? v.replace(/\D/g, '') : v })}
      onEndEditing={(e) => patch({ rentalInspection: { [key]: e.nativeEvent.text } }, key)}
    />
  );

  const photos = (field: 'beforeConditionImages' | 'afterConditionImages') => {
    const imgs = slotImages(inspection[field]);
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {PHOTO_SLOTS.map((s, i) => (
          <View key={s.key} style={{ width: '31%' }}>
            <Pressable
              disabled={closed || !!busy}
              onPress={() => (imgs[i] ? setPreview(imgs[i]) : photo(field, i))}
              style={{ height: 80, borderRadius: radius.md, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
            >
              {imgs[i] ? <Img uri={imgs[i]} style={{ width: '100%', height: '100%' }} /> : <ImagePlus size={20} color={colors.textFaint} />}
              {busy === `${field}:${i}` ? <ActivityIndicator color={colors.white} style={{ position: 'absolute' }} /> : null}
            </Pressable>
            {imgs[i] && !closed ? (
              <Pressable onPress={() => removePhoto(field, i)} hitSlop={6} style={{ position: 'absolute', top: 4, right: 4, backgroundColor: colors.white, borderRadius: 10 }}>
                <X size={14} color={colors.danger} />
              </Pressable>
            ) : null}
            <T v="tiny" center lines={1}>
              {s.label}
            </T>
          </View>
        ))}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={booking.vehicleName || 'Booking'} subtitle={booking.bookingReference || undefined} />
      <Screen contentStyle={{ padding: space.lg, gap: space.md }}>
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T v="h2" style={{ flex: 1 }}>
              {rupees(booking.totalCost)}
            </T>
            <Badge label={statusLabel(status)} tone={statusTone(status)} />
          </View>
          <T v="small">Pickup {booking.pickupDateTime ? new Date(booking.pickupDateTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-'}</T>
          {booking.packageLabel || booking.selectedPackage?.label ? <T v="small">Package {booking.packageLabel || booking.selectedPackage?.label}</T> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <T bold>{booking.customer?.name || 'N/A'}</T>
              <T v="small">{booking.customer?.phone || 'N/A'}</T>
            </View>
            {booking.customer?.phone ? (
              <Pressable onPress={() => Linking.openURL(`tel:${booking.customer.phone}`)} style={{ padding: 10, borderRadius: 20, backgroundColor: colors.successSoft }}>
                <Phone size={18} color={colors.success} />
              </Pressable>
            ) : null}
          </View>
        </Card>

        <Card>
          <SectionTitle title="Customer documents" />
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            {[
              ['Driving License', docs.drivingLicense?.imageUrl],
              ['Aadhaar Card', docs.aadhaarCard?.imageUrl],
            ].map(([label, url]) => (
              <Pressable key={label} disabled={!url} onPress={() => setPreview(String(url))} style={{ flex: 1, gap: 4 }}>
                <View style={{ height: 90, borderRadius: radius.md, backgroundColor: colors.primarySoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                  {url ? <Img uri={String(url)} style={{ width: '100%', height: '100%' }} /> : <T v="tiny">Not uploaded</T>}
                </View>
                <T v="tiny" center>
                  {label}
                </T>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card>
          <SectionTitle title="Handover inspection" />
          {checklist('beforeHandover', BEFORE_HANDOVER)}
          {textField('Pickup KM reading', 'pickupMeterReading', true)}
          {textField('Pickup fuel level', 'pickupFuelLevel')}
          <T v="small" bold style={{ marginBottom: 6 }}>
            Before photos
          </T>
          {photos('beforeConditionImages')}
        </Card>

        <Card>
          <SectionTitle title="Return inspection" />
          {checklist('afterReturn', AFTER_RETURN)}
          {textField('Return KM reading', 'returnMeterReading', true)}
          {textField('Return fuel level', 'returnFuelLevel')}
          {textField('Return notes', 'returnNotes', false, true)}
          <T v="small" bold style={{ marginBottom: 6 }}>
            Return photos
          </T>
          {photos('afterConditionImages')}
        </Card>

        <Card>
          <SectionTitle title="Job status" />
          <Select label="Status" value={draft.status} options={BOOKING_STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))} onChange={(v) => setDraft((d) => ({ ...d, status: v }))} />
          {perm.canAssignBookings ? (
            <Select
              label="Assigned staff"
              value={draft.assignedStaffId}
              options={[{ value: '', label: 'Unassigned' }, ...staff.map((s: any) => ({ value: String(s.id || s._id), label: s.name || s.phone }))]}
              onChange={(v) => setDraft((d) => ({ ...d, assignedStaffId: v }))}
            />
          ) : null}
          <Field label="Service center note" value={draft.serviceCenterNote} multiline onChangeText={(v) => setDraft((d) => ({ ...d, serviceCenterNote: v }))} />
          <Button title="Save job" loading={busy === 'save'} onPress={saveDraft} />
          {canRequestEnd(booking) ? <Button title="Request end ride" variant="outline" style={{ marginTop: space.sm }} loading={busy === 'end'} onPress={() => patch({ status: 'end_requested' }, 'end')} /> : null}
          {!closed ? <Button title="Complete ride" variant="secondary" style={{ marginTop: space.sm }} loading={busy === 'complete'} onPress={complete} /> : null}
        </Card>

        <Card>
          <SectionTitle title="Biometric enrollment" />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: space.sm }}>
            <T style={{ flex: 1 }}>Customer consent accepted</T>
            <Switch value={bio.consentAccepted} onValueChange={(v) => setBio((b) => ({ ...b, consentAccepted: v }))} trackColor={{ true: colors.success }} />
          </View>
          <Field label="Consent notes" value={bio.consentNotes} onChangeText={(v) => setBio((b) => ({ ...b, consentNotes: v }))} />
          <Select label="Enrollment mode" value={bio.enrollmentMode} options={MODES} onChange={(v) => setBio((b) => ({ ...b, enrollmentMode: v }))} />
          <Field label="Target finger count (0-10)" value={bio.requiredFingerCount} keyboardType="number-pad" onChangeText={(v) => setBio((b) => ({ ...b, requiredFingerCount: v.replace(/\D/g, '').slice(0, 2) }))} />
          <Field label="Notes" value={bio.notes} onChangeText={(v) => setBio((b) => ({ ...b, notes: v }))} />
          <Button title="Save consent" variant="outline" loading={busy === 'bio'} onPress={saveBio} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.md }}>
            {FINGERS.map((f) => (
              <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: enrolled.has(f) ? colors.successSoft : colors.primarySoft }}>
                <Fingerprint size={12} color={enrolled.has(f) ? colors.success : colors.textFaint} />
                <T v="tiny">{f.replace('_', ' ').toLowerCase()}</T>
              </View>
            ))}
          </View>
          <T v="tiny" style={{ marginTop: space.sm }}>
            {bioState.enrolledFingerCount || 0} enrolled. Fingerprint capture needs the USB scanner and runs from the service center web panel.
          </T>
        </Card>

        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </Screen>
      {preview ? (
        <Pressable onPress={() => setPreview('')} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: space.lg }}>
          <Img uri={preview} style={{ width: '100%', height: '70%' }} fit="contain" />
        </Pressable>
      ) : null}
    </View>
  );
}

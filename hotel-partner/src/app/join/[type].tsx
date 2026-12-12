import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { CheckCircle } from 'lucide-react-native';
import { Button, ErrorView, Header, Loading, Row, Screen, T } from '@/components/ui';
import { StepProps } from '@/components/wizard/common';
import { StepAmenities, StepBasic, StepDocuments, StepImages, StepLocation, StepNearby, StepReview, StepRules } from '@/components/wizard/steps';
import { StepRooms } from '@/components/wizard/rooms';
import { colors, radius, space } from '@/theme';
import { errorMessage, req } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { blankForm, formFromProperty, PropertyForm, RoomType, submitProperty, validateStep } from '@/lib/propertyForm';
import { DEFAULT_TITLES, isPropertyType, STEPS, StepKey, TYPE_CONFIG } from '@/lib/propertyTypes';
import { storage } from '@/lib/storage';

const STEP_VIEWS: Record<StepKey, (p: StepProps) => React.ReactNode> = {
  basic: StepBasic,
  location: StepLocation,
  amenities: StepAmenities,
  nearby: StepNearby,
  images: StepImages,
  rooms: StepRooms,
  rules: StepRules,
  documents: StepDocuments,
  review: StepReview,
};

/**
 * The website's six Add{Type}Wizard pages as one 9-step flow:
 * basic → location → amenities → nearby → images → rooms → rules → documents → review.
 * New properties keep a draft on the phone (website localStorage draft);
 * `?id=` edits an existing one (property update + room-type sync).
 */
export default function PropertyWizard() {
  const params = useLocalSearchParams<{ type: string; id?: string }>();
  const { token } = useAuth();
  const type = isPropertyType(params.type) ? params.type : null;
  const cfg = type ? TYPE_CONFIG[type] : null;
  const editId = params.id ? String(params.id) : '';
  const draftKey = `md_partner_draft_${type}`;

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<PropertyForm | null>(cfg && !editId ? blankForm(cfg) : null);
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [originalRoomIds, setOriginalRoomIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(!!editId || !!cfg);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const draftReady = useRef(false);

  // Load the property to edit, or a saved draft.
  useEffect(() => {
    if (!cfg) return;
    let alive = true;
    (async () => {
      try {
        if (editId) {
          const res = await req.get(`/properties/${editId}`);
          const { form: f, rooms: r } = formFromProperty(cfg, res);
          if (!alive) return;
          setForm(f);
          setRooms(r);
          setOriginalRoomIds(r.map((x) => x.backendId!).filter(Boolean));
        } else {
          const draft = await storage.getJSON<{ step: number; form: PropertyForm; rooms: RoomType[] }>(draftKey);
          if (!alive) return;
          if (draft?.form) {
            setForm({ ...blankForm(cfg), ...draft.form });
            setRooms(draft.rooms || []);
            setStep(Math.min(Math.max(0, draft.step || 0), STEPS.length - 1));
          }
          draftReady.current = true;
        }
      } catch (e) {
        if (alive) setLoadError(errorMessage(e, 'Failed to load property details'));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, editId]);

  // Save the draft a moment after each change (new properties only).
  useEffect(() => {
    if (editId || !form || !draftReady.current || done) return;
    const t = setTimeout(() => storage.setJSON(draftKey, { step, form, rooms }).catch(() => {}), 800);
    return () => clearTimeout(t);
  }, [step, form, rooms, editId, draftKey, done]);

  if (!token) return <Redirect href="/login" />;
  if (!cfg || !type) return <Redirect href="/join" />;
  if (loading) return <Loading label="Loading…" />;
  if (loadError || !form) return <ErrorView message={loadError || 'Could not open the form'} onRetry={() => router.replace(`/join/${type}${editId ? `?id=${editId}` : ''}`)} />;

  const key = STEPS[step];
  const title = cfg.titles?.[key] || DEFAULT_TITLES[key];
  const set = (patch: Partial<PropertyForm>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const View_ = STEP_VIEWS[key];

  const exit = () => {
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/properties'));
    if (editId) return leave();
    Alert.alert('Leave the form?', 'Your progress is saved as a draft on this phone.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Discard draft',
        style: 'destructive',
        onPress: () => {
          storage.remove(draftKey).catch(() => {});
          leave();
        },
      },
      { text: 'Keep draft & leave', onPress: leave },
    ]);
  };

  const back = () => {
    setError('');
    if (step > 0) setStep(step - 1);
    else exit();
  };

  const next = async () => {
    const msg = validateStep(key, cfg, form, rooms);
    if (msg) return setError(msg);
    setError('');
    if (key !== 'review') return setStep(step + 1);
    setSubmitting(true);
    try {
      await submitProperty(type, form, rooms, editId ? { id: editId, originalRoomIds } : undefined);
      if (!editId) await storage.remove(draftKey).catch(() => {});
      setDone(true);
    } catch (e) {
      setError(errorMessage(e, 'Failed to submit property'));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <View style={styles.doneIcon}>
            <CheckCircle size={44} color={colors.success} />
          </View>
          <T v="h2" center>{editId ? 'Property updated' : 'Property submitted'}</T>
          <T v="small" center>
            {editId ? 'Your changes are saved.' : `${form.propertyName} has been sent for verification. We'll notify you once it is approved and live.`}
          </T>
          <Button title="Go to my properties" onPress={() => router.replace('/(tabs)/properties')} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
        </View>
      </Screen>
    );
  }

  return (
    <>
      <Header title={`${editId ? 'Edit' : 'Add'} ${cfg.label} · ${title}`} subtitle={`Step ${step + 1} of ${STEPS.length}`} onBack={back} />
      <View style={{ height: 3, backgroundColor: colors.border }}>
        <View style={{ height: 3, width: `${((step + 1) / STEPS.length) * 100}%`, backgroundColor: colors.primary }} />
      </View>
      <Screen
        footer={
          <Row>
            {step > 0 ? <Button title="Back" variant="secondary" onPress={back} style={{ paddingHorizontal: space.xl }} /> : null}
            <Button title={key === 'review' ? (editId ? 'Save changes' : 'Submit property') : 'Next'} onPress={next} loading={submitting} style={{ flex: 1 }} />
          </Row>
        }
      >
        <T v="h2" style={{ marginBottom: space.md }}>{title}</T>
        {error ? (
          <View style={styles.error}>
            <T v="small" bold color={colors.danger}>{error}</T>
          </View>
        ) : null}
        <View_ cfg={cfg} form={form} set={set} rooms={rooms} setRooms={setRooms} setError={setError} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  doneIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.successSoft, alignItems: 'center', justifyContent: 'center' },
});

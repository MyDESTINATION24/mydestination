import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Check, PartyPopper } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import { Button, Card, Field, Header, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { W, WButton } from '@/components/wedding/kit';
import { EMAIL_RE } from '@/components/wedding/forms';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { prettyDate } from '@/lib/hotelPricing';
import { ENQUIRY_SERVICES, wedding } from '@/lib/weddingApi';
import { colors, radius, space } from '@/theme';

const STEP_LABELS = ['Event details', 'Services', 'Contact'];

/** Three-step "Plan your dream wedding" form (WeddingEnquiryPage). */
export default function WeddingEnquiry() {
  const params = useLocalSearchParams<{ destination?: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [form, setForm] = useState({
    eventDate: '',
    guestCount: '',
    destination: params.destination ? String(params.destination) : '',
    budgetRange: '',
    selectedServices: [] as string[],
    name: String(user?.name || '').replace(/[^a-zA-Z\s]/g, ''),
    email: user?.email || '',
    phone: String(user?.phone || '').replace(/\D/g, '').slice(-10),
    notes: '',
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const emailBad = !!form.email && !EMAIL_RE.test(form.email);
  const phoneBad = !!form.phone && form.phone.length !== 10;

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) return toast('Please fill in your name, email and phone', 'error');
    if (emailBad || phoneBad) return toast('Please check your email and phone number', 'error');
    setBusy(true);
    try {
      await wedding.createEnquiry(form);
      setDone(true);
    } catch (e) {
      toast(errorMessage(e, 'Failed to submit enquiry. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: W.soft }}>
        <Header title="Enquiry" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.md }}>
          <View style={styles.doneIcon}>
            <PartyPopper size={44} color={colors.white} />
          </View>
          <T v="h1" center>
            Enquiry submitted!
          </T>
          <T center v="small">
            Thank you for your interest. Our team will reach out to you within 24 hours.
          </T>
          <WButton title="View my enquiries" style={{ alignSelf: 'stretch', marginTop: space.lg }} onPress={() => router.replace('/wedding/my-enquiries')} />
          <Button title="Back to weddings" variant="ghost" onPress={() => router.replace('/wedding')} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Header title="Plan your dream wedding" subtitle="Tell us about your vision" />
      <Screen
        style={{ backgroundColor: W.soft }}
        footer={
          <Row gap={space.md}>
            {step > 1 ? <WButton title="Back" variant="secondary" style={{ flex: 1 }} onPress={() => setStep(step - 1)} disabled={busy} /> : null}
            {step < 3 ? <WButton title="Next" style={{ flex: 1 }} onPress={() => setStep(step + 1)} /> : <WButton title="Submit enquiry" style={{ flex: 1 }} loading={busy} onPress={submit} />}
          </Row>
        }
      >
        {/* Step indicator */}
        <Row gap={0} style={{ marginBottom: 6 }}>
          {[1, 2, 3].map((s) => (
            <React.Fragment key={s}>
              <View style={[styles.dot, step >= s && { backgroundColor: W.primary }]}>
                {step > s ? <Check size={16} color={colors.white} /> : <T bold color={step >= s ? colors.white : colors.textMuted}>{s}</T>}
              </View>
              {s < 3 ? <View style={[styles.line, step > s && { backgroundColor: W.primary }]} /> : null}
            </React.Fragment>
          ))}
        </Row>
        <Row style={{ justifyContent: 'space-between', marginBottom: space.lg }}>
          {STEP_LABELS.map((l) => (
            <T key={l} v="tiny">
              {l}
            </T>
          ))}
        </Row>

        <Card>
          {step === 1 ? (
            <>
              <T v="small" bold color={colors.text} style={{ marginBottom: 6 }}>
                Event date
              </T>
              <Pressable onPress={() => setDateOpen(true)} style={styles.dateBtn}>
                <CalendarDays size={18} color={W.primary} />
                <T color={form.eventDate ? colors.text : colors.textFaint}>{form.eventDate ? prettyDate(form.eventDate) : 'Pick a date'}</T>
              </Pressable>
              <Field
                label="Expected guest count"
                placeholder="e.g. 500"
                keyboardType="number-pad"
                value={form.guestCount.replace(/\+$/, '')}
                onChangeText={(v) => {
                  const n = v.replace(/\D/g, '');
                  set({ guestCount: n ? `${n}+` : '' });
                }}
                right={form.guestCount ? <T bold>+</T> : undefined}
              />
              <Field label="Preferred destination" placeholder="e.g. Jaipur, Goa, Udaipur" value={form.destination} onChangeText={(destination) => set({ destination })} />
            </>
          ) : step === 2 ? (
            <>
              <Field
                label="Budget"
                placeholder="e.g. 5L or 50K - 1L"
                value={form.budgetRange}
                autoCapitalize="characters"
                onChangeText={(v) => {
                  if (v === '' || /^[0-9]+[ \t]*[lLkK]?[ \t]*(-[ \t]*([0-9]+[ \t]*[lLkK]?)?)?$/.test(v)) set({ budgetRange: v });
                }}
              />
              <T v="small" bold color={colors.text} style={{ marginBottom: space.sm }}>
                Services needed
              </T>
              <View style={styles.services}>
                {ENQUIRY_SERVICES.map((s) => {
                  const on = form.selectedServices.includes(s);
                  return (
                    <Pressable
                      key={s}
                      // Functional update: quick taps on two chips must not overwrite each other.
                      onPress={() =>
                        setForm((f) => ({
                          ...f,
                          selectedServices: f.selectedServices.includes(s) ? f.selectedServices.filter((x) => x !== s) : [...f.selectedServices, s],
                        }))
                      }
                      style={[styles.service, on && { backgroundColor: W.primary, borderColor: W.primary }]}
                    >
                      <Row gap={6}>
                        {on ? <Check size={14} color={colors.white} /> : null}
                        <T v="small" bold color={on ? colors.white : colors.textMuted}>
                          {s}
                        </T>
                      </Row>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Field label="Your name" placeholder="Full name" value={form.name} onChangeText={(v) => /^[a-zA-Z\s]*$/.test(v) && set({ name: v })} />
              <Field
                label="Email"
                placeholder="e.g. example@gmail.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                onChangeText={(email) => set({ email: email.trim() })}
                error={emailBad ? 'Please enter a valid email (e.g. @gmail.com)' : undefined}
              />
              <Field
                label="Phone"
                placeholder="10-digit mobile number"
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={(v) => set({ phone: v.replace(/\D/g, '').slice(0, 10) })}
                error={phoneBad ? 'Phone number must be exactly 10 digits.' : undefined}
              />
              <Field label="Additional notes" placeholder="Any special requirements..." value={form.notes} onChangeText={(notes) => set({ notes })} multiline />
            </>
          )}
        </Card>
      </Screen>
      <DateRangePicker
        visible={dateOpen}
        mode="single"
        title="Event date"
        months={24}
        initialStart={form.eventDate || undefined}
        onClose={() => setDateOpen(false)}
        onConfirm={(d) => {
          set({ eventDate: d });
          setDateOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, height: 4, backgroundColor: '#E5E7EB', borderRadius: 2 },
  dateBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: space.md, marginBottom: space.md },
  services: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  service: { width: '48%', paddingVertical: 12, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  doneIcon: { width: 96, height: 96, borderRadius: 48, backgroundColor: W.primary, alignItems: 'center', justifyContent: 'center' },
});

import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, CalendarDays, Image as ImageIcon, MapPin, Play, Send, Star } from 'lucide-react-native';
import DateRangePicker from '@/components/DateRangePicker';
import SegmentTabs from '@/components/SegmentTabs';
import { Card, Empty, ErrorView, Field, Img, Loading, Row, Screen, T } from '@/components/ui';
import { useToast } from '@/components/toast';
import { FALLBACK_IMG, Lightbox, ReviewCard, StarInput, Stars, W, WButton } from '@/components/wedding/kit';
import { EMAIL_RE } from '@/components/wedding/forms';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { prettyDate } from '@/lib/hotelPricing';
import { wedding } from '@/lib/weddingApi';
import { useApi } from '@/lib/useApi';
import { colors, radius, space } from '@/theme';

type Tab = 'projects' | 'about' | 'reviews';
type Sub = 'portfolio' | 'albums' | 'videos';

const unwrap = (d: any) => (d?.data && !d?.name ? d.data : d);
const youtubeId = (url: string) => String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([^&?/]+)/)?.[1] || null;
const isVenue = (v: any) => !!(v?.isVenue || v?.capacity);

/** Vendor or venue (the website tries the vendor first, then the venue). */
export default function VendorDetail() {
  const { vendorId } = useLocalSearchParams<{ vendorId: string }>();
  const { width } = useWindowDimensions();
  const data = useApi(async () => {
    let v: any = null;
    try {
      v = unwrap(await wedding.vendor(vendorId));
    } catch {
      v = unwrap(await wedding.venue(vendorId));
    }
    if (!v?.name) v = unwrap(await wedding.venue(vendorId).catch(() => null)) || v;
    const reviews = v ? await wedding.reviews(vendorId).catch(() => []) : [];
    return { vendor: v, reviews };
  }, [vendorId]);
  const [tab, setTab] = useState<Tab>('projects');
  const [sub, setSub] = useState<Sub>('portfolio');
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const counted = useRef(false);

  const vendor = data.data?.vendor;
  useEffect(() => {
    if (vendor && !counted.current) {
      counted.current = true;
      wedding.incrementView(isVenue(vendor) ? 'venue' : 'vendor', String(vendorId || vendor._id));
    }
  }, [vendor, vendorId]);

  if (data.loading) return <Loading label="Loading..." />;
  if (data.error || !vendor) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: W.soft }}>
        {data.error ? <ErrorView message={data.error} onRetry={data.reload} /> : <Empty title="Not found" action="Go back" onAction={() => router.replace('/wedding/vendors')} />}
      </SafeAreaView>
    );
  }
  const reviews: any[] = data.data?.reviews || [];
  const gallery: string[] = vendor.images?.length ? vendor.images : [vendor.image || vendor.coverImage || FALLBACK_IMG];
  const portfolio: string[] = vendor.portfolio?.length ? vendor.portfolio : gallery;
  const albums: any[] = Array.isArray(vendor.albums) ? vendor.albums : [];
  const videos = (Array.isArray(vendor.videos) ? vendor.videos : []).map((u: string) => ({ url: u, id: youtubeId(u) })).filter((x: any) => x.id);
  const tile = (width - space.lg * 4 - space.sm * 2) / 3;
  const open = (images: string[], index = 0) => images.length && setLightbox({ images, index });

  return (
    <View style={{ flex: 1, backgroundColor: W.soft }}>
      <Screen style={{ backgroundColor: W.soft }} contentStyle={{ paddingTop: 0 }} refreshing={data.refreshing} onRefresh={data.refresh}>
        {/* Hero */}
        <Pressable onPress={() => open(gallery)} style={[styles.hero, { marginHorizontal: -space.lg }]}>
          <Img uri={gallery[0]} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
          <SafeAreaView edges={['top']} style={{ position: 'absolute', left: space.md, top: 0 }}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/wedding/vendors'))} style={[styles.round, { marginTop: space.sm }]} accessibilityLabel="Back">
              <ArrowLeft size={20} color={colors.white} />
            </Pressable>
          </SafeAreaView>
          {gallery.length > 1 ? (
            <Row gap={4} style={styles.photos}>
              <ImageIcon size={12} color={colors.text} />
              <T v="tiny" bold color={colors.text}>
                {gallery.length} photos
              </T>
            </Row>
          ) : null}
          <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg }}>
            <T v="h1" color={colors.white}>
              {vendor.name}
            </T>
            <Row gap={12} style={{ flexWrap: 'wrap', marginTop: 4 }}>
              {vendor.location || vendor.destination?.name ? (
                <Row gap={4}>
                  <MapPin size={14} color="#F1F5F9" />
                  <T v="small" color="#F1F5F9">
                    {vendor.location || vendor.destination?.name}
                  </T>
                </Row>
              ) : null}
              <Row gap={4}>
                <Star size={14} color="#FACC15" fill="#FACC15" />
                <T v="small" color="#F1F5F9">
                  {vendor.rating || '5.0'} ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                </T>
              </Row>
            </Row>
          </View>
        </Pressable>

        <View style={{ marginTop: space.lg }}>
          <SegmentTabs
            tabs={[
              { id: 'projects', label: 'Projects' },
              { id: 'about', label: 'About' },
              { id: 'reviews', label: 'Reviews' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>

        <Card style={{ marginTop: space.md }}>
          {tab === 'projects' ? (
            <>
              <Row gap={16} style={{ marginBottom: space.md }}>
                {(['portfolio', 'albums', 'videos'] as Sub[]).map((s) => (
                  <Pressable key={s} onPress={() => setSub(s)} style={[styles.subTab, sub === s && { borderBottomColor: W.primary }]}>
                    <T v="tiny" bold color={sub === s ? W.primary : colors.textFaint} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                      {s}
                    </T>
                  </Pressable>
                ))}
              </Row>
              {sub === 'portfolio' ? (
                <View style={styles.grid}>
                  {portfolio.map((img, i) => (
                    <Pressable key={`${i}-${img}`} onPress={() => open(portfolio, i)}>
                      <Img uri={img} style={{ width: tile, height: tile, borderRadius: radius.sm }} />
                    </Pressable>
                  ))}
                </View>
              ) : sub === 'albums' ? (
                albums.length ? (
                  <View style={{ gap: space.lg }}>
                    {albums.map((a, i) => (
                      <Pressable key={i} onPress={() => open(a.images || [])}>
                        <Img uri={a.cover || a.images?.[0] || FALLBACK_IMG} style={{ height: 160, borderRadius: radius.md }} />
                        <T bold style={{ marginTop: 6 }}>
                          {a.name}
                        </T>
                        <T v="tiny">{a.images?.length || 0} photos</T>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <T v="small" center style={{ paddingVertical: space.xl, fontStyle: 'italic' }}>
                    No albums added yet.
                  </T>
                )
              ) : videos.length ? (
                <View style={{ gap: space.md }}>
                  {videos.map((v: any, i: number) => (
                    <Pressable key={i} onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${v.id}`)} style={styles.video}>
                      <Img uri={`https://img.youtube.com/vi/${v.id}/hqdefault.jpg`} style={StyleSheet.absoluteFill} />
                      <View style={styles.play}>
                        <Play size={22} color={colors.white} fill={colors.white} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <T v="small" center style={{ paddingVertical: space.xl, fontStyle: 'italic' }}>
                  No videos added yet.
                </T>
              )}
            </>
          ) : tab === 'about' ? (
            <About vendor={vendor} />
          ) : (
            <Reviews vendor={vendor} reviews={reviews} onPosted={data.refresh} />
          )}
        </Card>

        <EnquiryCard vendor={vendor} />
      </Screen>
      <Lightbox images={lightbox?.images || []} index={lightbox ? lightbox.index : null} onClose={() => setLightbox(null)} />
    </View>
  );
}

function About({ vendor: v }: { vendor: any }) {
  const pkg = typeof v.price === 'object' && v.price ? v.price : null;
  return (
    <View style={{ gap: space.md }}>
      <T v="h3">About {v.name}</T>
      <T v="small" style={{ lineHeight: 21 }}>
        {v.about || v.description || 'Leading professional in the wedding industry.'}
      </T>
      {pkg && (pkg.baseFeatures || pkg.premiumFeatures) ? (
        <View style={{ gap: space.md, marginTop: space.sm }}>
          <T bold>📋 Package details</T>
          {pkg.baseFeatures ? (
            <View style={[styles.pkg, { backgroundColor: colors.bg, borderTopColor: '#CBD5E1' }]}>
              <T bold style={{ textTransform: 'uppercase', marginBottom: 4 }}>
                Base package
              </T>
              <T v="small">{pkg.baseFeatures}</T>
            </View>
          ) : null}
          {pkg.premiumFeatures ? (
            <View style={[styles.pkg, { backgroundColor: '#FFFBEB', borderTopColor: '#FBBF24' }]}>
              <T bold color="#78350F" style={{ textTransform: 'uppercase', marginBottom: 4 }}>
                👑 Premium package
              </T>
              <T v="small" color="#78350F">
                {pkg.premiumFeatures}
              </T>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Reviews({ vendor, reviews, onPosted }: { vendor: any; reviews: any[]; onPosted: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const [visible, setVisible] = useState(3);
  const [rating, setRating] = useState(0);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const nameBad = name.length > 0 && !/^[A-Za-z\s.'-]{3,}$/.test(name);
  const emailBad = email.length > 0 && !EMAIL_RE.test(email);
  const avg = Number(vendor.rating) || 5;

  const submit = async () => {
    if (!rating || !comment.trim() || !name.trim() || !email.trim()) return toast('Rating, name, email and comment are required', 'error');
    if (nameBad || emailBad) return toast('Please provide a valid name and email', 'error');
    setBusy(true);
    try {
      await wedding.createReview({ targetId: String(vendor._id), targetType: vendor.capacity ? 'Venue' : 'Vendor', rating, comment, name, email });
      toast('Review submitted!', 'success');
      setRating(0);
      setComment('');
      onPosted();
    } catch (e) {
      toast(errorMessage(e, 'Could not submit your review'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Row gap={space.lg} style={styles.summary}>
        <View style={{ alignItems: 'center' }}>
          <T style={{ fontSize: 38, fontWeight: '900' }}>{vendor.rating || '5.0'}</T>
          <Stars rating={avg} color="#F04E5E" />
          <T v="tiny" style={{ marginTop: 4 }}>
            {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
          </T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          {[5, 4, 3, 2, 1].map((s) => {
            const count = reviews.filter((r) => Number(r.rating) === s).length;
            const pct = reviews.length ? (count / reviews.length) * 100 : 0;
            return (
              <Row key={s} gap={6}>
                <T v="tiny" bold style={{ width: 10 }}>
                  {s}
                </T>
                <View style={styles.barBg}>
                  <View style={{ width: `${pct}%`, height: '100%', backgroundColor: W.primary }} />
                </View>
                <T v="tiny" style={{ width: 22, textAlign: 'right' }}>
                  {count}
                </T>
              </Row>
            );
          })}
        </View>
      </Row>

      {reviews.slice(0, visible).map((r, i) => (
        <ReviewCard key={r._id || i} review={r} />
      ))}
      {!reviews.length ? (
        <T v="small" style={{ fontStyle: 'italic', marginVertical: space.md }}>
          No reviews yet. Be the first to review!
        </T>
      ) : null}
      {reviews.length > visible ? <WButton title="Read more reviews" variant="secondary" small style={{ marginTop: space.md }} onPress={() => setVisible(reviews.length)} /> : null}

      <View style={[styles.summary, { marginTop: space.lg, display: 'flex' }]}>
        <T bold style={{ marginBottom: space.sm }}>
          Write a review
        </T>
        <StarInput value={rating} onChange={setRating} />
        <View style={{ height: space.md }} />
        <Field placeholder="Your name" value={name} onChangeText={setName} error={nameBad ? 'At least 3 letters' : undefined} />
        <Field placeholder="Your email" value={email} onChangeText={(v) => setEmail(v.trim())} keyboardType="email-address" autoCapitalize="none" error={emailBad ? 'Enter a valid email' : undefined} />
        <Field placeholder="Your experience..." value={comment} onChangeText={setComment} multiline />
        <WButton title="Submit review" loading={busy} onPress={submit} />
      </View>
    </View>
  );
}

function EnquiryCard({ vendor: v }: { vendor: any }) {
  const toast = useToast();
  const { user } = useAuth();
  const pkg = typeof v.price === 'object' && v.price ? v.price : null;
  const empty = { name: user?.name || '', phone: String(user?.phone || '').replace(/\D/g, '').slice(-10), email: user?.email || '', date: '', message: '', guestCount: '', destination: '' };
  const [form, setForm] = useState(empty);
  const [premium, setPremium] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const isPremium = premium && !!pkg?.premium;

  const priceLabel = isPremium
    ? `₹${Number(pkg.premium).toLocaleString('en-IN')}`
    : pkg
      ? pkg.base
        ? `₹${Number(pkg.base).toLocaleString('en-IN')}`
        : 'Contact'
      : v.price || (v.startingPrice ? `₹${(v.startingPrice / 100000).toFixed(1)}L` : v.pricePerDay ? `₹${Number(v.pricePerDay).toLocaleString('en-IN')}/day` : 'Contact');
  const features = isPremium ? pkg?.premiumFeatures : pkg?.baseFeatures;

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.date) return toast('Please fill in your name, email, phone and event date', 'error');
    if (!EMAIL_RE.test(form.email)) return toast('Please enter a valid email', 'error');
    const packageType = isPremium ? 'Premium Package' : 'Base Package';
    let budget = '';
    if (isPremium) budget = `₹${Number(pkg.premium).toLocaleString('en-IN')}`;
    else if (pkg?.base) budget = `₹${Number(pkg.base).toLocaleString('en-IN')}`;
    else if (v.startingPrice) budget = `₹${Number(v.startingPrice).toLocaleString('en-IN')}`;
    else if (typeof v.price === 'number' || typeof v.price === 'string') budget = `₹${v.price}`;
    const payload: Record<string, any> = {
      name: form.name,
      phone: form.phone,
      email: form.email,
      date: form.date,
      eventDate: form.date,
      packageType,
      message: `[Interested In: ${packageType}]\n\n${form.message || 'Please share more details.'}`,
      targetType: isVenue(v) ? 'Venue' : 'Vendor',
      targetId: v._id,
    };
    if (budget) payload.budget = budget;
    if (form.guestCount) payload.guestCount = form.guestCount;
    if (form.destination) payload.destination = form.destination;
    setBusy(true);
    try {
      await wedding.createEnquiry(payload);
      toast('Enquiry sent!', 'success');
      setForm({ ...empty, name: form.name, email: form.email, phone: form.phone });
    } catch (e) {
      toast(errorMessage(e, 'Failed to send'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ marginTop: space.lg }}>
      {pkg?.premium ? (
        <Row gap={0} style={styles.toggle}>
          {[false, true].map((p) => (
            <Pressable key={String(p)} onPress={() => setPremium(p)} style={[styles.toggleBtn, premium === p && { backgroundColor: colors.card }]}>
              <T v="small" bold color={premium === p ? (p ? '#B45309' : W.primary) : colors.textMuted}>
                {p ? '👑 Premium' : 'Base'}
              </T>
            </Pressable>
          ))}
        </Row>
      ) : null}
      <T v="tiny" bold color={isPremium ? '#D97706' : colors.textFaint} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
        {isPremium ? '👑 Premium package price' : 'Base package price'}
      </T>
      <T style={{ fontSize: 28, fontWeight: '900', color: isPremium ? colors.text : W.primary }}>{priceLabel}</T>
      {features ? (
        <T v="small" style={{ fontStyle: 'italic', marginTop: 4 }}>
          {features}
        </T>
      ) : null}

      <View style={{ height: space.lg }} />
      <Field placeholder="Your name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      <Field placeholder="Email address" value={form.email} onChangeText={(email) => setForm({ ...form, email: email.trim() })} keyboardType="email-address" autoCapitalize="none" />
      <Field placeholder="Phone number" value={form.phone} onChangeText={(phone) => setForm({ ...form, phone: phone.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" />
      <Pressable onPress={() => setDateOpen(true)} style={styles.dateBtn}>
        <CalendarDays size={18} color={W.primary} />
        <T color={form.date ? colors.text : colors.textFaint}>{form.date ? prettyDate(form.date) : 'Event date'}</T>
      </Pressable>
      <Field placeholder="Number of guests (e.g. 200)" value={form.guestCount} onChangeText={(g) => setForm({ ...form, guestCount: g.replace(/\D/g, '') })} keyboardType="number-pad" />
      <Field placeholder="Preferred destination (e.g. Goa, Jaipur)" value={form.destination} onChangeText={(destination) => setForm({ ...form, destination })} />
      <Field placeholder="Describe the services you need (photography, catering, decor, DJ...)" value={form.message} onChangeText={(message) => setForm({ ...form, message })} multiline />
      <WButton title="Send message" loading={busy} onPress={submit} icon={<Send size={16} color={colors.white} />} />
      <DateRangePicker
        visible={dateOpen}
        mode="single"
        title="Event date"
        months={24}
        initialStart={form.date || undefined}
        onClose={() => setDateOpen(false)}
        onConfirm={(d) => {
          setForm((f) => ({ ...f, date: d }));
          setDateOpen(false);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { height: 300, overflow: 'hidden', backgroundColor: colors.black },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  photos: { position: 'absolute', right: space.md, bottom: 96, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  subTab: { paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  video: { height: 180, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  play: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(220,38,38,0.9)', alignItems: 'center', justifyContent: 'center' },
  pkg: { padding: space.md, borderRadius: radius.md, borderTopWidth: 3 },
  summary: { backgroundColor: colors.bg, borderRadius: radius.lg, padding: space.lg, marginBottom: space.sm },
  barBg: { flex: 1, height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden' },
  toggle: { backgroundColor: colors.bg, borderRadius: radius.md, padding: 4, marginBottom: space.md },
  toggleBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.sm },
  dateBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: space.md, marginBottom: space.md, backgroundColor: colors.card },
});

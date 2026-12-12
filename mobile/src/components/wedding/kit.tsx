import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Building2, Heart, MapPin, Star, User, X } from 'lucide-react-native';
import { Badge, Button, Chip, Img, Row, T } from '@/components/ui';
import { formatWeddingPrice } from '@/lib/weddingApi';
import { colors, radius, shadow, space } from '@/theme';

/** Wedding uses the app palette with gold accents. */
export const W = {
  primary: colors.primary,
  primaryDark: colors.primaryDark,
  soft: colors.bg,
  blush: colors.primarySoft,
  gold: '#EAA221',
  goldDark: '#9A6700',
};

export const FALLBACK_IMG = 'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200&auto=format&fit=crop';

export const idOf = (x: any) => String(x?._id || x?.id || '');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** As RichDescription on the website: old plain-text descriptions get headings and bold labels. */
export const richHtml = (value?: string | null) => {
  const v = String(value || '');
  if (/<\/?(p|h[1-6]|ul|ol|li|strong|em|br|div|table|span|b|i|u)\b/i.test(v)) return v;
  return v
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^([^:.!?]{2,45}):\s+(.+)$/);
      if (m) return `<p><strong>${esc(m[1])}:</strong> ${esc(m[2])}</p>`;
      if (l.length <= 60 && !/[.!?,;:]$/.test(l)) return `<h3>${esc(l)}</h3>`;
      return `<p>${esc(l)}</p>`;
    })
    .join('');
};

export function WButton(props: React.ComponentProps<typeof Button>) {
  const solid = !props.variant || props.variant === 'primary';
  const soft = props.variant === 'secondary';
  return (
    <Button
      {...props}
      variant={solid ? 'primary' : soft ? 'secondary' : props.variant}
      style={[solid && { backgroundColor: W.primary, borderColor: W.primary }, soft && { backgroundColor: W.blush, borderColor: W.blush }, props.style]}
    />
  );
}

export function WChip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return <Chip label={label} active={active} onPress={onPress} style={active ? { backgroundColor: W.primary, borderColor: W.primary } : undefined} />;
}

/** Eyebrow + title, centred like the website's section headings. */
export function WSection({ eyebrow, title, children, action, onAction }: { eyebrow?: string; title: string; children?: React.ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={{ marginTop: space.xl }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: space.md }}>
        <View style={{ flex: 1 }}>
          {eyebrow ? (
            <T v="tiny" color={W.primary} bold style={{ letterSpacing: 1.5, textTransform: 'uppercase' }}>
              {eyebrow}
            </T>
          ) : null}
          <T v="h2">{title}</T>
        </View>
        {action ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <T v="small" bold color={W.primary}>
              {action}
            </T>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

export function Stars({ rating, size = 14, color = '#F5A524' }: { rating: number; size?: number; color?: string }) {
  return (
    <Row gap={2}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={size} color={s <= Math.round(rating) ? color : '#CBD5E1'} fill={s <= Math.round(rating) ? color : 'transparent'} />
      ))}
    </Row>
  );
}

export function StarInput({ value, onChange, size = 28 }: { value: number; onChange: (v: number) => void; size?: number }) {
  return (
    <Row gap={6}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Pressable key={s} onPress={() => onChange(s)} hitSlop={4} accessibilityLabel={`${s} stars`}>
          <Star size={size} color={s <= value ? '#F5A524' : '#CBD5E1'} fill={s <= value ? '#F5A524' : 'transparent'} />
        </Pressable>
      ))}
    </Row>
  );
}

/** Same fields MyBookingsPage / BookingDetailPage read from an enquiry. */
export const bookingView = (b: any) => {
  const target = b?.targetId && typeof b.targetId === 'object' ? b.targetId : null;
  const title = b.targetType === 'Venue' ? target?.name : b.targetType === 'Vendor' ? target?.companyName || target?.name : 'Destination wedding';
  const contact = b.targetType === 'Vendor' ? target?.name : b.targetType === 'Venue' ? 'Venue directly' : 'Self planned';
  const image = target?.coverImage || target?.images?.[0] || FALLBACK_IMG;
  const amount = Number(b.actualAmount) > 0 ? formatWeddingPrice(Number(b.actualAmount)) : b.budget || 'Not specified';
  return { target, title: title || 'Wedding enquiry', contact: contact || '—', image, amount };
};
export const bookingTone = (s?: string) => {
  const v = String(s || '').toLowerCase();
  if (['confirmed', 'booked', 'completed', 'accepted'].includes(v)) return 'success' as const;
  if (['lost', 'cancelled'].includes(v)) return 'danger' as const;
  return 'warning' as const;
};

/* ---------- Cards ---------- */

export function DestinationCard({ destination: d, width, saved, onToggleSave }: { destination: any; width?: number; saved?: boolean; onToggleSave?: () => void }) {
  const discount =
    Number(d.originalStartingPrice) > Number(d.startingPrice) && Number(d.originalStartingPrice) > 0
      ? Math.round(((d.originalStartingPrice - d.startingPrice) / d.originalStartingPrice) * 100)
      : 0;
  return (
    <Pressable onPress={() => router.push(`/wedding/destinations/${idOf(d)}`)} style={({ pressed }) => [styles.card, width ? { width } : null, { opacity: pressed ? 0.92 : 1 }]}>
      <View style={{ height: 150 }}>
        <Img uri={d.image || FALLBACK_IMG} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.65)']} style={StyleSheet.absoluteFill} />
        {d.category ? (
          <View style={styles.catPill}>
            <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', fontSize: 9 }}>
              {d.category}
            </T>
          </View>
        ) : null}
        {onToggleSave ? (
          <Pressable onPress={onToggleSave} hitSlop={8} style={styles.heart} accessibilityLabel={saved ? 'Remove from saved' : 'Save destination'}>
            <Heart size={16} color={saved ? '#E72365' : colors.white} fill={saved ? '#E72365' : 'transparent'} />
          </Pressable>
        ) : null}
        <View style={{ position: 'absolute', left: 10, right: 10, bottom: 8 }}>
          {d.location ? (
            <Row gap={4}>
              <MapPin size={10} color={colors.white} />
              <T v="tiny" color="#F1F5F9" lines={1} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                {d.location}
              </T>
            </Row>
          ) : null}
          <T v="h3" color={colors.white} lines={1}>
            {d.name}
          </T>
        </View>
      </View>
      <Row style={{ padding: 10, justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1 }}>
          <T v="tiny" style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1 }} bold>
            Starting from
          </T>
          <Row gap={4} style={{ flexWrap: 'wrap' }}>
            <T bold color={W.gold} style={{ fontSize: 16, fontWeight: '900' }}>
              {formatWeddingPrice(d.startingPrice)}
            </T>
            {discount > 0 ? (
              <>
                <T v="tiny" style={{ textDecorationLine: 'line-through' }}>
                  {formatWeddingPrice(d.originalStartingPrice)}
                </T>
                <Badge label={`${discount}% off`} tone="success" />
              </>
            ) : null}
          </Row>
        </View>
        {d.venueCount || d.venues?.length ? (
          <Row gap={3} style={styles.venuePill}>
            <Building2 size={11} color={W.gold} />
            <T v="tiny" bold color={W.goldDark}>
              {d.venueCount || d.venues.length} venue{(d.venueCount || d.venues.length) === 1 ? '' : 's'}
            </T>
          </Row>
        ) : null}
      </Row>
    </Pressable>
  );
}

export function PlannerCard({ planner: p }: { planner: any }) {
  const cities: string[] = (Array.isArray(p.cities) && p.cities.length ? p.cities : [p.city || p.location]).filter(Boolean);
  const specialties: string[] = Array.isArray(p.specialties) ? p.specialties : Array.isArray(p.tags) ? p.tags : [];
  const price = p.startingPrice || (typeof p.price === 'object' ? p.price?.base : Number(p.price) || 0);
  return (
    <Pressable onPress={() => router.push(`/wedding/planners/${idOf(p)}`)} style={({ pressed }) => [styles.card, { padding: space.lg, opacity: pressed ? 0.92 : 1 }]}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Img uri={p.avatar || p.images?.[0] || p.image} style={{ width: 56, height: 56, borderRadius: 28 }} />
        <View style={{ flex: 1 }}>
          <T v="h3" lines={1}>
            {p.name}
          </T>
          {p.company || p.companyName ? <T v="small">{p.company || p.companyName}</T> : null}
          <Row gap={4} style={{ marginTop: 2 }}>
            <Star size={14} color={W.primary} fill={W.primary} />
            <T v="small" bold color={colors.text}>
              {p.rating || '5.0'}
            </T>
            <T v="tiny">({p.reviewCount ?? p.reviews ?? 0})</T>
          </Row>
        </View>
      </Row>
      {cities.length ? (
        <Row gap={4} style={{ marginTop: space.md }}>
          <MapPin size={13} color={colors.textMuted} />
          <T v="small" lines={1} style={{ flex: 1 }}>
            {cities.join(', ')}
          </T>
        </Row>
      ) : null}
      {specialties.length ? (
        <Row gap={6} style={{ flexWrap: 'wrap', marginTop: space.sm }}>
          {specialties.slice(0, 4).map((s) => (
            <View key={s} style={styles.tag}>
              <T v="tiny">{s}</T>
            </View>
          ))}
        </Row>
      ) : null}
      <Row style={{ justifyContent: 'space-between', marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
        <View>
          <T v="tiny">Starting from</T>
          <T bold color={W.primary}>
            {price ? formatWeddingPrice(price) : 'On request'}
          </T>
        </View>
        <View style={[styles.tag, { backgroundColor: W.primary, paddingHorizontal: 14, paddingVertical: 7 }]}>
          <T v="tiny" bold color={colors.white}>
            View profile
          </T>
        </View>
      </Row>
    </Pressable>
  );
}

export const vendorPrice = (v: any) =>
  typeof v?.price === 'object' && v.price ? (v.price.base ? `₹${Number(v.price.base).toLocaleString('en-IN')}` : 'Contact') : v?.price ? String(v.price) : v?.startingPrice ? formatWeddingPrice(v.startingPrice) : 'Contact';

export function VendorCard({ vendor: v, width }: { vendor: any; width?: number }) {
  const img = v.images?.[0] || v.image || v.coverImage || FALLBACK_IMG;
  return (
    <Pressable onPress={() => router.push(`/wedding/vendors/${idOf(v)}`)} style={({ pressed }) => [styles.card, width ? { width } : null, { opacity: pressed ? 0.92 : 1 }]}>
      <View style={{ height: 120 }}>
        <Img uri={img} style={StyleSheet.absoluteFill} />
        {v.isFeatured ? (
          <View style={styles.handpicked}>
            <T v="tiny" bold color={colors.white} style={{ fontSize: 9 }}>
              👑 Handpicked
            </T>
          </View>
        ) : null}
        {v.images?.length > 1 ? (
          <View style={styles.photoCount}>
            <T v="tiny" bold color={colors.text} style={{ fontSize: 9 }}>
              {v.images.length} photos
            </T>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <Row style={{ justifyContent: 'space-between' }} gap={4}>
          <T bold lines={1} style={{ flex: 1, fontSize: 14 }}>
            {v.name}
          </T>
          <Row gap={2}>
            <Star size={11} color="#E72365" fill="#E72365" />
            <T v="tiny" bold color={colors.text}>
              {v.rating || '5.0'}
            </T>
          </Row>
        </Row>
        {v.location || v.city ? (
          <Row gap={3}>
            <MapPin size={10} color={colors.textFaint} />
            <T v="tiny" lines={1} style={{ flex: 1 }}>
              {v.location || v.city}
            </T>
          </Row>
        ) : null}
        <T v="tiny" lines={1}>
          {v.category === 'Photographers' ? 'Photo + Video' : v.category || v.type || ''}
        </T>
        <T bold style={{ fontSize: 14, marginTop: 2 }}>
          {vendorPrice(v)}
          {v.priceUnit ? <T v="tiny"> {v.priceUnit}</T> : null}
        </T>
      </View>
    </Pressable>
  );
}

export function ReviewCard({ review: r }: { review: any }) {
  return (
    <View style={{ paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <View style={styles.avatar}>
          <User size={16} color={W.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T bold>{r.name || r.userName || r.user?.name || 'Customer'}</T>
              {r.createdAt ? <T v="tiny">{new Date(r.createdAt).toLocaleDateString('en-IN')}</T> : null}
            </View>
            <Row gap={3} style={styles.ratingPill}>
              <Star size={11} color="#D97706" fill="#F59E0B" />
              <T v="tiny" bold color="#D97706">
                {r.rating}
              </T>
            </Row>
          </Row>
          <T v="small" color={colors.text} style={{ marginTop: 6 }}>
            “{r.comment || r.text}”
          </T>
          {r.reply ? (
            <View style={styles.reply}>
              <T v="tiny" bold color={W.primary} style={{ textTransform: 'uppercase', marginBottom: 2 }}>
                Reply from vendor
              </T>
              <T v="small">{r.reply}</T>
            </View>
          ) : null}
        </View>
      </Row>
    </View>
  );
}

/** Shown on account-only screens (enquiries, bookings) when signed out. */
export function SignInPrompt({ what }: { what: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.md }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: W.blush, alignItems: 'center', justifyContent: 'center' }}>
        <User size={28} color={W.primary} />
      </View>
      <T v="h3" center>
        Log in to see {what}
      </T>
      <WButton title="Log in" style={{ alignSelf: 'stretch' }} onPress={() => router.push('/login')} />
    </View>
  );
}

/* ---------- Lightbox ---------- */

export function Lightbox({ images, index, onClose }: { images: string[]; index: number | null; onClose: () => void }) {
  return (
    <Modal visible={index !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }}>
        {index !== null ? <LightboxBody key={index} images={images} index={index} onClose={onClose} /> : null}
      </View>
    </Modal>
  );
}

function LightboxBody({ images, index, onClose }: { images: string[]; index: number; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [current, setCurrent] = useState(index);
  return (
        <SafeAreaView style={{ flex: 1 }}>
          <Row style={{ justifyContent: 'space-between', padding: space.lg }}>
            <T color={colors.white} bold>
              {current + 1} / {images.length}
            </T>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <X size={26} color={colors.white} />
            </Pressable>
          </Row>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(u, i) => `${i}-${u}`}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <View style={{ width, height: height * 0.75, justifyContent: 'center' }}>
                <Img uri={item} fit="contain" style={{ width, height: height * 0.7, backgroundColor: 'transparent' }} />
              </View>
            )}
          />
        </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  catPill: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  heart: { position: 'absolute', top: 6, right: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  venuePill: { backgroundColor: 'rgba(234,162,33,0.15)', borderWidth: 1, borderColor: 'rgba(234,162,33,0.3)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill },
  tag: { backgroundColor: colors.bg, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
  handpicked: { position: 'absolute', top: 0, left: 0, backgroundColor: '#E72365', paddingHorizontal: 6, paddingVertical: 3, borderBottomRightRadius: 8 },
  photoCount: { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: W.blush, alignItems: 'center', justifyContent: 'center' },
  ratingPill: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  reply: { marginTop: 10, backgroundColor: colors.bg, borderLeftWidth: 3, borderLeftColor: W.primary, padding: 10, borderRadius: 6 },
});

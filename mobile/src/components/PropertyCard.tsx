import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, MapPin, Star } from 'lucide-react-native';
import { Img, Row, T } from './ui';
import { cityOf, Property, titleCase } from '@/lib/hotelApi';
import { colors, radius, rupees, shadow, space } from '@/theme';

export default function PropertyCard({
  property,
  saved,
  onToggleSave,
  compact,
}: {
  property: Property;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
  compact?: boolean;
}) {
  const price = property.startingPrice || property.minPrice || property.roomTypes?.[0]?.pricePerNight || 0;
  const original = property.originalPrice || property.roomTypes?.[0]?.originalPrice || 0;
  const rating = Number(property.avgRating || 0);
  return (
    <Pressable onPress={() => router.push(`/hotels/${property._id}`)} style={({ pressed }) => [styles.card, compact && { width: 240 }, pressed && { opacity: 0.93 }]}>
      <View style={{ height: compact ? 140 : 190 }}>
        <Img uri={property.coverImage || property.propertyImages?.[0]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent']} style={[StyleSheet.absoluteFill, { height: 70 }]} />
        <View style={styles.type}>
          <T v="tiny" bold color={colors.white}>
            {titleCase(property.propertyType)}
          </T>
        </View>
        {onToggleSave ? (
          <Pressable hitSlop={10} onPress={() => onToggleSave(property._id)} style={styles.heart} accessibilityLabel={saved ? 'Remove from saved' : 'Save'}>
            <Heart size={18} color={saved ? '#F43F5E' : colors.white} fill={saved ? '#F43F5E' : 'transparent'} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ padding: space.lg, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3" lines={1} style={{ flex: 1 }}>
            {property.propertyName}
          </T>
          {rating > 0 ? (
            <Row gap={3} style={styles.rating}>
              <Star size={12} color={colors.white} fill={colors.white} />
              <T v="tiny" bold color={colors.white}>
                {rating.toFixed(1)}
              </T>
            </Row>
          ) : (
            <T v="tiny" color={colors.primary} bold>
              New
            </T>
          )}
        </Row>
        <Row gap={4}>
          <MapPin size={13} color={colors.textMuted} />
          <T v="small" lines={1} style={{ flex: 1 }}>
            {cityOf(property) || property.address?.fullAddress || '—'}
          </T>
        </Row>
        {!compact && property.amenities?.length ? (
          <T v="tiny" lines={1}>
            {property.amenities.slice(0, 4).join(' · ')}
          </T>
        ) : null}
        <Row gap={6} style={{ marginTop: 4 }}>
          {price ? (
            <>
              <T v="h3" color={colors.primary}>
                {rupees(price)}
              </T>
              {original > price ? (
                <T v="small" style={{ textDecorationLine: 'line-through' }}>
                  {rupees(original)}
                </T>
              ) : null}
              <T v="tiny">/ night</T>
            </>
          ) : (
            <T v="small">Price on request</T>
          )}
        </Row>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  type: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  heart: { position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  rating: { backgroundColor: colors.success, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
});

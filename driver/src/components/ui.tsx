import React from 'react';
import {
  ActivityIndicator,
  PixelRatio,
  Pressable,
  RefreshControl,
  StyleProp,
  StyleSheet,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Text, TextInput } from './AppText';
import { SafeAreaView, Edge, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoidingView, KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowLeft, Inbox, AlertTriangle } from 'lucide-react-native';
import { colors, font, radius, shadow, space } from '@/theme';
import { mediaUrl } from '@/lib/config';

/* ---------- Layout ---------- */

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  edges = ['bottom'],
  style,
  contentStyle,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]}>
      {scroll ? (
        // Scrolls the focused field above the keyboard (and above the footer, which rides on top of it).
        <KeyboardAwareScrollView
          bottomOffset={footer ? 96 : 24}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, contentStyle]}>
          {children}
        </KeyboardAvoidingView>
      )}
      {footer ? (
        // The safe-area padding under the footer is covered by the keyboard, so lift by that much less.
        <KeyboardStickyView offset={{ closed: 0, opened: edges.includes('bottom') ? insets.bottom : 0 }}>
          <View style={styles.footer}>{footer}</View>
        </KeyboardStickyView>
      ) : null}
    </SafeAreaView>
  );
}

export function Header({
  title,
  subtitle,
  back = true,
  right,
  onBack,
  transparent,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  onBack?: () => void;
  transparent?: boolean;
}) {
  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: transparent ? 'transparent' : colors.card }}>
      <View style={[styles.header, transparent && { borderBottomWidth: 0 }]}>
        {back ? (
          <Pressable
            hitSlop={12}
            onPress={() => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/'))}
            style={styles.iconBtn}
            accessibilityLabel="Back"
          >
            <ArrowLeft size={20} color={colors.primary} />
          </Pressable>
        ) : (
          <View style={{ width: 8 }} />
        )}
        <View style={{ flex: 1 }}>
          {title ? (
            <Text style={font.h3} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text style={font.small} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </SafeAreaView>
  );
}

export function Row({ children, style, gap = space.sm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Spacer({ h = space.md }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: space.md }, style]} />;
}

/* ---------- Text ---------- */

export function T({
  children,
  v = 'body',
  style,
  lines,
  color,
  bold,
  center,
  onPress,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  v?: keyof typeof font;
  style?: StyleProp<TextStyle>;
  lines?: number;
  color?: string;
  bold?: boolean;
  center?: boolean;
}) {
  return (
    <Text
      onPress={onPress}
      numberOfLines={lines}
      style={[font[v], color ? { color } : null, bold ? { fontWeight: '700' } : null, center ? { textAlign: 'center' } : null, style]}
    >
      {children}
    </Text>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.lg, marginBottom: space.sm }}>
      <T v="h3">{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <T v="small" color={colors.primary} bold>
            {action}
          </T>
        </Pressable>
      ) : null}
    </Row>
  );
}

/* ---------- Controls ---------- */

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = 'primary',
  icon,
  style,
  small,
  textColor,
}: {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  /** Label colour when the button sits on a custom background. */
  textColor?: string;
}) {
  const palette = {
    primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
    secondary: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
    outline: { bg: 'transparent', fg: colors.primary, border: colors.primary },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    danger: { bg: colors.danger, fg: colors.white, border: colors.danger },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Row gap={8}>
          {icon}
          <Text style={{ color: textColor || palette.fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>
        </Row>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  left,
  right,
  style,
  ...props
}: TextInputProps & { label?: string; error?: string; left?: React.ReactNode; right?: React.ReactNode }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={[{ marginBottom: space.md }, style as any]}>
      {label ? (
        <T v="small" bold style={{ marginBottom: 6, color: colors.text }}>
          {label}
        </T>
      ) : null}
      <View style={[styles.input, focused && styles.inputFocused, error && styles.inputError, props.multiline && { minHeight: 96, alignItems: 'flex-start' }]}>
        {left}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textFaint}
          {...props}
          onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
          style={[{ flex: 1, fontSize: 15, color: colors.text, paddingVertical: 12 }, props.multiline && { textAlignVertical: 'top' }]}
        />
        {right}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[font.small, { color: colors.danger, marginTop: 6 }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  icon,
  style,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active ? { backgroundColor: colors.primary, borderColor: colors.primary } : null,
        style,
      ]}
    >
      <Row gap={6}>
        {icon}
        <Text style={{ fontSize: 13, fontWeight: '600', color: active ? colors.white : colors.text }}>{label}</Text>
      </Row>
    </Pressable>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand' }) {
  const map = {
    neutral: [colors.border, colors.textMuted],
    success: [colors.successSoft, colors.success],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
    info: ['#E0F2FE', colors.info],
    brand: [colors.primarySoft, colors.primary],
  }[tone];
  return (
    <View style={{ backgroundColor: map[0], paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' }}>
      <Text style={{ color: map[1], fontSize: 11, fontWeight: '700', textTransform: 'capitalize' }}>{label}</Text>
    </View>
  );
}

export const statusTone = (status?: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  const s = String(status || '').toLowerCase();
  if (/(confirm|complet|paid|success|approved|active|delivered|accepted|credit)/.test(s)) return 'success';
  if (/(pend|process|await|waiting|initiat|ongoing|progress|search)/.test(s)) return 'warning';
  if (/(cancel|fail|reject|declin|expired|debit|no_show)/.test(s)) return 'danger';
  if (/(check|started|arriv|transit|assigned)/.test(s)) return 'info';
  return 'neutral';
};

/* ---------- Containers ---------- */

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const cardStyle = [styles.card, padded && { padding: space.lg }, style];
  if (!onPress) return <View style={cardStyle}>{children}</View>;
  // The card's own style goes on the Pressable, so flex/width/margins work in rows.
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [cardStyle, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      {children}
    </Pressable>
  );
}

export function ListItem({
  title,
  subtitle,
  left,
  right,
  onPress,
  danger,
}: {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listItem, pressed && onPress ? { backgroundColor: colors.bg } : null]}>
      {left ? <View style={styles.listIcon}>{left}</View> : null}
      <View style={{ flex: 1 }}>
        <T bold color={danger ? colors.danger : colors.text}>
          {title}
        </T>
        {subtitle ? <T v="small">{subtitle}</T> : null}
      </View>
      {right}
    </Pressable>
  );
}

export function Img({
  uri,
  style,
  fit = 'cover',
  fallback,
  local,
  position = 'center',
}: {
  uri?: string | null;
  style?: StyleProp<any>;
  fit?: 'cover' | 'contain';
  /** Shown (contained) when there is no uri; defaults to the logo. */
  fallback?: any;
  /** A bundled image (require(...)) drawn like a normal photo. */
  local?: number | object;
  position?: 'top' | 'center' | 'bottom';
}) {
  const { width: screenWidth } = useWindowDimensions();
  // Ask the server for an image about as wide as it's drawn (in device pixels):
  // a numeric style width when there is one, otherwise the screen width.
  const drawn = Number(StyleSheet.flatten(style)?.width);
  const px = Math.round((Number.isFinite(drawn) && drawn > 0 ? drawn : screenWidth) * PixelRatio.get());
  const src = mediaUrl(uri, px);
  const photo = !!src || local != null;
  return (
    <Image
      source={src ? { uri: src } : local != null ? local : fallback || require('../../assets/images/logo.png')}
      style={[{ backgroundColor: colors.primarySoft }, style]}
      contentFit={photo ? fit : 'contain'}
      contentPosition={position}
      // Keep decoded images in memory too, so lists and decks don't re-decode on scroll.
      cachePolicy="memory-disk"
      transition={200}
    />
  );
}

/* ---------- States ---------- */

export function Loading({ label, full = true }: { label?: string; full?: boolean }) {
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', padding: space.xxl }, full && { flex: 1 }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      {label ? (
        <T v="small" style={{ marginTop: space.md }}>
          {label}
        </T>
      ) : null}
    </View>
  );
}

export function Empty({
  title = 'Nothing here yet',
  message,
  icon,
  action,
  onAction,
}: {
  title?: string;
  message?: string;
  icon?: React.ReactNode;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={{ alignItems: 'center', padding: space.xxl, gap: space.sm }}>
      <View style={styles.emptyIcon}>{icon || <Inbox size={28} color={colors.primary} />}</View>
      <T v="h3" center>
        {title}
      </T>
      {message ? (
        <T v="small" center>
          {message}
        </T>
      ) : null}
      {action ? <Button title={action} onPress={onAction} style={{ marginTop: space.md, paddingHorizontal: space.xl }} /> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Empty
      title="Couldn't load this"
      message={message}
      icon={<AlertTriangle size={28} color={colors.danger} />}
      action={onRetry ? 'Try again' : undefined}
      onAction={onRetry}
    />
  );
}

export function InfoRow({ label, value, bold }: { label: string; value?: React.ReactNode; bold?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
      <T v="small">{label}</T>
      {typeof value === 'string' || typeof value === 'number' ? (
        <T bold={bold} style={{ flexShrink: 1, textAlign: 'right', marginLeft: space.md }}>
          {value}
        </T>
      ) : (
        value
      )}
    </Row>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: 40 },
  footer: { padding: space.lg, backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderWidth: 1.5,
  },
  buttonSmall: { minHeight: 38, paddingHorizontal: space.md, borderRadius: radius.sm },
  input: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
  },
  inputFocused: { borderColor: colors.primary, backgroundColor: colors.bg },
  inputError: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, ...shadow },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14, paddingHorizontal: space.lg },
  listIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

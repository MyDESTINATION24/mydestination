// MY DESTINATION brand colors.
export const colors = {
  primary: '#781C36',
  primaryDark: '#461026',
  primarySoft: '#F9E5E7',
  coral: '#F28578',
  accent: '#F59E0B',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  info: '#0284C7',
  bg: '#FFF7F2',
  card: '#FFFFFF',
  text: '#301C24',
  textMuted: '#705563',
  textFaint: '#826977',
  border: '#ECDCE0',
  overlay: 'rgba(38,13,27,0.55)',
  white: '#FFFFFF',
  black: '#000000',
};

// Service themes used by the CMS-managed home cards (same keys as the website).
export const serviceThemes: Record<string, { from: string; to: string; text: string }> = {
  emerald: { from: '#10B981', to: '#16A34A', text: '#059669' },
  amber: { from: '#FBBF24', to: '#F97316', text: '#D97706' },
  rose: { from: '#EC4899', to: '#F43F5E', text: '#E11D48' },
  sky: { from: '#0EA5E9', to: '#0891B2', text: '#0284C7' },
  orange: { from: '#F97316', to: '#D97706', text: '#EA580C' },
  violet: { from: '#8B5CF6', to: '#9333EA', text: '#7C3AED' },
  indigo: { from: '#6366F1', to: '#2563EB', text: '#4F46E5' },
  teal: { from: '#14B8A6', to: '#059669', text: '#0D9488' },
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 26, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const shadow = {
  shadowColor: '#461026',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const font = {
  // Headings use Inter like the website; the weight is in the family name (Android can't pick it from fontWeight).
  h1: { fontSize: 26, fontFamily: 'Inter_900Black', letterSpacing: -0.6, color: colors.text },
  h2: { fontSize: 20, fontFamily: 'Inter_800ExtraBold', letterSpacing: -0.4, color: colors.text },
  h3: { fontSize: 17, fontFamily: 'Inter_700Bold', letterSpacing: -0.2, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  tiny: { fontSize: 11, color: colors.textMuted },
};

export const rupees = (value: number | string | null | undefined, opts: { decimals?: boolean } = {}) => {
  const n = Number(value || 0);
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  })}`;
};

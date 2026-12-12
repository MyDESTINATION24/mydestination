// Hotel partner app colours: the My Destination brand — logo yellow and maroon —
// on a light slate UI (same structure as the driver app's theme).
export const colors = {
  primary: '#6B1530',
  primaryDark: '#4A0E21',
  primarySoft: '#F8EBEF',
  coral: '#F28578',
  accent: '#FED501',
  accentSoft: '#FFF9E0',
  brandYellow: '#FED501',
  maroon: '#6B1530',
  danger: '#EF4444',
  dangerSoft: '#FEE2E2',
  success: '#10B981',
  successSoft: '#D1FAE5',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  info: '#0284C7',
  infoSoft: '#E0F2FE',
  bg: '#F8F9FA',
  card: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  textFaint: '#94A3B8',
  border: '#E2E8F0',
  overlay: 'rgba(15,23,42,0.6)',
  white: '#FFFFFF',
  black: '#000000',
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 26, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const shadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.06,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const font = {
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

export const shortDate = (value?: string | Date | null) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const dateTime = (value?: string | Date | null) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

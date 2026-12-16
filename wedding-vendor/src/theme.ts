// Wedding vendor app colours: the website's vendor workspace (rose on warm cream,
// frontend/src/modules/wedding-integrated/vendor/panel) and the logo's own
// colours for sign-in, onboarding and highlights.
export const colors = {
  primary: '#B06A6C',
  primaryDark: '#9E5A5C',
  primaryLight: '#C17A7C',
  primarySoft: '#F7EEEE',
  // Straight from the logo: its background, sun, waves and palm trees.
  pink: '#FBD9DC',
  coral: '#FF8A7C',
  crimson: '#C52F47',
  maroon: '#670A22',
  blush: '#FFF0F3',
  danger: '#E11D48',
  dangerSoft: '#FFF1F2',
  success: '#059669',
  successSoft: '#ECFDF5',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  info: '#2563EB',
  infoSoft: '#EFF6FF',
  bg: '#F7F1ED',
  bgDeep: '#F3E9E2',
  card: '#FFFFFF',
  text: '#4A3730',
  textMuted: '#7B6A62',
  textFaint: '#A99B94',
  border: '#EADDD4',
  borderSoft: '#F3E9E2',
  overlay: 'rgba(30,15,10,0.55)',
  white: '#FFFFFF',
  black: '#000000',
};

export const radius = { sm: 10, md: 14, lg: 24, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const shadow = {
  shadowColor: '#4A3730',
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
  /** The site's small black uppercase captions. */
  label: { fontSize: 10, fontFamily: 'Inter_800ExtraBold', letterSpacing: 1.2, textTransform: 'uppercase' as const, color: colors.textMuted },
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

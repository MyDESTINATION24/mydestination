import { listOf, req } from './api';

/** Website VendorSignup email rule. */
export const SIGNUP_EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|in|co\.in|org|net|edu|gov|co|io|me)$/i;
// Step 1 of onboarding, plus every ending that sign-up accepts.
const STEP1_EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|in|org|net|co|info|edu|gov|io|me|co\.in)$/i;

const GMAIL_TYPOS = [
  'gamil.com', 'gmaill.com', 'gmaild.com', 'gmal.com', 'gmeil.com', 'gmaik.com', 'gamil.co', 'gmal.co', 'gmaill.co', 'gmaii.com',
  'gmaul.com', 'gmail.con', 'gmail.coo', 'gmail.comm', 'gmial.com', 'gmaik.co', 'gmai.com', 'gamil.in', 'gmaill.in', 'gmaild.in',
];

/** Website Step1BasicInfo email checks. Returns an error message or ''. */
export const emailProblem = (email: string): string => {
  const domain = email.split('@')[1]?.toLowerCase() || '';
  if (GMAIL_TYPOS.includes(domain)) return 'Did you mean gmail.com?';
  if (!STEP1_EMAIL.test(email)) return 'Please enter a standard valid email (e.g. name@gmail.com, name@domain.in)';
  if (/(.)\1\1/.test(domain)) return 'Suspicious spelling in email domain. Please check for typos.';
  return '';
};

export const lettersOnly = (v: string) => v.replace(/[^A-Za-z\s]/g, '');
export const digits = (v: string, max = 10) => v.replace(/\D/g, '').slice(0, max);

const DEFAULT_CATEGORIES = ['Wedding Planner', 'Photographers', 'Bridal Wear', 'Food & Catering', 'Pre Wedding Shoot', 'Venue Manager'];

/** Vendor categories from the API, or the website's fallback list. */
export const fetchCategories = async (): Promise<string[]> => {
  try {
    const names = listOf(await req.get('/wedding/categories'), 'categories').map((c) => c?.name).filter(Boolean);
    if (names.length) return [...new Set<string>(names)];
  } catch {
    // fall back below
  }
  return DEFAULT_CATEGORIES;
};

export type Destination = { _id: string; name: string };
export const fetchDestinations = async (): Promise<Destination[]> =>
  listOf(await req.get('/wedding/destinations'), 'destinations')
    .filter((d) => d?.name)
    .sort((a, b) => a.name.localeCompare(b.name));

export const toOptions = (names: string[]) => [...new Set(names)].map((n) => ({ value: n, label: n }));

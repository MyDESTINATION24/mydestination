import { Platform } from 'react-native';
import * as Application from 'expo-application';
import { KEYS, storage } from './storage';

const DONE_KEY = 'md_install_referrer_checked';

/**
 * A friend's share link is the Play Store URL with &referrer=CODE. Google
 * hands that value to the app once installed; keep it so signup pre-fills
 * the referral code (the website does the same through the Flutter app).
 */
export async function captureInstallReferrer() {
  if (Platform.OS !== 'android') return;
  try {
    if (await storage.get(DONE_KEY)) return;
    await storage.set(DONE_KEY, '1');
    const raw = await Application.getInstallReferrerAsync();
    const value = decodeURIComponent(String(raw || '')).trim();
    // Ignore Play's own utm_* referrers; a code is a short alphanumeric token.
    if (!value || /utm_|=|&/.test(value)) return;
    const code = value.toUpperCase();
    if (/^[A-Z0-9_-]{4,20}$/.test(code) && !(await storage.get(KEYS.referral))) await storage.set(KEYS.referral, code);
  } catch {
    // Not installed from Play, or the referrer service is unavailable.
  }
}

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// SecureStore on the phone; localStorage on web (dev preview only).
const isWeb = Platform.OS === 'web';

export const storage = {
  async get(key: string): Promise<string | null> {
    if (isWeb) return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    if (isWeb) {
      localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (isWeb) {
      localStorage.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
  async getJSON<T>(key: string): Promise<T | null> {
    const raw = await storage.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  setJSON(key: string, value: unknown) {
    return storage.set(key, JSON.stringify(value));
  },
};

export const KEYS = {
  token: 'mdwv_token',
  user: 'mdwv_user',
  /** Onboarding text fields that survive an app restart (images stay in memory). */
  draft: 'mdwv_onboarding_draft',
  /** A PhonePe order that was opened but not confirmed yet. */
  pendingOrder: 'mdwv_pending_order',
} as const;

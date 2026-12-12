import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, taxiApi } from './api';
import { openLink } from './links';
import { storage } from './storage';

/**
 * Push notifications over FCM with the raw device token (the backend sends
 * through firebase-admin, not Expo's push service).
 *
 * The API keeps two token slots on the same user document:
 *  - POST /api/taxi/users/fcm-token { token, platform: 'mobile' } → fcmTokenMobile (ride/taxi pushes)
 *  - POST /api/users/fcm-token { fcmToken, platform: 'app' }      → fcmTokens.app (hotel/wedding pushes)
 * The taxi call clears fcmTokens, so it must go first and the main call second.
 *
 * Needs a development/release build with google-services.json (Expo Go and web: no-op).
 */
export const CHANNEL_ID = 'default';
const LAST_KEY = 'md_push_registered';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  // Android 13+ only shows the permission prompt once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'General',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 200, 250],
    lightColor: '#F2551F',
  });
}

async function sendToken(token: string, userId: string) {
  await taxiApi.post('/users/fcm-token', { token, platform: 'mobile' }).catch(() => null);
  await api.post('/users/fcm-token', { fcmToken: token, platform: 'app' });
  await storage.setJSON(LAST_KEY, { token, userId, at: Date.now() });
}

/** Ask for permission (once) and register this device for the signed-in user. */
export async function registerForPush(userId: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    await ensureChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    const { data } = await Notifications.getDevicePushTokenAsync();
    const token = typeof data === 'string' ? data : '';
    if (!token) return null;
    await sendToken(token, userId);
    return token;
  } catch {
    // No google-services.json (Expo Go / dev without Firebase) or network down: try again next launch.
    return null;
  }
}

/**
 * Logout: ask the API to forget this phone's token for the account (both slots),
 * so the next person to use the phone doesn't get this account's pushes.
 * Call while the auth header is still set. Never blocks logout for long.
 */
export async function unregisterPush(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const last = await storage.getJSON<{ token: string }>(LAST_KEY);
    if (!last?.token) return;
    // Forget it first: a blocked account's 403 signs out again, which must not loop back here.
    await storage.remove(LAST_KEY);
    await Promise.race([api.delete('/users/fcm-token', { data: { fcmToken: last.token } }), new Promise((r) => setTimeout(r, 4000))]);
  } catch {
    // Offline or already logged out on the server: nothing else to do.
  }
}

/** Website path a push points at: `url` (what the API sends), else `link`/`path`/`route`. */
const pathOf = (data: Record<string, any> | undefined | null) => {
  const d = data || {};
  const v = d.url || d.link || d.path || d.route || d.deepLink;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
};

const openFromResponse = (r: Notifications.NotificationResponse | null | undefined) => {
  if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return false;
  const path = pathOf(r.notification.request.content.data as any);
  openLink(path || '/notifications');
  return true;
};

/**
 * Root hook: registers while signed in, re-registers when FCM rotates the token,
 * and opens the right screen when a notification is tapped (warm or cold start).
 */
export function usePushNotifications(userId: string | null | undefined, ready: boolean) {
  const handledCold = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web' || !userId) return;
    registerForPush(userId);
    const sub = Notifications.addPushTokenListener(({ data }) => {
      if (typeof data === 'string' && data) sendToken(data, userId).catch(() => {});
    });
    return () => sub.remove();
  }, [userId]);

  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return;
    if (!handledCold.current) {
      handledCold.current = true;
      // Tapped while the app was closed: open it once the navigator is mounted,
      // then clear it so the same tap isn't replayed on the next launch.
      try {
        const r = Notifications.getLastNotificationResponse();
        if (r) {
          Notifications.clearLastNotificationResponse();
          setTimeout(() => openFromResponse(r), 300);
        }
      } catch {
        // ignore
      }
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      openFromResponse(r);
      try {
        Notifications.clearLastNotificationResponse();
      } catch {
        // ignore
      }
    });
    return () => sub.remove();
  }, [ready]);
}

import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { req } from './api';

/**
 * FCM push with the raw device token: POST /taxi/drivers/fcm-token { token, platform: 'mobile' }
 * (works for every driver-portal role). Needs a release/dev build with a
 * google-services.json that has an Android app for com.mydestination.driver;
 * without one getDevicePushTokenAsync throws and this quietly does nothing.
 */
export const CHANNEL_ID = 'default';
export const RIDE_CHANNEL_ID = 'ride_requests';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'General',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 200, 250],
  });
  await Notifications.setNotificationChannelAsync(RIDE_CHANNEL_ID, {
    name: 'Ride requests',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 600, 300, 600, 300, 600],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

async function register() {
  try {
    await ensureChannels();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data === 'string' && data) await req.post('/drivers/fcm-token', { token: data, platform: 'mobile' });
  } catch {
    // no Firebase config in this build, or offline
  }
}

export function usePushNotifications(token: string | null, ready: boolean) {
  useEffect(() => {
    if (Platform.OS === 'web' || !token) return;
    register();
    const sub = Notifications.addPushTokenListener(({ data }) => {
      if (typeof data === 'string' && data) req.post('/drivers/fcm-token', { token: data, platform: 'mobile' }).catch(() => {});
    });
    return () => sub.remove();
  }, [token]);

  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return;
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      // Ride requests and trip updates are picked up by the home screen / active trip on resume.
      router.navigate('/');
    });
    return () => sub.remove();
  }, [ready]);
}

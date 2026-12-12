import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import * as socket from './socket';
import { setLastCoords } from './location';

/**
 * Ola/Uber-style "online" duty on Android: while the driver is online, a
 * foreground service ("You're online") keeps the app process alive, so the
 * ride socket stays connected and live location keeps flowing with the app
 * minimised or the screen off. A ride request that arrives in the background
 * raises a full-priority notification on the ride channel.
 *
 * The task must be defined at module load, so this file is imported from the
 * root layout.
 */
export const DUTY_TASK = 'md-driver-duty-location';
const RIDE_CHANNEL_ID = 'ride_requests';
const native = Platform.OS !== 'web';

if (native && !TaskManager.isTaskDefined(DUTY_TASK)) {
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(DUTY_TASK, async ({ data, error }) => {
    if (error) return;
    const loc = data?.locations?.[data.locations.length - 1];
    if (!loc) return;
    const c: [number, number] = [loc.coords.longitude, loc.coords.latitude];
    setLastCoords(c);
    // The process is alive (foreground service), so is the socket: keep it connected and report.
    socket.connectSocket();
    socket.emit('locationUpdate', { coordinates: c });
  });
}

/** Start the foreground service + background location. Falls back silently to foreground-only. */
export async function startBackgroundDuty(): Promise<boolean> {
  if (!native) return false;
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    if (!fg.granted) return false;
    let bg = await Location.getBackgroundPermissionsAsync();
    // Android shows this as "Allow all the time" in system settings.
    if (!bg.granted && bg.canAskAgain) bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) return false;
    if (await Location.hasStartedLocationUpdatesAsync(DUTY_TASK)) return true;
    await Location.startLocationUpdatesAsync(DUTY_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 10000,
      distanceInterval: 15,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: Location.ActivityType.AutomotiveNavigation,
      foregroundService: {
        notificationTitle: "You're online",
        notificationBody: 'Receiving ride requests near you. Go offline in the app to stop.',
        notificationColor: '#6B1530',
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundDuty() {
  if (!native) return;
  try {
    if (await Location.hasStartedLocationUpdatesAsync(DUTY_TASK)) await Location.stopLocationUpdatesAsync(DUTY_TASK);
  } catch {
    // not running
  }
}

/** True when the driver can't see the app (minimised / screen off). */
export const inBackground = () => AppState.currentState !== 'active';

/** Loud heads-up notification for a ride request that arrived while the app was in the background. */
export async function notifyRideRequest(r: { rideId?: string; pickup?: string; fare?: number | string; serviceType?: string }) {
  if (!native) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: r.rideId ? `ride-${r.rideId}` : undefined,
      content: {
        title: r.serviceType === 'parcel' ? 'New delivery request' : 'New ride request',
        body: [r.pickup ? `Pickup: ${r.pickup}` : 'A new booking is waiting for you.', r.fare ? `₹${r.fare}` : ''].filter(Boolean).join(' · '),
        data: { type: 'ride_request', rideId: r.rideId || '' },
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.MAX,
        sticky: false,
      },
      trigger: { channelId: RIDE_CHANNEL_ID },
    });
  } catch {
    // notifications not permitted
  }
}

export async function clearRideNotification(rideId?: string) {
  if (!native || !rideId) return;
  Notifications.dismissNotificationAsync(`ride-${rideId}`).catch(() => {});
}

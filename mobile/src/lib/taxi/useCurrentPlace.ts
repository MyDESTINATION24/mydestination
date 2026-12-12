import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { LngLat, reverseGeocode } from './geo';
import { getLastLocation, saveLastLocation } from './store';

/**
 * The rider's current place. A fresh GPS fix is taken on mount (when `auto`);
 * the last saved place is only a fallback, shown while locating or when
 * location is off / fails. `fresh` is true once this session's fix arrived.
 */
export function useCurrentPlace(auto = true) {
  const [coords, setCoords] = useState<LngLat | null>(null);
  const [address, setAddress] = useState('');
  const [locating, setLocating] = useState(auto);
  const [denied, setDenied] = useState(false);
  const [fresh, setFresh] = useState(false);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setDenied(true);
        return null;
      }
      setDenied(false);
      // Ask the phone to turn on location services if they're off (Android shows its own dialog).
      if (!(await Location.hasServicesEnabledAsync().catch(() => true))) {
        await Location.enableNetworkProviderAsync().catch(() => {});
      }
      // A recent fix is instant; then a fresh one (bounded so a weak GPS doesn't hang the screen).
      const recent = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60 * 1000 }).catch(() => null);
      const pos =
        (await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((r) => setTimeout(() => r(null), 12000)),
        ]).catch(() => null)) || recent;
      if (!pos) return null;
      const c: LngLat = [pos.coords.longitude, pos.coords.latitude];
      setCoords(c);
      setFresh(true);
      const label = await reverseGeocode(c);
      setAddress(label);
      saveLastLocation({ address: label, coords: c });
      return { coords: c, address: label };
    } catch {
      return null;
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    getLastLocation().then((saved) => {
      // Saved place only until the fresh fix arrives.
      if (alive && saved?.coords) {
        setCoords((c) => c || saved.coords);
        setAddress((a) => a || saved.address);
      }
    });
    if (auto) locate();
    return () => {
      alive = false;
    };
  }, [auto, locate]);

  return { coords, address, locating, denied, fresh, locate };
}

import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { LngLat, reverseGeocode } from './geo';
import { getLastLocation, saveLastLocation } from './store';

/** The rider's current place: last saved fix first, then a fresh GPS fix. */
export function useCurrentPlace(auto = true) {
  const [coords, setCoords] = useState<LngLat | null>(null);
  const [address, setAddress] = useState('');
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  const locate = useCallback(async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setDenied(true);
        return null;
      }
      setDenied(false);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const c: LngLat = [pos.coords.longitude, pos.coords.latitude];
      setCoords(c);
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
    getLastLocation().then((saved) => {
      if (saved?.coords) {
        setCoords(saved.coords);
        setAddress(saved.address);
      }
    });
    if (auto) locate();
  }, [auto, locate]);

  return { coords, address, locating, denied, locate };
}

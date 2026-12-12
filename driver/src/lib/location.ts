import * as Location from 'expo-location';

/** [lng, lat] like the website (GeoJSON order, what the API stores). */
export type Coords = [number, number];

let last: Coords | null = null;
export const lastCoords = () => last;
export const setLastCoords = (c: Coords) => {
  last = c;
};

export async function ensureLocationPermission(): Promise<boolean> {
  const cur = await Location.getForegroundPermissionsAsync();
  if (cur.granted) return true;
  const next = await Location.requestForegroundPermissionsAsync();
  return next.granted;
}

export async function currentCoords(opts: { fast?: boolean } = {}): Promise<Coords> {
  if (!(await ensureLocationPermission())) throw new Error('Location permission is needed to go online and receive rides.');
  if (opts.fast) {
    const known = await Location.getLastKnownPositionAsync({ maxAge: 60000 }).catch(() => null);
    if (known) {
      last = [known.coords.longitude, known.coords.latitude];
      return last;
    }
  }
  const pos = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('Could not get your location. Check that GPS is on.')), 12000)),
  ]);
  last = [pos.coords.longitude, pos.coords.latitude];
  return last;
}

export const toLatLng = (c?: any): { latitude: number; longitude: number } | null => {
  const arr = Array.isArray(c) ? c : c?.coordinates;
  const [lng, lat] = arr || [];
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return null;
  return { latitude: Number(lat), longitude: Number(lng) };
};

export const metersBetween = (a: Coords, b: Coords) => {
  const R = 6371000;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b[1] - a[1]);
  const dLng = toR(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[1])) * Math.cos(toR(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

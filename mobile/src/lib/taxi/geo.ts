import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

/**
 * Places, reverse geocoding and driving routes.
 * Google (Places API (New) / Routes API) when the app has an Android Maps
 * key; otherwise the free OpenStreetMap services (Photon search, OSRM routes).
 * Coordinates follow the taxi API: [lng, lat].
 */

export type LngLat = [number, number];
export type Place = { id: string; title: string; subtitle?: string; coords?: LngLat; googlePlaceId?: string };

const KEY: string = (Constants.expoConfig?.extra as any)?.googleMapsKey || '';
export const HAS_GOOGLE = Boolean(KEY) && Platform.OS !== 'web';

const googleHeaders = () => ({
  'Content-Type': 'application/json',
  'X-Goog-Api-Key': KEY,
  // Lets an Android-restricted key work for the REST APIs.
  'X-Android-Package': Application.applicationId || 'com.mydestination.user',
});

const ok = (n: unknown) => Number.isFinite(Number(n));

export const haversineMeters = (a: LngLat, b: LngLat) => {
  if (![a?.[0], a?.[1], b?.[0], b?.[1]].every(ok)) return 0;
  const toR = (v: number) => (v * Math.PI) / 180;
  const dLat = toR(b[1] - a[1]);
  const dLng = toR(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[1])) * Math.cos(toR(b[1])) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
};

/** Same fallback the website uses: 24 km/h city speed. */
export const estimateMinutes = (meters: number) => (meters > 0 ? Math.max(1, Math.round(meters / ((24 * 1000) / 60))) : 0);

/* ---------------- search ---------------- */

export async function searchPlaces(query: string, near?: LngLat | null): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  if (HAS_GOOGLE) {
    try {
      const body: any = { input: q, includedRegionCodes: ['in'] };
      if (near) body.locationBias = { circle: { center: { latitude: near[1], longitude: near[0] }, radius: 50000 } };
      const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', { method: 'POST', headers: googleHeaders(), body: JSON.stringify(body) });
      const json = await res.json();
      if (res.ok && Array.isArray(json.suggestions)) {
        return json.suggestions
          .map((s: any) => s.placePrediction)
          .filter(Boolean)
          .map((p: any) => ({
            id: p.placeId,
            googlePlaceId: p.placeId,
            title: p.structuredFormat?.mainText?.text || p.text?.text || '',
            subtitle: p.structuredFormat?.secondaryText?.text || '',
          }));
      }
    } catch {
      // fall through to Photon
    }
  }
  const params = new URLSearchParams({ q, limit: '8', lang: 'en' });
  if (near) {
    params.set('lat', String(near[1]));
    params.set('lon', String(near[0]));
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`);
  const json = await res.json();
  return (json.features || [])
    .filter((f: any) => !f.properties?.countrycode || f.properties.countrycode === 'IN')
    .map((f: any, i: number) => {
      const p = f.properties || {};
      const title = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.city || 'Place';
      const subtitle = [p.street && p.name ? p.street : '', p.district, p.city, p.state].filter(Boolean).filter((v, idx, arr) => arr.indexOf(v) === idx && v !== title).join(', ');
      return { id: `${p.osm_id || i}`, title, subtitle, coords: f.geometry?.coordinates as LngLat };
    });
}

/** Coordinates for a search result (Google results need a details call). */
export async function resolvePlace(place: Place): Promise<{ coords: LngLat; address: string } | null> {
  const address = [place.title, place.subtitle].filter(Boolean).join(', ');
  if (place.coords) return { coords: place.coords, address };
  if (!place.googlePlaceId || !HAS_GOOGLE) return null;
  const res = await fetch(`https://places.googleapis.com/v1/places/${place.googlePlaceId}`, {
    headers: { ...googleHeaders(), 'X-Goog-FieldMask': 'location,formattedAddress,displayName' },
  });
  const json = await res.json();
  if (!res.ok || !json.location) return null;
  return { coords: [json.location.longitude, json.location.latitude], address: json.formattedAddress || address };
}

export async function reverseGeocode(coords: LngLat): Promise<string> {
  const [lng, lat] = coords;
  if (HAS_GOOGLE) {
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${KEY}`, {
        headers: { 'X-Android-Package': Application.applicationId || 'com.mydestination.user' },
      });
      const json = await res.json();
      if (json.results?.[0]?.formatted_address) return json.results[0].formatted_address;
    } catch {
      // fall through
    }
  }
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en`);
    const json = await res.json();
    const p = json.features?.[0]?.properties;
    if (p) return [p.name, p.street, p.district, p.city, p.state].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
  } catch {
    // ignore
  }
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/* ---------------- routes ---------------- */

export type RouteInfo = { distanceMeters: number; durationMinutes: number; path: { latitude: number; longitude: number }[] };

const decodePolyline = (encoded: string) => {
  const points: { latitude: number; longitude: number }[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
};

/** Driving distance/time between points (with optional stops). Always resolves. */
export async function getRoute(points: LngLat[]): Promise<RouteInfo> {
  const valid = points.filter((p) => p && ok(p[0]) && ok(p[1]));
  const straight = valid.slice(1).reduce((sum, p, i) => sum + haversineMeters(valid[i], p), 0);
  const fallback: RouteInfo = {
    distanceMeters: straight,
    durationMinutes: estimateMinutes(straight),
    path: valid.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
  };
  if (valid.length < 2) return fallback;
  if (HAS_GOOGLE) {
    try {
      const wp = (p: LngLat) => ({ location: { latLng: { latitude: p[1], longitude: p[0] } } });
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: { ...googleHeaders(), 'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline' },
        body: JSON.stringify({
          origin: wp(valid[0]),
          destination: wp(valid[valid.length - 1]),
          intermediates: valid.slice(1, -1).map(wp),
          travelMode: 'DRIVE',
        }),
      });
      const json = await res.json();
      const r = json.routes?.[0];
      if (res.ok && r) {
        return {
          distanceMeters: Number(r.distanceMeters) || straight,
          durationMinutes: Math.max(1, Math.round(parseInt(String(r.duration || '0'), 10) / 60)),
          path: r.polyline?.encodedPolyline ? decodePolyline(r.polyline.encodedPolyline) : fallback.path,
        };
      }
    } catch {
      // fall through to OSRM
    }
  }
  try {
    const coords = valid.map((p) => `${p[0]},${p[1]}`).join(';');
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=polyline`);
    const json = await res.json();
    const r = json.routes?.[0];
    if (json.code === 'Ok' && r) {
      return {
        distanceMeters: Math.round(r.distance),
        durationMinutes: Math.max(1, Math.round(r.duration / 60)),
        path: r.geometry ? decodePolyline(r.geometry) : fallback.path,
      };
    }
  } catch {
    // ignore
  }
  return fallback;
}

export const toLatLng = (c?: LngLat | number[] | null) =>
  c && ok(c[0]) && ok(c[1]) ? { latitude: Number(c[1]), longitude: Number(c[0]) } : null;

export const formatDistance = (m?: number | null) => {
  const meters = Number(m);
  if (!Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.max(50, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters >= 10000 ? 0 : 1)} km`;
};

import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { useEffect, useState } from 'react';
import { taxiApi } from '../api';
import { storage } from '../storage';

/**
 * Places, reverse geocoding and driving routes.
 * Google (Places API (New) / Routes API) with the key the admin sets in
 * Integration settings → Map APIs (GET /api/taxi/common/map-config);
 * Google only: without a key, search returns nothing, addresses fall back to
 * coordinates and routes to a straight-line estimate.
 * Coordinates follow the taxi API: [lng, lat].
 */

export type LngLat = [number, number];
export type Place = { id: string; title: string; subtitle?: string; coords?: LngLat; googlePlaceId?: string };

/* ---------------- Maps key (from the backend) ---------------- */

const KEY_CACHE = 'md_maps_key';
const TYPE_CACHE = 'md_map_type';
// Build-time key (app.config.js) only as a last resort; the backend's admin setting wins.
let KEY: string = (Constants.expoConfig?.extra as any)?.googleMapsKey || '';
// Admin → Map APIs → map type: 'google_map' (default) or 'open_street' (no Google at all).
let TYPE = 'google_map';
let loading: Promise<string> | null = null;
const listeners = new Set<(k: string) => void>();
/** The key the app may use: none when the admin picked OpenStreetMap. */
const effectiveKey = () => (TYPE === 'open_street' ? '' : KEY);
const notify = () => listeners.forEach((l) => l(effectiveKey()));
const setKey = (k: string) => {
  if (!k || k === KEY) return;
  KEY = k;
  notify();
};
const setType = (t: string) => {
  if (!t || t === TYPE) return;
  TYPE = t;
  notify();
};

/** Loads the key once per app start: cached value first, then the server. */
export function loadMapsKey(): Promise<string> {
  if (loading) return loading;
  loading = (async () => {
    const [cached, cachedType] = await Promise.all([storage.get(KEY_CACHE).catch(() => null), storage.get(TYPE_CACHE).catch(() => null)]);
    if (cachedType) setType(cachedType);
    if (cached) setKey(cached);
    try {
      const res = await taxiApi.get('/common/map-config');
      const t = String(res.data?.data?.map_type || '').trim();
      if (t) {
        setType(t);
        await storage.set(TYPE_CACHE, t);
      }
      const k = String(res.data?.data?.google_map_key || '').trim();
      if (k) {
        setKey(k);
        if (k !== cached) await storage.set(KEY_CACHE, k);
      }
    } catch {
      loading = null; // retry next time (e.g. not signed in yet)
    }
    return effectiveKey();
  })();
  return loading;
}

/** Current key ('' = no Google services). */
export const mapsKey = () => effectiveKey();
const hasGoogle = () => Boolean(effectiveKey());

/** React hook: the key, updating once the backend answers. */
export function useMapsKey(): string {
  const [k, setK] = useState(effectiveKey());
  useEffect(() => {
    listeners.add(setK);
    loadMapsKey().then(setK);
    return () => {
      listeners.delete(setK);
    };
  }, []);
  return k;
}


const googleHeaders = () => ({
  'Content-Type': 'application/json',
  'X-Goog-Api-Key': KEY,
  // Lets an Android-restricted key work for the REST APIs (not sent from the web preview: CORS).
  ...(Platform.OS === 'web' ? {} : { 'X-Android-Package': Application.applicationId || 'com.mydestination.user' }),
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
  await loadMapsKey();
  if (hasGoogle()) {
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
      // network error: no suggestions this time
    }
  }
  return [];
}

/** Coordinates for a search result (Google results need a details call). */
export async function resolvePlace(place: Place): Promise<{ coords: LngLat; address: string } | null> {
  const address = [place.title, place.subtitle].filter(Boolean).join(', ');
  if (place.coords) return { coords: place.coords, address };
  if (!place.googlePlaceId || !hasGoogle()) return null;
  const res = await fetch(`https://places.googleapis.com/v1/places/${place.googlePlaceId}`, {
    headers: { ...googleHeaders(), 'X-Goog-FieldMask': 'location,formattedAddress,displayName' },
  });
  const json = await res.json();
  if (!res.ok || !json.location) return null;
  return { coords: [json.location.longitude, json.location.latitude], address: json.formattedAddress || address };
}

export async function reverseGeocode(coords: LngLat): Promise<string> {
  const [lng, lat] = coords;
  await loadMapsKey();
  if (hasGoogle()) {
    try {
      const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${KEY}`, {
        headers: Platform.OS === 'web' ? {} : { 'X-Android-Package': Application.applicationId || 'com.mydestination.user' },
      });
      const json = await res.json();
      if (json.results?.[0]?.formatted_address) return json.results[0].formatted_address;
    } catch {
      // fall through
    }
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
  await loadMapsKey();
  if (hasGoogle()) {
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
      // network error: use the straight-line estimate
    }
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

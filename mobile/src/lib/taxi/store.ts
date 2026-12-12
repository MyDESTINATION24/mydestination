import { storage } from '../storage';
import type { LngLat } from './geo';

/**
 * Hand-off between taxi screens (the website passes this as router state)
 * plus the persisted "current ride" so the app can resume tracking.
 */

export type TripDraft = {
  pickup: string;
  drop: string;
  pickupCoords: LngLat | null;
  dropCoords: LngLat | null;
  stops: string[];
  stopCoords?: LngLat[];
  service_location_id?: string;
  transport_type?: string;
  serviceType?: 'ride' | 'intercity' | 'delivery' | string;
  intercity?: any;
  rideMode?: 'now' | 'schedule';
  scheduledAt?: string | null;
  estimatedDistanceMeters?: number;
  estimatedDurationMinutes?: number;
  // filled by the vehicle screen
  vehicle?: any;
  vehicleTypeId?: string;
  vehicleIconType?: string;
  vehicleIconUrl?: string;
  paymentMethod?: string;
  fare?: number;
  baseFare?: number;
  promo_code?: string;
  bookingMode?: string;
  pricingNegotiationMode?: string;
  bidStepAmount?: number;
  bidFloorFare?: number;
  bidCeilingMaxFare?: number;
  userMaxBidFare?: number;
  bidIncrement?: number;
  allowedPaymentMethods?: string[];
  searchNonce?: string;
  [key: string]: any;
};

let draft: TripDraft = { pickup: '', drop: '', pickupCoords: null, dropCoords: null, stops: [] };
export const getTrip = () => draft;
export const setTrip = (patch: Partial<TripDraft>) => {
  draft = { ...draft, ...patch };
  return draft;
};
export const resetTrip = (base?: Partial<TripDraft>) => {
  draft = { pickup: '', drop: '', pickupCoords: null, dropCoords: null, stops: [], ...(base || {}) };
  return draft;
};

/* ---------- current ride (persisted) ---------- */

const RIDE_KEY = 'md_taxi_current_ride';
const ACTIVE = new Set(['accepted', 'arriving', 'started', 'ongoing', 'assigned', 'confirmed', 'end_requested']);
const TERMINAL = new Set(['completed', 'cancelled', 'delivered']);

export type CurrentRide = TripDraft & { rideId: string; otp?: string; driver?: any; status?: string; liveStatus?: string; updatedAt?: number; kind?: 'ride' | 'parcel' };

export const isActiveRide = (r?: CurrentRide | null) => {
  if (!r?.rideId) return false;
  const s = String(r.status || '').toLowerCase();
  const l = String(r.liveStatus || '').toLowerCase();
  if (TERMINAL.has(s) || TERMINAL.has(l)) return false;
  return ACTIVE.has(l || s || 'accepted');
};

export const saveCurrentRide = (r: CurrentRide) =>
  storage.setJSON(RIDE_KEY, { ...r, status: r.status || 'accepted', liveStatus: r.liveStatus || r.status || 'accepted', updatedAt: Date.now() });
export const getCurrentRide = () => storage.getJSON<CurrentRide>(RIDE_KEY);
export const clearCurrentRide = () => storage.remove(RIDE_KEY);

/* ---------- last known location ---------- */

const LOC_KEY = 'md_taxi_last_location';
export type SavedLocation = { address: string; coords: LngLat; updatedAt: number };
export const saveLastLocation = (l: Omit<SavedLocation, 'updatedAt'>) => storage.setJSON(LOC_KEY, { ...l, updatedAt: Date.now() });
export const getLastLocation = () => storage.getJSON<SavedLocation>(LOC_KEY);

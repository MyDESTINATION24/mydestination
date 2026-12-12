import { req, unwrap } from './api';

/** Ride/parcel job helpers shared by home, incoming request and active trip (website DriverHome/ActiveTrip). */
export type JobType = 'ride' | 'parcel' | 'intercity';

export const jobType = (job: any = {}): JobType => {
  const v = String(job.type || job.serviceType || 'ride').toLowerCase();
  if (v === 'parcel') return 'parcel';
  if (v === 'intercity') return 'intercity';
  return 'ride';
};

export const jobTitle = (t: JobType) => (t === 'parcel' ? 'Delivery' : t === 'intercity' ? 'Intercity Ride' : 'Taxi Ride');

export const formatPoint = (point: any, fallback: string) => {
  const [lng, lat] = point?.coordinates || [];
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) return `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;
  return fallback;
};

export const tripDistance = (job: any = {}) => {
  const m = Number(job.estimatedDistanceMeters || job.raw?.estimatedDistanceMeters || 0);
  if (Number.isFinite(m) && m > 0) return m < 1000 ? `${Math.max(50, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km`;
  return '';
};

export const distanceLabel = (meters: number) => {
  const v = Number(meters || 0);
  if (!Number.isFinite(v) || v <= 0) return 'Nearby';
  return v < 1000 ? `${Math.round(v)} m` : `${(v / 1000).toFixed(1)} km`;
};

export const formatDateTime = (value: any) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const isFuture = (value: any) => {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime()) && d.getTime() > Date.now();
};

/** Incoming request shape (website onRideRequest). */
export const toRequest = (data: any) => {
  const type = jobType(data);
  return {
    type,
    title: jobTitle(type),
    fare: Number(data.fare || 0),
    payment: String(data.paymentMethod || 'Cash'),
    pickup: data.pickupAddress || formatPoint(data.pickupLocation, 'Pickup location'),
    drop: data.dropAddress || formatPoint(data.dropLocation, 'Drop location'),
    distance: tripDistance(data),
    rideId: String(data.rideId || ''),
    durationSeconds: Number(data.acceptRejectDurationSeconds || data.expiresInSeconds || 15) || 15,
    expiresAt: data.requestExpiresAt ? new Date(data.requestExpiresAt).getTime() : 0,
    receivedAt: Date.now(),
    raw: data,
  };
};
export type RideRequest = ReturnType<typeof toRequest>;

/** GET /rides/active/me or /deliveries/active/me → current job (or null). */
export async function fetchActiveJob(type: 'ride' | 'parcel' = 'ride') {
  const endpoint = type === 'parcel' ? '/deliveries/active/me' : '/rides/active/me';
  const body = await req.get(endpoint, { params: { t: Date.now(), type } });
  const job = unwrap(body);
  return job?.rideId ? job : null;
}

export async function findActiveJob() {
  const [p, r] = await Promise.allSettled([fetchActiveJob('parcel'), fetchActiveJob('ride')]);
  const parcel = p.status === 'fulfilled' ? p.value : null;
  const ride = r.status === 'fulfilled' ? r.value : null;
  return parcel || ride || null;
}

/** Wallet gate for going online / receiving requests (website getWalletAlertState). */
export const walletAlert = (wallet: any = {}, ignore = false) => {
  const balance = Number(wallet.balance || 0);
  const cashLimit = Math.max(0, Number(wallet.cashLimit || 0));
  const minimum = Number(wallet.minimumBalanceForOrders || 0);
  const used = Math.max(0, balance < 0 ? Math.abs(balance) : 0);
  const remaining = Math.max(0, cashLimit - used);
  const threshold = cashLimit > 0 ? Math.min(cashLimit, Math.max(50, cashLimit * 0.15)) : 0;
  const belowMinimum = balance <= minimum;
  const exceeded = cashLimit > 0 && remaining <= 0;
  const blocked = ignore ? false : Boolean(wallet.isBlocked) || belowMinimum || exceeded;
  const warning = ignore ? false : !blocked && used > 0 && remaining <= threshold;
  return { balance, cashLimit, minimum, used, remaining, belowMinimum: !ignore && belowMinimum, exceeded: !ignore && exceeded, blocked, warning };
};

export const isOwnerManaged = (driver: any = {}) => {
  const t = String(driver?.accountType || driver?.onboarding?.accountType || driver?.onboarding?.role || driver?.role || '').toLowerCase();
  return Boolean(driver?.owner_id || driver?.ownerId || driver?.fleet_id || driver?.fleetId || driver?.owner?._id || driver?.onboarding?.owner_id || ['fleet_driver', 'fleet_drivers'].includes(t));
};

/** Documents that block going online (expired / rejected). */
export const documentBlockers = (driver: any) => {
  const docs = driver?.documents || {};
  const expired: string[] = [];
  const rejected: { label: string; reason: string }[] = [];
  for (const [key, d] of Object.entries<any>(docs)) {
    if (!d || typeof d !== 'object') continue;
    const label = d.label || d.name || key.replace(/[_-]+/g, ' ');
    const status = String(d.status || d.verificationStatus || '').toLowerCase();
    if (['rejected', 'declined'].includes(status)) rejected.push({ label, reason: String(d.comment || d.reason || d.rejection_reason || '') });
    const exp = d.expiryDate || d.expiry_date;
    if (d.expired === true || (exp && new Date(exp).getTime() < Date.now())) expired.push(label);
  }
  return { expired, rejected };
};

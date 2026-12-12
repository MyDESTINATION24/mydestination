import { SITE_URL } from '../config';

/** Ported 1:1 from the website's SelectVehicle.jsx so quotes match the server. */

export type Availability = {
  drivers: any[];
  totalDrivers: number;
  closestDriverDistanceMeters: number | null;
  closestDriverEtaMinutes: number | null;
  allowedPaymentMethods: string[];
};
export const DEFAULT_AVAILABILITY: Availability = {
  drivers: [],
  totalDrivers: 0,
  closestDriverDistanceMeters: null,
  closestDriverEtaMinutes: null,
  allowedPaymentMethods: ['cash', 'online'],
};

export const PAYMENT_OPTIONS = [
  { id: 'cash', stateValue: 'Cash', label: 'Cash', sub: 'Pay after ride' },
  { id: 'online', stateValue: 'Online Payment', label: 'Online Payment', sub: 'UPI, cards or wallets' },
] as const;

export const normalizeAllowedPaymentMethods = (value: unknown): string[] => {
  const items = Array.isArray(value) ? value : [];
  const out = [...new Set(items.map((i) => String(i || '').trim().toLowerCase()).filter((i) => i === 'cash' || i === 'online'))];
  return out.length ? out : ['cash', 'online'];
};

export const unwrap = (res: any) => res?.data?.data || res?.data || res;

export const getTypeLabel = (t: any) => t?.name || t?.vehicle_type || t?.label || 'Vehicle';
const iconValue = (t: any) => String(t?.icon_types || t?.vehicleIconType || t?.name || '').toLowerCase();

/** Map marker image (custom upload, else the website's stock icon). */
export const vehicleMapIcon = (t: any) => {
  const custom = String(t?.map_icon || t?.icon || t?.vehicleIconUrl || '').trim();
  if (custom) return custom;
  const v = iconValue(t);
  const file = v.includes('bike')
    ? '1_Bike.png'
    : v.includes('auto')
      ? '2_AutoRickshaw.png'
      : v.includes('ehc')
        ? 'ehcv.png'
        : v.includes('hcv')
          ? 'hcv.png'
          : v.includes('lcv')
            ? 'LCV.png'
            : v.includes('mcv')
              ? 'mcv.png'
              : v.includes('truck')
                ? 'truck.png'
                : v.includes('lux')
                  ? 'Luxury.png'
                  : v.includes('premium')
                    ? 'Premium.png'
                    : v.includes('suv')
                      ? 'SUV.png'
                      : '4_Taxi.png';
  return `${SITE_URL}/${file}`;
};

/** Picture shown in the vehicle list. */
export const vehiclePreviewImage = (t: any) => String(t?.image || t?.preview_image || t?.previewImage || '').trim() || vehicleMapIcon(t);

export const vehicleCapacity = (t: any) => {
  const v = iconValue(t);
  if (v.includes('bike')) return 1;
  if (v.includes('auto')) return 3;
  if (v.includes('suv')) return 6;
  return 4;
};

const fallbackEstimate = (t: any) => {
  const v = iconValue(t);
  const label = getTypeLabel(t).toLowerCase();
  if (v.includes('bike') || label.includes('bike')) return 22;
  if (v.includes('auto') || label.includes('auto')) return 40;
  if (v.includes('premium') || v.includes('lux') || label.includes('premium') || label.includes('lux')) return 130;
  if (v.includes('suv') || label.includes('suv')) return 150;
  return 106;
};

export type Vehicle = {
  id: string;
  vehicleTypeId: string;
  transportType: string;
  iconType: string;
  icon: string;
  vehicleIconUrl: string;
  name: string;
  capacity: number;
  sublabel: string;
  price: number;
  dispatchType: string;
  supportsBidding: boolean;
  bidStepAmount: number;
  maxBidSteps: number;
  raw: any;
  pricingRule?: any;
};

export const normalizeVehicleType = (t: any, index: number): Vehicle => {
  const dispatchType = String(t?.dispatch_type || 'normal').trim().toLowerCase();
  return {
    id: String(t?._id || t?.id || t?.name || index),
    vehicleTypeId: t?._id || t?.id || '',
    transportType: String(t?.transport_type || 'taxi').trim().toLowerCase() || 'taxi',
    iconType: t?.icon_types || 'car',
    icon: vehiclePreviewImage(t),
    vehicleIconUrl: vehicleMapIcon(t),
    name: getTypeLabel(t),
    capacity: vehicleCapacity(t),
    sublabel: t?.short_description || t?.description || 'Available ride',
    price: fallbackEstimate(t),
    dispatchType,
    supportsBidding: dispatchType === 'bidding' || dispatchType === 'both',
    bidStepAmount: 10,
    maxBidSteps: 5,
    raw: t,
  };
};

export const getVehicleTypes = (res: any) => {
  const d = unwrap(res);
  return (d?.vehicle_types || d?.results || (Array.isArray(d) ? d : [])) as any[];
};

export const getSetPriceRows = (res: any) => {
  const d = unwrap(res);
  return ((d?.paginator?.data || d?.results || []) as any[]).filter((r) => String(r?.pricing_scope || 'ride').trim().toLowerCase() === 'ride');
};

const nid = (v: any) => String(v?._id || v?.id || v || '').trim();
const num = (v: any, f = 0) => (Number.isFinite(Number(v)) ? Number(v) : f);
const ruleLocationId = (r: any) =>
  nid(r?.service_location_id?._id || r?.service_location_id?.id || r?.service_location_id || r?.zone?.service_location?._id || r?.zone?.service_location?.id || r?.zone?.service_location_id || '');
const normalizeTransport = (v: any) => {
  const n = String(v || 'taxi').trim().toLowerCase() || 'taxi';
  return n === 'both' || n === 'all' ? 'taxi' : n;
};

export const findBestPricingRule = ({ rules, vehicleTypeId, serviceLocationId, transportType }: { rules: any[]; vehicleTypeId: string; serviceLocationId?: string; transportType?: string }) => {
  const vt = nid(vehicleTypeId);
  const loc = nid(serviceLocationId);
  const tt = normalizeTransport(transportType);
  const candidates = [...rules]
    .filter((r) => {
      const active = Number(r?.active ?? 1) === 1 && String(r?.status || 'active').toLowerCase() !== 'inactive' && String(r?.pricing_scope || 'ride').toLowerCase() === 'ride';
      const ruleT = String(r?.transport_type || 'taxi').trim().toLowerCase();
      return nid(r?.vehicle_type?._id || r?.vehicle_type || r?.type_id) === vt && active && (ruleT === tt || ruleT === 'both');
    })
    .sort((a, b) => new Date(b?.updatedAt || b?.createdAt || 0).getTime() - new Date(a?.updatedAt || a?.createdAt || 0).getTime());
  if (!candidates.length) return null;
  const exactT = (r: any) => String(r?.transport_type || 'taxi').trim().toLowerCase() === tt;
  return (
    candidates.find((r) => loc && ruleLocationId(r) === loc && exactT(r)) ||
    candidates.find((r) => loc && ruleLocationId(r) === loc) ||
    candidates.find((r) => !ruleLocationId(r) && exactT(r)) ||
    candidates.find((r) => !ruleLocationId(r)) ||
    candidates[0]
  );
};

export const estimateFare = ({ vehicle, rule, distanceMeters, durationMinutes }: { vehicle: Vehicle; rule: any; distanceMeters: number; durationMinutes: number }) => {
  const fallback = fallbackEstimate(vehicle?.raw || vehicle);
  if (!rule) return fallback;
  const km = Math.max(0, Number(distanceMeters || 0) / 1000);
  const base = num(rule.base_price);
  const baseDistance = Math.max(0, num(rule.base_distance));
  const perKm = num(rule.price_per_distance);
  const perMin = num(rule.time_price);
  const tax = num(rule.service_tax);
  const subtotal =
    baseDistance > 0 && km <= baseDistance ? base : base + Math.max(0, km - baseDistance) * perKm + Math.max(0, Number(durationMinutes || 0)) * perMin;
  if (subtotal <= 0) return fallback;
  return Math.max(0, Math.round(subtotal + (subtotal * tax) / 100));
};

export const resolveTransportType = (...values: any[]) => {
  for (const v of values) {
    const n = String(v || '').trim().toLowerCase();
    if (!n || n === 'both' || n === 'all') continue;
    return n;
  }
  return 'taxi';
};

export const clampPct = (v: any, f = 0) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Number(v))) : f);
export const posInt = (v: any, f: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : f);

export const alignBidToStep = ({ baseFare, amount, stepAmount, direction = 'up' }: { baseFare: number; amount: number; stepAmount: number; direction?: 'up' | 'down' }) => {
  const b = Math.max(0, Math.round(baseFare || 0));
  const s = posInt(stepAmount, 10);
  const delta = Math.max(0, Math.round(amount || 0)) - b;
  if (!delta) return b;
  const steps = direction === 'down' ? Math.floor(Math.abs(delta) / s) : Math.ceil(Math.abs(delta) / s);
  return Math.max(0, b + Math.sign(delta) * steps * s);
};

export const formatPromoSummary = (p: any) => {
  const parts: string[] = [];
  const pct = Math.max(0, Number(p?.discount_percentage || 0));
  const max = Math.max(0, Number(p?.maximum_discount_amount || 0));
  const min = Math.max(0, Number(p?.minimum_trip_amount || 0));
  if (pct) parts.push(`${pct}% off`);
  if (max) parts.push(`up to ₹${Math.round(max)}`);
  if (min) parts.push(`min ₹${Math.round(min)}`);
  return parts.join(' • ') || 'Promo available';
};

export const formatAvailability = (a: Availability) => {
  if (!a?.totalDrivers) return 'Not available right now';
  const eta = a.closestDriverEtaMinutes || 1;
  const drop = new Date(Date.now() + Math.max(6, eta + 10) * 60000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const d = Number(a.closestDriverDistanceMeters);
  const dist = !Number.isFinite(d) ? '' : d < 1000 ? `${Math.max(50, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(d >= 10000 ? 0 : 1)} km`;
  return `Closest driver ${dist} away · ${eta} min · Drop ${drop}`;
};

export const availabilityBadge = (a: Availability) => {
  if (!a?.totalDrivers) return 'NOT AVAILABLE';
  if ((a.closestDriverEtaMinutes || Infinity) <= 2) return 'FASTEST';
  if (a.totalDrivers >= 5) return 'POPULAR';
  return null;
};

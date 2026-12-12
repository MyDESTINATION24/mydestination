/** Rental flow hand-off + vehicle normalisation (website's BikeRentalHome / RentalDeposit). */
export type Duration = 'Hourly' | 'Half-Day' | 'Daily';

const bucket = (pricing: any[], min: number, max = Infinity) =>
  pricing.find((p) => Number(p.durationHours || 0) >= min && Number(p.durationHours || 0) <= max && p.active !== false);

export const normalizeRentalVehicle = (item: any = {}) => {
  const pricing: any[] = Array.isArray(item.pricing) ? item.pricing : [];
  const hourly = bucket(pricing, 1, 5) || pricing[0] || null;
  const halfDay = bucket(pricing, 6, 12) || hourly || pricing[0] || null;
  const daily = bucket(pricing, 24) || pricing[pricing.length - 1] || halfDay || hourly;
  const isBike = String(item.vehicleCategory || '').toLowerCase() === 'bike';
  const features = new Set<string>((item.amenities || []).filter(Boolean));
  if (Number(item.capacity) > 0) features.add(`${item.capacity} seat${Number(item.capacity) === 1 ? '' : 's'}`);
  if (Number(item.luggageCapacity) > 0) features.add(`${item.luggageCapacity} bag space`);
  if (!features.size) features.add(isBike ? 'Helmet included' : 'Comfort ride');
  const gallery = [item.coverImage, item.image, ...(item.galleryImages || []), ...(item.gallery || []), item.map_icon].filter((v, i, a) => v && a.indexOf(v) === i);
  return {
    id: String(item.id || item._id),
    name: item.name || 'Rental vehicle',
    image: item.image || gallery[0] || '',
    gallery,
    category: item.vehicleCategory || 'Vehicle',
    isBike,
    fuel: isBike ? 'Self-drive · License required' : 'Self-drive · Clean and sanitized',
    prices: { Hourly: Number(hourly?.price || 0), 'Half-Day': Number(halfDay?.price || 0), Daily: Number(daily?.price || 0) } as Record<Duration, number>,
    kmLimit: { Hourly: Number(hourly?.includedKm || 0), 'Half-Day': Number(halfDay?.includedKm || 0), Daily: Number(daily?.includedKm || 0) } as Record<Duration, number>,
    features: [...features].slice(0, 6),
    rawPricing: [...pricing].sort((a, b) => Number(a.durationHours || 0) - Number(b.durationHours || 0)),
    serviceStoreIds: (item.serviceStoreIds || []).map(String),
    capacity: Number(item.capacity || 0),
    luggageCapacity: Number(item.luggageCapacity || 0),
    shortDescription: item.short_description || '',
    description: item.description || '',
    advancePayment: {
      enabled: Boolean(item.advancePayment?.enabled),
      amount: Number(item.advancePayment?.amount || 0),
      label: item.advancePayment?.label || 'Advance booking payment',
      notes: item.advancePayment?.notes || '',
    },
  };
};
export type RentalVehicle = ReturnType<typeof normalizeRentalVehicle>;

export type RentalFlow = {
  vehicle?: RentalVehicle;
  duration?: Duration;
  selectedPackage?: any;
  serviceLocation?: any;
  pickup?: string; // YYYY-MM-DDTHH:mm
  returnTime?: string;
  totalCost?: number;
  rentalKyc?: { completedAt: string; documents: any };
  bookingRequest?: any;
  paymentStatus?: string;
  paymentMethod?: string;
  deposit?: number;
};

let flow: RentalFlow = {};
export const getRental = () => flow;
export const setRental = (patch: Partial<RentalFlow>) => {
  flow = { ...flow, ...patch };
  return flow;
};
export const resetRental = (base: Partial<RentalFlow> = {}) => {
  flow = { ...base };
  return flow;
};

export const defaultPackageFor = (rows: any[], duration: Duration) => {
  if (!rows.length) return null;
  if (duration === 'Daily') return rows.find((r) => Number(r.durationHours || 0) >= 24) || rows[rows.length - 1];
  if (duration === 'Half-Day') return rows.find((r) => Number(r.durationHours || 0) >= 6 && Number(r.durationHours || 0) <= 12) || rows[Math.min(1, rows.length - 1)];
  return rows.find((r) => Number(r.durationHours || 0) <= 6) || rows[0];
};

/** Cost for a pickup/return window (website's RentalSchedule). */
export const rentalCost = (pickup: string, ret: string, pkg: any, vehicle: RentalVehicle | undefined, duration: Duration) => {
  const hrs = Math.max(0, (+new Date(ret) - +new Date(pickup)) / 3600000);
  let cost = 0;
  let extraHours = 0;
  let extraRate = 0;
  if (pkg?.price && pkg?.durationHours) {
    const included = Math.max(1, Number(pkg.durationHours || 0));
    extraRate = Math.max(0, Number(pkg.extraHourPrice || 0));
    extraHours = Math.max(0, hrs - included);
    cost = Number(pkg.price || 0) + Math.ceil(extraHours) * extraRate;
  } else if (vehicle) {
    if (duration === 'Hourly') cost = Math.ceil(hrs) * vehicle.prices.Hourly;
    else if (duration === 'Half-Day') cost = Math.ceil(hrs / 6) * vehicle.prices['Half-Day'];
    else cost = Math.ceil(hrs / 24) * vehicle.prices.Daily;
  }
  return { hours: hrs, cost, extraHours, extraRate, valid: hrs > 0 };
};

/** Hand-off between bus screens (search -> list -> preview -> seats -> checkout -> confirm). */
export type BusSeat = { id: string; label: string; variant: string; price: number };
export type BusFlow = {
  fromCity: string;
  toCity: string;
  date: string; // YYYY-MM-DD
  bus?: any;
  selectedSeats?: BusSeat[];
  totalFare?: number;
  booking?: any;
};

let flow: BusFlow = { fromCity: '', toCity: '', date: '' };
export const getBusFlow = () => flow;
export const setBusFlow = (patch: Partial<BusFlow>) => {
  flow = { ...flow, ...patch };
  return flow;
};

/** Seat price by variant (website's resolveSeatPrice). */
export const seatPrice = (bus: any, seat: any) => {
  const pricing = bus?.variantPricing || {};
  const base = Number(bus?.price || 0);
  const key = String(seat?.variant || 'seat').trim().toLowerCase();
  const p = pricing?.[key] ?? pricing?.seat ?? base;
  return Number.isFinite(Number(p)) ? Number(p) : base;
};

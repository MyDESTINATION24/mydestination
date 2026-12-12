import type { Offer, RoomType } from './hotelApi';

/** Same rules as the website's PropertyDetailsPage / checkout. */

export type Guests = { rooms: number; adults: number; children: number };
export type Dates = { checkIn: string; checkOut: string };

export const roomPrice = (room?: RoomType | null) => {
  if (!room) return 0;
  if (typeof room.pricePerNight === 'number') return room.pricePerNight;
  if (typeof room.weekendPrice === 'number') return room.weekendPrice;
  return 0;
};

/** Fri and Sat nights use weekendPrice when the room has one. */
export const nightBreakup = (room: RoomType | null | undefined, dates: Dates) => {
  const base = roomPrice(room);
  if (!room || !dates.checkIn || !dates.checkOut) return { nights: 0, perNight: base };
  const start = new Date(dates.checkIn);
  const end = new Date(dates.checkOut);
  if (isNaN(+start) || isNaN(+end) || end <= start) return { nights: 0, perNight: base };
  let nights = 0;
  let total = 0;
  const cur = new Date(start);
  while (cur < end) {
    const day = cur.getDay();
    const weekend = day === 5 || day === 6;
    total += weekend && typeof room.weekendPrice === 'number' ? room.weekendPrice : base;
    nights += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return { nights, perNight: nights ? Math.round(total / nights) : base };
};

export const isBedBased = (propertyType?: string) => ['hostel', 'pg'].includes(String(propertyType || '').toLowerCase());
export const isWholeUnit = (propertyType?: string, roomCount = 0) => {
  const t = String(propertyType || '').toLowerCase();
  return t === 'villa' || (['homestay', 'apartment'].includes(t) && roomCount === 0);
};
export const unitLabel = (propertyType?: string) => {
  const t = String(propertyType || '').toLowerCase();
  if (isBedBased(t)) return 'Beds';
  if (t === 'homestay' || t === 'villa') return 'Units';
  return 'Rooms';
};

export const offerDiscount = (offer: Offer | null | undefined, gross: number) => {
  if (!offer || gross < (offer.minBookingAmount || 0)) return 0;
  let d = offer.discountType === 'percentage' ? (gross * offer.discountValue) / 100 : offer.discountValue;
  if (offer.discountType === 'percentage' && offer.maxDiscount) d = Math.min(d, offer.maxDiscount);
  return Math.min(Math.floor(d), gross);
};

export type PriceBreakdown = {
  nights: number;
  units: number;
  baseAdultsPerUnit: number;
  extraAdultsCount: number;
  extraChildrenCount: number;
  pricePerNight: number;
  extraAdultPrice: number;
  extraChildPrice: number;
  totalBasePrice: number;
  totalExtraAdultCharge: number;
  totalExtraChildCharge: number;
  grossAmount: number;
  discountAmount: number;
  couponCode: string | null;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
};

export const priceBreakdown = (args: {
  room: RoomType | null;
  dates: Dates;
  guests: Guests;
  wholeUnit: boolean;
  offer: Offer | null;
  taxRate: number;
}): PriceBreakdown | null => {
  const { room, dates, guests, wholeUnit, offer, taxRate } = args;
  if (!room || !dates.checkIn || !dates.checkOut) return null;
  const { nights } = nightBreakup(room, dates);
  if (!nights) return null;
  const units = wholeUnit ? 1 : guests.rooms;
  const baseAdultsPerUnit = room.baseAdults ?? (room.maxAdults || 2);
  const baseChildrenPerUnit = room.baseChildren ?? (room.maxChildren !== undefined ? room.maxChildren : 0);
  const extraAdultsCount = Math.max(0, guests.adults - baseAdultsPerUnit * units);
  const extraChildrenCount = Math.max(0, guests.children - baseChildrenPerUnit * units);
  const pricePerNight = roomPrice(room);
  const extraAdultPrice = room.extraAdultPrice || 0;
  const extraChildPrice = room.extraChildPrice || 0;
  const totalBasePrice = pricePerNight * nights * units;
  const totalExtraAdultCharge = extraAdultsCount * extraAdultPrice * nights;
  const totalExtraChildCharge = extraChildrenCount * extraChildPrice * nights;
  const grossAmount = totalBasePrice + totalExtraAdultCharge + totalExtraChildCharge;
  const discountAmount = offerDiscount(offer, grossAmount);
  const taxableAmount = grossAmount - discountAmount;
  // Tax is charged on the full (pre-discount) amount, as the backend does.
  const taxAmount = Math.round((grossAmount * taxRate) / 100);
  return {
    nights,
    units,
    baseAdultsPerUnit,
    extraAdultsCount,
    extraChildrenCount,
    pricePerNight,
    extraAdultPrice,
    extraChildPrice,
    totalBasePrice,
    totalExtraAdultCharge,
    totalExtraChildCharge,
    grossAmount,
    discountAmount,
    couponCode: offer && discountAmount > 0 ? offer.code : null,
    taxableAmount,
    taxAmount,
    grandTotal: taxableAmount + taxAmount,
  };
};

/** Checkout amounts for the three payment options. */
export type PayMethod = 'pay_at_hotel' | 'prepaid' | 'online';
export const checkoutAmounts = (total: number, method: PayMethod, walletBalance: number, useWallet: boolean) => {
  let prepaidDiscount = 0;
  let discountedTotal = total;
  let advance = total;
  let atHotel = 0;
  if (method === 'prepaid') {
    prepaidDiscount = Math.floor(total * 0.05);
    discountedTotal = total - prepaidDiscount;
    advance = Math.floor(discountedTotal * 0.3);
    atHotel = discountedTotal - advance;
  }
  const payableNow = method === 'prepaid' ? advance : method === 'online' ? total : 0;
  const walletAllowed = method !== 'pay_at_hotel';
  const walletDeduction = useWallet && walletAllowed ? Math.min(walletBalance, payableNow) : 0;
  return { prepaidDiscount, discountedTotal, advance, atHotel, payableNow, walletDeduction, remaining: payableNow - walletDeduction };
};

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const prettyDate = (s?: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!s) return '';
  const d = new Date(s);
  return isNaN(+d) ? '' : d.toLocaleDateString('en-IN', opts);
};

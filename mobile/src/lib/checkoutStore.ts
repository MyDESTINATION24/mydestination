import type { Property, RoomType } from './hotelApi';
import type { Dates, Guests, PriceBreakdown } from './hotelPricing';

/** Hand-off from the property page to checkout (objects don't fit in route params). */
export type HotelCheckout = {
  property: Property;
  room: RoomType;
  dates: Dates;
  guests: Guests;
  breakdown: PriceBreakdown;
  taxRate: number;
  wholeUnit: boolean;
};

let pending: HotelCheckout | null = null;
export const setHotelCheckout = (value: HotelCheckout) => {
  pending = value;
};
export const getHotelCheckout = () => pending;

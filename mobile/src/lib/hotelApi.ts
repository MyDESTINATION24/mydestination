import { api } from './api';

export type RoomType = {
  _id: string;
  name: string;
  inventoryType?: 'room' | 'bed' | 'entire' | string;
  roomCategory?: string;
  baseAdults?: number;
  baseChildren?: number;
  maxAdults?: number;
  maxChildren?: number;
  totalInventory?: number;
  bedsPerRoom?: number;
  pricePerNight: number;
  weekendPrice?: number;
  originalPrice?: number;
  extraAdultPrice?: number;
  extraChildPrice?: number;
  images?: (string | { url: string })[];
  amenities?: string[];
  description?: string;
};

export type Property = {
  _id: string;
  propertyName: string;
  propertyType: string;
  shortDescription?: string;
  description?: string;
  address?: { city?: string; state?: string; fullAddress?: string; pincode?: string; area?: string };
  location?: { coordinates?: number[] };
  coverImage?: string;
  propertyImages?: string[];
  amenities?: string[];
  avgRating?: number;
  totalReviews?: number;
  startingPrice?: number;
  originalPrice?: number;
  minPrice?: number;
  starRating?: number;
  suitability?: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
  houseRules?: string[];
  nearbyPlaces?: { name: string; type?: string; distanceKm?: number }[];
  contactNumber?: string;
  roomTypes?: RoomType[];
  [key: string]: any;
};

export type Offer = {
  _id: string;
  code: string;
  title?: string;
  subtitle?: string;
  description?: string;
  discountType: 'percentage' | 'flat' | string;
  discountValue: number;
  maxDiscount?: number;
  minBookingAmount?: number;
  image?: string;
  bg?: string;
  validTo?: string;
};

const list = (body: any): any[] => (Array.isArray(body) ? body : body?.data || body?.properties || body?.bookings || []);

export const hotelApi = {
  list: (params: Record<string, any> = {}) => api.get('/properties', { params }).then((r) => list(r.data) as Property[]),
  detail: (id: string) =>
    api.get(`/properties/${id}`).then((r) => ({
      property: (r.data?.property || r.data) as Property,
      roomTypes: (r.data?.roomTypes || []) as RoomType[],
    })),
  reviews: (propertyId: string) => api.get(`/reviews/${propertyId}`).then((r) => list(r.data)),
  createReview: (data: { propertyId: string; bookingId?: string; rating: number; comment: string }) =>
    api.post('/reviews', data).then((r) => r.data),
  offers: () => api.get('/offers').then((r) => list(r.data) as Offer[]),
  validateOffer: (code: string, bookingAmount: number) => api.post('/offers/validate', { code, bookingAmount }).then((r) => r.data),
  taxRate: () => api.get('/info/platform/financials').then((r) => Number(r.data?.taxRate || 0)),
  availability: (params: { propertyId: string; roomTypeId: string; checkIn: string; checkOut: string; rooms: number }) =>
    api.get('/availability/check', { params }).then((r) => r.data),
  saved: () => api.get('/users/saved-hotels').then((r) => (r.data?.savedHotels || []) as any[]),
  toggleSaved: (id: string) => api.post(`/users/saved-hotels/${id}`).then((r) => r.data),
  createBooking: (payload: Record<string, any>) => api.post('/bookings', payload).then((r) => r.data),
  myBookings: (type?: string) => api.get('/bookings/my', { params: type ? { type } : {} }).then((r) => list(r.data)),
  booking: (id: string) => api.get(`/bookings/${id}`).then((r) => r.data?.booking || r.data?.data || r.data),
  cancelBooking: (id: string, reason: string) => api.post(`/bookings/${id}/cancel`, { reason }).then((r) => r.data),
  verifyPayment: (data: Record<string, any>) => api.post('/payments/verify', data).then((r) => r.data),
  uiSettings: () => api.get('/hotel-ui/settings/global-default').then((r) => r.data?.data || null),
};

export const PROPERTY_TYPES = ['All', 'Hotel', 'Villa', 'Resort', 'Homestay', 'Hostel', 'PG'] as const;
export const AMENITIES = ['Wi-Fi', 'AC', 'TV', 'Parking', 'Swimming Pool', 'Gym', 'Spa', 'Restaurant', 'Room Service', 'Lift', 'Bar', 'Geyser', 'Power Backup', 'Kitchen'];
export const SUITABILITY = ['Couple Friendly', 'Family Friendly', 'Both'];
export const SORTS = [
  { label: 'Newest', value: 'newest' },
  { label: 'Price: Low to High', value: 'price_low' },
  { label: 'Price: High to Low', value: 'price_high' },
  { label: 'Top Rated', value: 'rating' },
  { label: 'Nearest', value: 'distance' },
];

export const titleCase = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const cityOf = (p?: Property) => [p?.address?.city, p?.address?.state].map((s) => String(s || '').trim()).filter(Boolean).join(', ');
export const imageOf = (img: string | { url: string } | undefined) => (typeof img === 'string' ? img : img?.url || '');

import { api } from './api';
import { storage } from './storage';

/** Wedding endpoints the customer website uses (frontend/src/services/weddingService.js + apiService.js). */
const data = <T = any>(p: Promise<{ data: any }>) => p.then((r) => r.data as T);
const list = (d: any, ...keys: string[]): any[] => {
  if (Array.isArray(d)) return d;
  for (const k of ['data', ...keys]) if (Array.isArray(d?.[k])) return d[k];
  return [];
};

export const wedding = {
  destinations: () => data(api.get('/wedding/destinations')).then((d) => list(d, 'destinations')),
  destination: (id: string) => data(api.get(`/wedding/destinations/${id}`)),
  categories: () => data(api.get('/wedding/categories')).then((d) => list(d, 'categories')),
  vendors: (params: { category?: string; destinationId?: string; city?: string } = {}) =>
    data(api.get('/wedding/vendors', { params })).then((d) => list(d, 'vendors')),
  vendor: (id: string) => data(api.get(`/wedding/vendors/${id}`)),
  venues: (params: { destinationId?: string } = {}) => data(api.get('/wedding/venues', { params })).then((d) => list(d, 'venues')),
  venue: (id: string) => data(api.get(`/wedding/venues/${id}`)),
  incrementView: (type: 'vendor' | 'venue', id: string) => api.patch(`/wedding/increment-view/${type}/${id}`).catch(() => null),
  reviews: (targetId: string) => data(api.get(`/wedding/reviews/${targetId}`)).then((d) => list(d, 'reviews')),
  createReview: (body: { name: string; email?: string; targetType: 'Vendor' | 'Venue'; targetId: string; rating: number; comment: string }) =>
    data(api.post('/wedding/reviews', body)),
  realWeddings: () => data(api.get('/wedding/real-weddings')).then((d) => list(d, 'realWeddings')),
  gallery: (params: Record<string, any> = {}) => data(api.get('/wedding/gallery', { params })).then((d) => list(d, 'images')),
  testimonials: () => data(api.get('/wedding/testimonials')).then((d) => list(d, 'testimonials')),
  submitTestimonial: (body: { name: string; location?: string; text: string; rating: number; image?: string }) => data(api.post('/wedding/testimonials', body)),
  /** name, email, phone required. targetType 'Vendor' | 'Venue' + targetId for a vendor enquiry. */
  createEnquiry: (body: Record<string, any>) => data(api.post('/wedding/enquiry', body)),
  myEnquiries: () => data(api.get('/wedding/my-enquiries')).then((d) => list(d, 'enquiries')),
  /** Percentage fee only: saves the agreed amount before paying. */
  confirmBooking: (id: string, bookingAmount: number) => data(api.post(`/wedding/enquiries/${id}/pay-and-book`, { bookingAmount })),
  /** Returns { success, url, orderId } — open url with payWithPhonePe(kind 'wedding_booking'). */
  payBooking: (id: string) => data<{ success?: boolean; url?: string; orderId?: string; message?: string }>(api.post(`/wedding/payment/booking/${id}`)),
  paymentStatus: (orderId: string) => data(api.get(`/wedding/payment/status/${orderId}`)),
  financialSettings: () => data<{ platformFee: number; platformFeeType?: 'fixed' | 'percentage' }>(api.get('/wedding/settings/financial')),
  /** body: { user, subject, priority }. Returns { data: { ticketId } }. */
  createTicket: (body: { user: string; subject: string; priority?: number }) => data(api.post('/wedding/support', body)),
  ticket: (ticketId: string) => data(api.get(`/wedding/support/${ticketId}`)).then((d) => d?.data || d),
};

/** Same buckets/filters as the website (data/weddingData.js, DestinationsPage). */
export const BUDGET_BUCKETS = [
  { label: 'Intimate', range: '₹5L – ₹15L', description: 'Small, intimate gatherings up to 100 guests', match: (p: number) => p <= 1500000 },
  { label: 'Classic', range: '₹15L – ₹40L', description: 'A beautiful celebration with 100–300 guests', match: (p: number) => p > 1500000 && p <= 4000000 },
  { label: 'Grand', range: '₹40L – ₹1Cr', description: 'A lavish affair with premium venues and 300+ guests', match: (p: number) => p > 4000000 && p <= 10000000 },
  { label: 'Royal', range: '₹1Cr+', description: 'Palace weddings, celebrity planners, the works', match: (p: number) => p > 10000000 },
];

export const ENQUIRY_SERVICES = ['Full Planning', 'Decor & Design', 'Photography', 'Catering', 'Entertainment', 'Mehendi', 'Sangeet', 'Guest Management'];

export const formatWeddingPrice = (price?: number | null) => {
  const p = Number(price || 0);
  if (p >= 10000000) return `₹${(p / 10000000).toFixed(1)}Cr`;
  if (p >= 100000) {
    const l = p / 100000;
    return `₹${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)}L`;
  }
  return `₹${p.toLocaleString('en-IN')}`;
};

/** Platform fee as MyEnquiriesPage computes it. */
export const platformFeeFor = (settings: { platformFee: number; platformFeeType?: string } | null | undefined, bookingAmount: number, fallback = 499) => {
  if (!settings) return fallback;
  if (settings.platformFeeType === 'percentage') return Math.round((Number(bookingAmount) || 0) * (settings.platformFee / 100));
  return settings.platformFee;
};

// Saved destinations and created ticket ids live on the device, like the website's localStorage.
const FAV_KEY = 'md_wedding_favs';
const TICKETS_KEY = 'md_wedding_tickets';
export const weddingFavs = {
  get: async () => ((await storage.getJSON<string[]>(FAV_KEY)) || []).map(String),
  toggle: async (id: string) => {
    const cur = await weddingFavs.get();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur];
    await storage.setJSON(FAV_KEY, next);
    return next;
  },
};
export const weddingTickets = {
  get: async () => (await storage.getJSON<string[]>(TICKETS_KEY)) || [],
  add: async (ticketId: string) => {
    const cur = await weddingTickets.get();
    await storage.setJSON(TICKETS_KEY, [ticketId, ...cur.filter((x) => x !== ticketId)].slice(0, 20));
  },
};

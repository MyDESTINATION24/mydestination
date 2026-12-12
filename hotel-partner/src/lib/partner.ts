import { listOf, req } from './api';

/** Shared bits of the website's partner pages. */

export const formatBookingId = (b: any) => {
  const raw = String(b?.bookingId || String(b?._id || '').slice(-8)).trim().replace(/^#/, '').toUpperCase();
  if (!raw) return '';
  return `#${raw.startsWith('BP-') ? raw : `BP-${raw}`}`;
};

export const bookingStatus = (b: any): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' } => {
  const s = String(b?.bookingStatus || b?.status || 'pending').toLowerCase().trim();
  if (s === 'confirmed') return { label: 'Confirmed', tone: 'info' };
  if (s === 'checked_in') return { label: 'In-House', tone: 'success' };
  if (s === 'checked_out' || s === 'completed') return { label: 'Completed', tone: 'success' };
  if (s === 'cancelled') return { label: 'Cancelled', tone: 'danger' };
  if (s === 'no_show') return { label: 'No Show', tone: 'neutral' };
  if (s === 'pending_payment') return { label: 'Payment Pending', tone: 'warning' };
  return { label: s.replace(/_/g, ' '), tone: 'warning' };
};

export const guestName = (b: any) => b?.userId?.name || b?.guestName || 'Guest';
export const guestPhone = (b: any) => b?.userId?.phone || String(b?.guestPhone || '').slice(0, 10) || '';
export const propertyName = (b: any) => b?.propertyId?.propertyName || b?.propertyId?.name || b?.property?.name || 'Property';
export const checkIn = (b: any) => b?.checkInDate || b?.checkIn;
export const checkOut = (b: any) => b?.checkOutDate || b?.checkOut;
export const nights = (b: any) => {
  const a = new Date(checkIn(b)).getTime();
  const z = new Date(checkOut(b)).getTime();
  const n = Math.ceil((z - a) / 86400000);
  return Number.isFinite(n) && n > 0 ? n : 1;
};

/** What the partner still collects at the hotel (website booking card / detail). */
export const toCollect = (b: any) =>
  Number(b?.remainingAmount) > 0 ? Number(b.remainingAmount) : b?.paymentStatus === 'pending' ? Number(b?.totalAmount || 0) : 0;

export type PropertyType = 'hotel' | 'resort' | 'villa' | 'hostel' | 'pg' | 'homestay';

export const PROPERTY_TYPES: { key: PropertyType; label: string; description: string; badge: string }[] = [
  { key: 'hotel', label: 'Hotel', description: 'Multiple rooms, daily stays, front desk operations', badge: 'Business & Leisure' },
  { key: 'resort', label: 'Resort', description: 'Destination stays with activities and experiences', badge: 'Vacation' },
  { key: 'villa', label: 'Villa', description: 'Entire villa or premium holiday home', badge: 'Family & Groups' },
  { key: 'hostel', label: 'Hostel', description: 'Beds or dorms for backpackers and students', badge: 'Budget' },
  { key: 'pg', label: 'PG / Co-living', description: 'Long-stay beds or rooms with shared facilities', badge: 'Long Term' },
  { key: 'homestay', label: 'Homestay', description: 'Live-with-host or family-run stays', badge: 'Experience' },
];

export const fetchMyProperties = async (): Promise<any[]> => listOf(await req.get('/properties/my'), 'properties');

export const fetchPartnerBookings = async (status?: string): Promise<any[]> =>
  listOf(await req.get('/bookings/partner', { params: status ? { status } : undefined }), 'bookings');

export const fetchWallet = async () => (await req.get('/wallet', { params: { viewAs: 'partner' } }))?.wallet || null;

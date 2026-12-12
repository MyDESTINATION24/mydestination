import { listOf, req, unwrap } from './api';

export const BEFORE_HANDOVER = [
  { key: 'exteriorOk', label: 'Exterior checked' },
  { key: 'interiorOk', label: 'Interior cleaned' },
  { key: 'dashboardOk', label: 'Dashboard photos matched' },
  { key: 'tyresOk', label: 'Tyres look good' },
  { key: 'fuelOk', label: 'Fuel level confirmed' },
  { key: 'documentsOk', label: 'Documents available' },
];
export const AFTER_RETURN = [
  { key: 'exteriorChecked', label: 'Exterior rechecked' },
  { key: 'interiorChecked', label: 'Interior rechecked' },
  { key: 'dashboardChecked', label: 'Dashboard rechecked' },
  { key: 'fuelChecked', label: 'Fuel level noted' },
  { key: 'tyresChecked', label: 'Tyres rechecked' },
  { key: 'damageReviewed', label: 'Damage reviewed' },
];
export const PHOTO_SLOTS = [
  { key: 'front_left', label: 'Front Left' },
  { key: 'front_right', label: 'Front Right' },
  { key: 'rear_left', label: 'Rear Left' },
  { key: 'rear_right', label: 'Rear Right' },
  { key: 'odometer', label: 'Odometer' },
  { key: 'fuel_meter', label: 'Fuel Meter' },
  { key: 'damage_closeup', label: 'Damage Close-up' },
];
export const BOOKING_STATUSES = ['pending', 'confirmed', 'assigned', 'end_requested', 'completed'];
export const statusLabel = (s: string) => String(s || 'pending').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const slotImages = (images: any) => {
  const list = Array.isArray(images) ? images.slice(0, PHOTO_SLOTS.length).map((x) => String(x || '')) : [];
  while (list.length < PHOTO_SLOTS.length) list.push('');
  return list;
};

/** Website getCompletionRequirements: what the return inspection still needs. */
export const completionMissing = (b: any) => {
  const i = b?.rentalInspection || {};
  const missing: string[] = [];
  const meter = Number(i.returnMeterReading);
  if (i.returnMeterReading === '' || i.returnMeterReading == null || !Number.isFinite(meter) || meter < 0) missing.push('return KM reading');
  if (!String(i.returnFuelLevel || '').trim()) missing.push('return fuel level');
  if (!String(i.returnNotes || '').trim()) missing.push('return notes');
  if (!slotImages(i.afterConditionImages).some(Boolean)) missing.push('at least one return photo');
  return missing;
};
export const canRequestEnd = (b: any) => ['confirmed', 'assigned'].includes(String(b?.status || '').toLowerCase());

export type CenterData = { bookings: any[]; permissions: { canManageStaff?: boolean; canManageVehicles?: boolean; canAssignBookings?: boolean }; staffOptions: any[] };
export async function loadBookings(): Promise<CenterData> {
  const d: any = unwrap(await req.get('/drivers/service-center/bookings')) || {};
  return { bookings: d.results || [], permissions: d.permissions || {}, staffOptions: d.staff || [] };
}
export const loadVehicles = () => req.get('/drivers/service-center/vehicles').then((b) => listOf(b));
export const loadStaff = () => req.get('/drivers/service-center/staff').then((b) => listOf(b));
export const updateBooking = (id: string, payload: any) => req.patch(`/drivers/service-center/bookings/${id}`, payload).then((b) => unwrap(b));

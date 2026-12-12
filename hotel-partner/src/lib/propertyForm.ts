import { req } from './api';
import { TYPE_CONFIG, TypeConfig } from './propertyTypes';
import { PropertyType } from './partner';

/** Wizard state, the website's `propertyForm` + `roomTypes`. */
export type Address = { country: string; state: string; city: string; area: string; fullAddress: string; pincode: string };
export type Nearby = { name: string; type: string; distanceKm: string };
export type Doc = { type: string; name: string; required: boolean; fileUrl: string };

export type RoomType = {
  key: string;
  backendId?: string;
  name: string;
  inventoryType: 'room' | 'bed' | 'entire';
  roomCategory: string;
  baseAdults: string;
  baseChildren: string;
  maxAdults: string;
  maxChildren: string;
  bedsPerRoom: string;
  totalInventory: string;
  pricePerNight: string;
  originalPrice: string;
  extraAdultPrice: string;
  extraChildPrice: string;
  images: string[];
  amenities: string[];
};

export type PropertyForm = {
  propertyName: string;
  description: string;
  shortDescription: string;
  contactNumber: string;
  suitability: string;
  resortType: string;
  hostelType: string;
  pgType: string;
  activities: string[];
  hostLivesOnProperty: boolean;
  coverImage: string;
  propertyImages: string[];
  address: Address;
  /** [lng, lat] as strings, like the website. */
  coordinates: [string, string];
  nearbyPlaces: Nearby[];
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  cancellationPolicy: string;
  houseRules: string[];
  documents: Doc[];
};

const str = (v: any) => (v === null || v === undefined ? '' : String(v));
export const newKey = () => `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const emptyAddress = (): Address => ({ country: '', state: '', city: '', area: '', fullAddress: '', pincode: '' });

export const blankForm = (cfg: TypeConfig): PropertyForm => ({
  propertyName: '',
  description: '',
  shortDescription: '',
  contactNumber: '',
  suitability: 'none',
  resortType: cfg.typeField?.key === 'resortType' ? cfg.typeField.initial : '',
  hostelType: cfg.typeField?.key === 'hostelType' ? cfg.typeField.initial : '',
  pgType: cfg.typeField?.key === 'pgType' ? cfg.typeField.initial : '',
  activities: [],
  hostLivesOnProperty: true,
  coverImage: '',
  propertyImages: [],
  address: emptyAddress(),
  coordinates: ['', ''],
  nearbyPlaces: [],
  amenities: [],
  checkInTime: '12:00 PM',
  checkOutTime: '11:00 AM',
  cancellationPolicy: '',
  houseRules: [],
  documents: cfg.docs.map((d) => ({ ...d, fileUrl: '' })),
});

export const blankRoom = (cfg: TypeConfig, inventoryType?: 'room' | 'entire'): RoomType => {
  const inv = cfg.inventory === 'choice' ? inventoryType || 'room' : cfg.inventory;
  const entire = inv === 'entire';
  const bed = inv === 'bed';
  return {
    key: newKey(),
    name: entire ? (cfg.type === 'homestay' ? 'Entire Homestay' : 'Entire Villa') : '',
    inventoryType: inv,
    roomCategory: entire ? 'entire' : bed ? 'shared' : 'private',
    baseAdults: bed ? '1' : '2',
    baseChildren: '0',
    maxAdults: entire ? '6' : bed ? '1' : '2',
    maxChildren: entire ? '3' : '0',
    bedsPerRoom: bed ? '4' : '',
    totalInventory: entire ? '1' : '',
    pricePerNight: '',
    originalPrice: '',
    extraAdultPrice: '',
    extraChildPrice: '',
    images: [],
    amenities: [],
  };
};

/** GET /properties/:id → wizard state (website loadForEdit). */
export const formFromProperty = (cfg: TypeConfig, res: any): { form: PropertyForm; rooms: RoomType[] } => {
  const p = res?.property || {};
  const docs: any[] = res?.documents?.documents || p.documents || [];
  const base = blankForm(cfg);
  const form: PropertyForm = {
    ...base,
    propertyName: str(p.propertyName),
    description: str(p.description),
    shortDescription: str(p.shortDescription),
    contactNumber: str(p.contactNumber),
    suitability: p.suitability || 'none',
    resortType: str(p.resortType) || base.resortType,
    hostelType: str(p.hostelType) || base.hostelType,
    pgType: str(p.pgType) || base.pgType,
    activities: Array.isArray(p.activities) ? p.activities : [],
    hostLivesOnProperty: typeof p.hostLivesOnProperty === 'boolean' ? p.hostLivesOnProperty : true,
    coverImage: str(p.coverImage),
    propertyImages: (p.propertyImages || []).filter(Boolean),
    address: { ...emptyAddress(), ...Object.fromEntries(Object.entries(p.address || {}).map(([k, v]) => [k, str(v)])) } as Address,
    coordinates: [
      typeof p.location?.coordinates?.[0] === 'number' ? String(p.location.coordinates[0]) : '',
      typeof p.location?.coordinates?.[1] === 'number' ? String(p.location.coordinates[1]) : '',
    ],
    nearbyPlaces: (p.nearbyPlaces || []).map((n: any) => ({ name: str(n.name), type: n.type || 'tourist', distanceKm: typeof n.distanceKm === 'number' ? String(n.distanceKm) : '' })),
    amenities: (p.amenities || []).map((a: any) => (typeof a === 'string' ? a : a?.name)).filter(Boolean),
    checkInTime: str(p.checkInTime),
    checkOutTime: str(p.checkOutTime),
    cancellationPolicy: str(p.cancellationPolicy),
    houseRules: p.houseRules || [],
    documents: docs.length
      ? docs.map((d) => ({
          type: d.type || d.name,
          name: d.name || d.type,
          fileUrl: d.fileUrl || '',
          required: !!cfg.docs.find((x) => x.type === (d.type || d.name))?.required,
        }))
      : base.documents,
  };
  // Keep any required document the saved list is missing.
  for (const d of cfg.docs) if (!form.documents.some((x) => x.type === d.type)) form.documents.push({ ...d, fileUrl: '' });
  const rooms: RoomType[] = (res?.roomTypes || []).map((rt: any) => ({
    key: rt._id,
    backendId: rt._id,
    name: str(rt.name),
    inventoryType: rt.inventoryType || (cfg.inventory === 'choice' ? 'room' : cfg.inventory),
    roomCategory: rt.roomCategory || 'private',
    baseAdults: str(rt.baseAdults ?? 2),
    baseChildren: str(rt.baseChildren ?? 0),
    maxAdults: str(rt.maxAdults),
    maxChildren: str(rt.maxChildren),
    bedsPerRoom: str(rt.bedsPerRoom),
    totalInventory: str(rt.totalInventory),
    pricePerNight: str(rt.pricePerNight),
    originalPrice: str(rt.originalPrice),
    extraAdultPrice: str(rt.extraAdultPrice),
    extraChildPrice: str(rt.extraChildPrice),
    images: (rt.images || []).filter(Boolean),
    amenities: rt.amenities || [],
  }));
  return { form, rooms };
};

const num = (v: string, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== '' ? n : fallback;
};

/** Website room-type payload, per type. */
export const roomPayload = (cfg: TypeConfig, rt: RoomType) => {
  const inv = cfg.inventory === 'choice' ? rt.inventoryType : cfg.inventory;
  const price = num(rt.pricePerNight);
  const out: any = {
    name: rt.name.trim(),
    inventoryType: inv,
    roomCategory: inv === 'entire' ? 'entire' : rt.roomCategory,
    maxAdults: num(rt.maxAdults),
    maxChildren: num(rt.maxChildren),
    totalInventory: num(rt.totalInventory, inv === 'entire' ? 1 : 0),
    pricePerNight: price,
    originalPrice: rt.originalPrice && num(rt.originalPrice) > price ? num(rt.originalPrice) : null,
    extraAdultPrice: num(rt.extraAdultPrice),
    extraChildPrice: num(rt.extraChildPrice),
    images: rt.images.filter(Boolean),
    amenities: rt.amenities,
  };
  if (cfg.sendsBase) {
    out.baseAdults = num(rt.baseAdults, inv === 'bed' ? 1 : 2);
    out.baseChildren = num(rt.baseChildren);
  }
  if (inv === 'bed') out.bedsPerRoom = num(rt.bedsPerRoom);
  return out;
};

export const propertyPayload = (cfg: TypeConfig, f: PropertyForm) => {
  const out: any = {
    propertyType: cfg.type,
    propertyName: f.propertyName.trim(),
    contactNumber: f.contactNumber,
    description: f.description,
    shortDescription: f.shortDescription,
    coverImage: f.coverImage,
    propertyImages: f.propertyImages.filter(Boolean),
    address: f.address,
    location: { type: 'Point', coordinates: [Number(f.coordinates[0]), Number(f.coordinates[1])] },
    nearbyPlaces: f.nearbyPlaces.map((p) => ({ name: p.name, type: p.type, distanceKm: Number(p.distanceKm || 0) })),
    amenities: f.amenities,
    checkInTime: f.checkInTime,
    checkOutTime: f.checkOutTime,
    cancellationPolicy: f.cancellationPolicy,
    suitability: f.suitability,
    houseRules: f.houseRules,
    documents: f.documents,
  };
  if (cfg.typeField) out[cfg.typeField.key] = f[cfg.typeField.key];
  if (cfg.activities) out.activities = f.activities;
  if (cfg.hostToggle) out.hostLivesOnProperty = f.hostLivesOnProperty;
  return out;
};

/** Website submitAll: atomic create, or update + room-type sync in edit mode. */
export async function submitProperty(
  type: PropertyType,
  form: PropertyForm,
  rooms: RoomType[],
  existing?: { id: string; originalRoomIds: string[] },
): Promise<string | undefined> {
  const cfg = TYPE_CONFIG[type];
  const payload = propertyPayload(cfg, form);
  if (!existing) {
    payload.roomTypes = rooms.map((r) => roomPayload(cfg, r));
    const res = await req.post('/properties', payload);
    return res?.property?._id;
  }
  const id = existing.id;
  await req.put(`/properties/${id}`, payload);
  const kept: string[] = [];
  for (const r of rooms) {
    const body = roomPayload(cfg, r);
    if (r.backendId) {
      await req.put(`/properties/${id}/room-types/${r.backendId}`, body);
      kept.push(r.backendId);
    } else {
      const created = await req.post(`/properties/${id}/room-types`, body);
      if (created?.roomType?._id) kept.push(created.roomType._id);
    }
  }
  for (const old of existing.originalRoomIds) {
    if (!kept.includes(old)) await req.delete(`/properties/${id}/room-types/${old}`);
  }
  return id;
}

/** Per-step checks (website nextFrom* functions). Returns an error message or ''. */
export const validateStep = (step: string, cfg: TypeConfig, f: PropertyForm, rooms: RoomType[]): string => {
  switch (step) {
    case 'basic':
      if (!f.propertyName.trim()) return 'Property name required';
      if (!f.shortDescription.trim()) return 'Short description required';
      if (f.contactNumber && !/^\d{10}$/.test(f.contactNumber)) return 'Contact number must be 10 digits';
      if (cfg.typeField && !f[cfg.typeField.key]) return `Please select ${cfg.typeField.label.toLowerCase()}`;
      return '';
    case 'location':
      if (!f.address.fullAddress.trim() || !f.address.city.trim()) return 'Full address and city are required';
      if (!f.coordinates[0] || !f.coordinates[1]) return 'Set the map location: use current location or search for the property';
      return '';
    case 'nearby':
      return f.nearbyPlaces.length < 1 ? 'Please add at least 1 nearby place' : '';
    case 'images':
      if (!f.coverImage) return 'Cover image is required';
      if (f.propertyImages.filter(Boolean).length < 4) return 'Please upload at least 4 property images';
      return '';
    case 'rooms':
      if (!rooms.length) return `Add at least one ${cfg.inventory === 'bed' ? 'bed type' : 'room type'}`;
      for (const r of rooms) {
        if (!r.name.trim() || !r.pricePerNight) return 'Room type name and price required';
        if (r.images.filter(Boolean).length < 3) return `"${r.name || 'Room type'}" needs at least 3 images`;
      }
      return '';
    case 'rules':
      if (!f.checkInTime.trim() || !f.checkOutTime.trim()) return 'Check-in and Check-out times are required';
      if (!f.cancellationPolicy.trim()) return 'Cancellation policy is required';
      return '';
    case 'documents': {
      const missing = f.documents.filter((d) => d.required && !d.fileUrl);
      return missing.length ? `Please upload required documents: ${missing.map((d) => d.name).join(', ')}` : '';
    }
    default:
      return '';
  }
};

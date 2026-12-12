import { PropertyType } from './partner';

/**
 * Per-type settings of the website's six add-property wizards
 * (frontend/src/app/partner/pages/Add{Hotel,Resort,Hostel,Villa,PG,Homestay}Wizard.jsx).
 * They share one 9-step flow; only these lists and a few fields differ.
 */
export type DocSpec = { type: string; name: string; required: boolean };

export type TypeConfig = {
  type: PropertyType;
  label: string;
  /** Step titles that differ from the defaults. */
  titles?: Partial<Record<StepKey, string>>;
  docs: DocSpec[];
  amenities: string[];
  roomAmenities: string[];
  /** 'room' | 'bed' | 'entire' — what one unit of inventory is. 'choice' = homestay toggle. */
  inventory: 'room' | 'bed' | 'entire' | 'choice';
  /** Unit name in the room-type editor. */
  unitLabel: string;
  /** Extra basic-info selector. */
  typeField?: { key: 'resortType' | 'hostelType' | 'pgType'; label: string; options: { value: string; label: string }[]; initial: string };
  activities?: string[];
  hostToggle?: boolean;
  /** Website sends baseAdults/baseChildren for these. */
  sendsBase?: boolean;
};

export type StepKey = 'basic' | 'location' | 'amenities' | 'nearby' | 'images' | 'rooms' | 'rules' | 'documents' | 'review';
export const STEPS: StepKey[] = ['basic', 'location', 'amenities', 'nearby', 'images', 'rooms', 'rules', 'documents', 'review'];
export const DEFAULT_TITLES: Record<StepKey, string> = {
  basic: 'Basic Info',
  location: 'Location',
  amenities: 'Amenities',
  nearby: 'Nearby Places',
  images: 'Property Images',
  rooms: 'Room Types',
  rules: 'Property Rules',
  documents: 'Documents',
  review: 'Review & Submit',
};

export const HOUSE_RULES_OPTIONS = ['No smoking', 'No pets', 'No loud music', 'ID required at check-in', 'Visitors not allowed'];
export const CANCELLATION_SUGGESTIONS = ['Free cancellation up to 24hrs', 'Free cancellation up to 48 hours before check-in', 'No refund after check-in'];
export const SUITABILITY = [
  { value: 'none', label: 'None' },
  { value: 'Couple Friendly', label: 'Couple Friendly' },
  { value: 'Family Friendly', label: 'Family Friendly' },
  { value: 'Both', label: 'Both' },
];
export const NEARBY_TYPES = [
  { value: 'tourist', label: 'Tourist Attraction' },
  { value: 'airport', label: 'Airport' },
  { value: 'market', label: 'Market' },
  { value: 'railway', label: 'Railway Station' },
  { value: 'bus_stop', label: 'Bus Stop' },
  { value: 'hospital', label: 'Hospital' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'other', label: 'Other' },
];

const HOSTEL_ROOM = ['Bunk Bed', 'Personal Locker', 'Fan', 'Common Washroom'];
const SHARED_AMENITIES = ['WiFi', 'Laundry', 'Housekeeping', 'CCTV', 'Security'];

export const TYPE_CONFIG: Record<PropertyType, TypeConfig> = {
  hotel: {
    type: 'hotel',
    label: 'Hotel',
    docs: [{ type: 'trade_license', name: 'Trade License', required: true }],
    amenities: ['Wi-Fi', 'AC', 'TV', 'Parking', 'Swimming Pool', 'Gym', 'Spa', 'Restaurant', 'Room Service', 'Lift', 'Bar', 'Geyser', 'Power Backup', 'Kitchen', 'Laundry'],
    roomAmenities: ['AC', 'WiFi', 'TV', 'Geyser', 'Balcony', 'Tea/Coffee'],
    inventory: 'room',
    unitLabel: 'Rooms',
    sendsBase: true,
  },
  resort: {
    type: 'resort',
    label: 'Resort',
    titles: { images: 'Resort Images', rooms: 'Cottages & Rooms', rules: 'Resort Rules' },
    docs: [
      { type: 'trade_license', name: 'Trade License', required: true },
      { type: 'electricity_bill', name: 'Electricity Bill', required: false },
    ],
    amenities: ['Swimming Pool', 'Restaurant', 'Bar', 'Parking'],
    activities: ['Water Sports', 'Spa', 'Bonfire', 'Indoor Games'],
    roomAmenities: ['Sea View', 'AC', 'Mini Bar', 'WiFi', 'TV', 'Geyser'],
    inventory: 'room',
    unitLabel: 'Rooms',
    typeField: {
      key: 'resortType',
      label: 'Resort type',
      initial: '',
      options: [
        { value: 'beach', label: 'Beach Resort' },
        { value: 'hill', label: 'Hill Resort' },
        { value: 'jungle', label: 'Jungle Resort' },
        { value: 'desert', label: 'Desert Resort' },
      ],
    },
  },
  hostel: {
    type: 'hostel',
    label: 'Hostel',
    titles: { images: 'Images', rooms: 'Bed Inventory', rules: 'House Rules' },
    docs: [
      { type: 'trade_license', name: 'Trade License', required: true },
      { type: 'rent_agreement', name: 'Rent Agreement', required: true },
    ],
    amenities: SHARED_AMENITIES,
    roomAmenities: HOSTEL_ROOM,
    inventory: 'bed',
    unitLabel: 'Beds',
    sendsBase: true,
    typeField: {
      key: 'hostelType',
      label: 'Hostel for',
      initial: 'boys',
      options: [
        { value: 'boys', label: 'Boys' },
        { value: 'girls', label: 'Girls' },
        { value: 'mixed', label: 'Mixed' },
      ],
    },
  },
  villa: {
    type: 'villa',
    label: 'Villa',
    titles: { rooms: 'Villa Units' },
    docs: [
      { type: 'trade_license', name: 'Trade License', required: true },
      { type: 'electricity_bill', name: 'Electricity Bill', required: false },
    ],
    amenities: ['Private Pool', 'Garden', 'Parking', 'Kitchen', 'WiFi'],
    roomAmenities: ['Private Pool', 'WiFi', 'Kitchen', 'Geyser', 'Balcony'],
    inventory: 'entire',
    unitLabel: 'Units',
  },
  pg: {
    type: 'pg',
    label: 'PG / Co-living',
    titles: { images: 'Images', rooms: 'Bed Inventory', rules: 'House Rules' },
    docs: [
      { type: 'trade_license', name: 'Trade License', required: true },
      { type: 'rent_agreement', name: 'Rent Agreement', required: true },
    ],
    amenities: SHARED_AMENITIES,
    roomAmenities: HOSTEL_ROOM,
    inventory: 'bed',
    unitLabel: 'Beds',
    sendsBase: true,
    typeField: {
      key: 'pgType',
      label: 'PG for',
      initial: 'boys',
      options: [
        { value: 'boys', label: 'Boys' },
        { value: 'girls', label: 'Girls' },
        { value: 'unisex', label: 'Unisex' },
      ],
    },
  },
  homestay: {
    type: 'homestay',
    label: 'Homestay',
    titles: { amenities: 'Homestay Amenities', rooms: 'Inventory Setup', rules: 'House Rules' },
    docs: [{ type: 'electricity_bill', name: 'Electricity Bill', required: true }],
    amenities: ['WiFi', 'Breakfast', 'Local Assistance', 'Parking', 'Kitchen', 'Garden', 'Pet Friendly', 'Power Backup'],
    roomAmenities: ['AC', 'WiFi', 'TV', 'Geyser', 'Balcony', 'Tea/Coffee', 'Attached Washroom'],
    inventory: 'choice',
    unitLabel: 'Rooms',
    hostToggle: true,
  },
};

export const isPropertyType = (v: any): v is PropertyType => typeof v === 'string' && v in TYPE_CONFIG;

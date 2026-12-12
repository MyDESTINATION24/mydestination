/** Shared by registration (StepVehicle) and the vehicle-fleet screens. */
export const VEHICLE_NUMBER_REGEX = /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$/;
export const normalizeVehicleNumber = (v = '') => String(v).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11);
export const currentYear = () => new Date().getFullYear();

export type FieldConfig = {
  field_key: string;
  name: string;
  account_type?: string;
  is_required?: boolean;
  active?: boolean;
  sort_order?: number;
  placeholder?: string;
  help_text?: string;
  field_type?: string;
  options?: string[];
};

export const DEFAULT_FIELDS: FieldConfig[] = [
  { field_key: 'locationId', name: 'Operating City', account_type: 'both', is_required: true, active: true, sort_order: 10 },
  { field_key: 'serviceCategories', name: 'Service Category', account_type: 'individual', is_required: true, active: false, sort_order: 20 },
  { field_key: 'vehicleTypeId', name: 'Vehicle Type', account_type: 'individual', is_required: true, active: true, sort_order: 30, help_text: 'Select the type of vehicle you drive.' },
  { field_key: 'make', name: 'Brand / Make', account_type: 'individual', is_required: true, active: true, sort_order: 40, placeholder: 'e.g. Maruti Suzuki' },
  { field_key: 'model', name: 'Model', account_type: 'individual', is_required: true, active: true, sort_order: 50, placeholder: 'Swift, Bolt' },
  { field_key: 'year', name: 'Year', account_type: 'individual', is_required: true, active: true, sort_order: 60, placeholder: String(currentYear()) },
  { field_key: 'number', name: 'Plate Number', account_type: 'individual', is_required: true, active: true, sort_order: 70, placeholder: 'DL1RT1234' },
  { field_key: 'color', name: 'Exterior Color', account_type: 'individual', is_required: true, active: true, sort_order: 80, placeholder: 'e.g. White, Black' },
  { field_key: 'companyName', name: 'Company Name', account_type: 'fleet_drivers', is_required: true, active: true, sort_order: 30, placeholder: 'Legal Company Name' },
  { field_key: 'companyAddress', name: 'Company Address', account_type: 'fleet_drivers', is_required: true, active: true, sort_order: 40, placeholder: 'Business Address' },
  { field_key: 'city', name: 'City', account_type: 'fleet_drivers', is_required: true, active: true, sort_order: 50, placeholder: 'City' },
  { field_key: 'postalCode', name: 'Postal Code', account_type: 'fleet_drivers', is_required: true, active: true, sort_order: 60, placeholder: 'Pincode' },
  { field_key: 'taxNumber', name: 'Tax Number (GST/VAT)', account_type: 'fleet_drivers', is_required: true, active: true, sort_order: 70, placeholder: 'Tax Identification' },
];

export const BUILT_IN_KEYS = new Set(DEFAULT_FIELDS.map((f) => f.field_key));

export const matchesAccountType = (accountType: string | undefined, isOwner: boolean) => {
  const t = String(accountType || 'individual').trim().toLowerCase();
  if (t === 'both') return true;
  if (isOwner) return t === 'fleet_drivers' || t === 'fleet drivers';
  return t === 'individual';
};

// Seat blueprints for pooling cars and buses (website StepVehicle).
export const POOLING_TYPES = [
  { id: 'bike', label: 'Bike', grid: [1, 1] },
  { id: 'hatchback', label: 'Hatchback', grid: [3, 2] },
  { id: 'sedan', label: 'Sedan', grid: [3, 2] },
  { id: 'suv', label: 'SUV', grid: [4, 2] },
  { id: 'van', label: 'Van', grid: [5, 3] },
  { id: 'luxury', label: 'Luxury', grid: [3, 2] },
];
export const BUS_TYPES = [
  { id: 'minibus', label: 'Mini Bus', grid: [5, 3] },
  { id: 'standard_bus', label: 'Standard Bus', grid: [8, 4] },
  { id: 'sleeper_bus', label: 'Sleeper Bus', grid: [7, 3] },
];

export type Seat = { r: number; c: number; type: 'seat' | 'empty' | 'driver' };
export type Blueprint = { rows: number; cols: number; layout: Seat[] };

export const defaultBlueprint = (type: string, registerFor: string): Blueprint => {
  const types = registerFor === 'bus' ? BUS_TYPES : POOLING_TYPES;
  const config = types.find((t) => t.id === type) || types[0];
  const [rows, cols] = config.grid;
  const layout: Seat[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let t: Seat['type'] = 'seat';
      if (r === 0 && c === 0) t = 'driver';
      if (r === 0 && c === 1 && type !== 'van' && registerFor !== 'bus') t = 'empty';
      layout.push({ r, c, type: t });
    }
  }
  return { rows, cols, layout };
};

export const seatCount = (b: Blueprint) => b.layout.filter((s) => s.type === 'seat').length;

/** Driver snapshot in one shape, whatever the API/socket sends (website's normalizeDriver). */
export type Driver = {
  name: string;
  rating: string | number;
  vehicle: string;
  plate: string;
  phone: string;
  profileImage: string;
  vehicleImage: string;
  vehicleColor: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleIconUrl: string;
  eta: number;
};

export const normalizeDriver = (d: any = {}): Driver => ({
  name: d?.name || 'Captain',
  rating: d?.rating || '4.9',
  vehicle: d?.vehicle?.name || (typeof d?.vehicle === 'string' ? d.vehicle : '') || d?.vehicleType || d?.vehicle_type || 'Taxi',
  plate: d?.plate || d?.vehicleNumber || d?.vehicle_number || 'Assigned',
  phone: d?.phone || d?.mobile || d?.phoneNumber || '',
  profileImage: d?.profileImage || d?.profile_image || d?.image || d?.avatar || d?.selfie || '',
  vehicleImage: d?.vehicleImage || d?.vehicle_image || d?.vehiclePhoto || d?.vehicle_photo || d?.vehicle?.image || '',
  vehicleColor: d?.vehicleColor || d?.vehicle_color || d?.vehicle?.vehicleColor || d?.vehicle?.vehicle_color || '',
  vehicleMake: d?.vehicleMake || d?.vehicle_make || d?.vehicle?.vehicleMake || d?.vehicle?.vehicle_make || '',
  vehicleModel: d?.vehicleModel || d?.vehicle_model || d?.vehicle?.vehicleModel || d?.vehicle?.vehicle_model || '',
  vehicleIconUrl: d?.vehicleIconUrl || d?.map_icon || d?.icon || '',
  eta: Number(d?.eta || 2),
});

export const mergeDriver = (prev: any, next: any) => normalizeDriver({ ...(prev || {}), ...Object.fromEntries(Object.entries(next || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')) });

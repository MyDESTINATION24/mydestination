import { useEffect, useState } from 'react';
import { listOf, req } from './api';

/** Admin transport-ride setting the website reads for the owner Bus tab. */
let busEnabledCache: boolean | null = null;
export function useBusEnabled() {
  const [on, setOn] = useState<boolean>(busEnabledCache ?? false);
  useEffect(() => {
    if (busEnabledCache !== null) return;
    req
      .get('/admin/general-settings/transport-ride')
      .then((b: any) => {
        const s = b?.data?.settings || b?.settings || {};
        busEnabledCache = String(s.enable_bus_service ?? '0') === '1';
        setOn(busEnabledCache);
      })
      .catch(() => {});
  }, []);
  return on;
}

export const fleetDrivers = () => req.get('/drivers/fleet/drivers').then((b) => listOf(b));
export const fleetVehicles = () => req.get('/drivers/fleet/vehicles').then((b) => listOf(b));
export const busServices = () =>
  req.get('/drivers/fleet/bus-services').then((b: any) => {
    const d = b?.data ?? b;
    return Array.isArray(d) ? d : listOf(b);
  });

export const isDriverActive = (d: any) => d?.approve === true || d?.approve === 1 || String(d?.status || '').toLowerCase() === 'approved';

/** Fleet vehicle (snake_case from the API) → the shape the screens use. */
export const toVehicle = (v: any) => ({
  id: String(v?._id || v?.id || ''),
  vehicleTypeId: String(v?.vehicle_type_id?._id || v?.vehicle_type_id || v?.vehicleTypeId || ''),
  make: v?.car_brand || v?.make || '',
  model: v?.car_model || v?.model || '',
  number: v?.license_plate_number || v?.number || '',
  color: v?.car_color || v?.color || '',
  status: String(v?.status || 'pending').toLowerCase(),
  reason: String(v?.reason || v?.rejection_reason || v?.rejectionReason || v?.admin_comment || v?.remarks || ''),
  rc: v?.rc_document || v?.documents?.rc?.secureUrl || v?.documents?.rc || '',
  raw: v,
});
export type FleetVehicle = ReturnType<typeof toVehicle>;

export async function vehicleTypes() {
  try {
    return listOf(await req.get('/admin/types/vehicle-types'));
  } catch {
    return listOf(await req.get('/users/vehicle-types'));
  }
}


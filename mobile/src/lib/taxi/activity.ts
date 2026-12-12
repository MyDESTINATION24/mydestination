/** Trip history items for every taxi service (website's activityHelpers.js). */

export type ActivityItem = {
  id: string;
  type: 'ride' | 'parcel' | 'bus' | 'pooling' | 'rental' | 'airways' | 'tours';
  title: string;
  address: string;
  when: string;
  status: string;
  price: number;
  subtitle: string;
  image?: string;
  scheduled?: boolean;
  outstation?: boolean;
  sort: number;
  raw: any;
};

export const TABS = ['All', 'Rides', 'Parcels', 'Rental', 'Bus', 'Pooling', 'Airways', 'Tours', 'Outstation', 'Scheduled'] as const;
export type Tab = (typeof TABS)[number];

const first = (...v: any[]) => v.map((x) => (typeof x === 'string' ? x.trim() : '')).find(Boolean) || '';
const ts = (v: any) => {
  const t = new Date(v || 0).getTime();
  return Number.isFinite(t) ? t : 0;
};
const when = (v: any) => {
  const d = new Date(v || 0);
  if (!v || isNaN(+d)) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
export const formatStatus = (s: any) => {
  const v = String(s || '').toLowerCase().replace(/_/g, ' ');
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : 'Pending';
};

export const fromRide = (r: any): ActivityItem => {
  const driver = first(r?.driver?.name, r?.driverName, 'Driver assigned');
  const serviceType = String(r?.serviceType || r?.type || 'ride').toLowerCase();
  const type = serviceType === 'parcel' || serviceType === 'delivery' ? 'parcel' : 'ride';
  const status = formatStatus(r?.status || r?.liveStatus);
  const scheduled = Boolean(r?.scheduledAt);
  const outstation = serviceType === 'intercity' || Boolean(r?.parcel?.isOutstation) || String(r?.parcel?.deliveryScope || '').toLowerCase() === 'outstation';
  const time = r?.scheduledAt || r?.completedAt || r?.createdAt;
  return {
    id: String(r?.rideId || r?._id || r?.id || ''),
    type,
    title:
      type === 'parcel'
        ? scheduled
          ? 'Scheduled parcel'
          : outstation
            ? 'Outstation parcel'
            : 'Parcel delivery'
        : scheduled
          ? `Scheduled ride${r?.driver ? ` with ${driver}` : ''}`
          : outstation
            ? `Outstation trip with ${driver}`
            : status === 'Searching'
              ? 'Ride request'
              : `Ride with ${driver}`,
    address: `${r?.pickupAddress || 'Pickup'} → ${r?.dropAddress || 'Drop'}`,
    when: when(time),
    status,
    price: Number(r?.fare || 0),
    subtitle: type === 'parcel' ? 'Parcel' : first(r?.driver?.vehicleType, r?.vehicleIconType, 'Ride'),
    image: r?.driver?.profileImage,
    scheduled,
    outstation,
    sort: ts(time),
    raw: r,
  };
};

export const fromBus = (b: any): ActivityItem => ({
  id: String(b?.id || b?._id || ''),
  type: 'bus',
  title: `${first(b?.bus?.fromCity, 'From')} → ${first(b?.bus?.toCity, 'To')}`,
  address: `${first(b?.bus?.pickupLocation, b?.bus?.fromCity)} → ${first(b?.bus?.dropLocation, b?.bus?.toCity)}`,
  when: [b?.travelDate ? new Date(b.travelDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '', b?.bus?.departure].filter(Boolean).join(' · '),
  status: formatStatus(b?.status || 'confirmed'),
  price: Number(b?.amount || 0),
  subtitle: first(b?.bus?.operator, b?.bus?.busName, 'Bus service'),
  sort: ts(b?.createdAt || b?.travelDate),
  raw: b,
});

export const fromPooling = (b: any): ActivityItem => ({
  id: String(b?._id || b?.bookingId || ''),
  type: 'pooling',
  title: first(b?.route?.routeName, b?.route?.originLabel && b?.route?.destinationLabel ? `${b.route.originLabel} → ${b.route.destinationLabel}` : '', 'Cab share'),
  address: `${first(b?.pickupLabel, b?.route?.originLabel, 'Pickup')} → ${first(b?.dropLabel, b?.route?.destinationLabel, 'Drop')}`,
  when: when(b?.travelDate),
  status: formatStatus(b?.bookingStatus || 'confirmed'),
  price: Number(b?.fare || 0),
  subtitle: first(b?.vehicle?.vehicleNumber, b?.vehicle?.name, 'Shared cab'),
  sort: ts(b?.createdAt || b?.travelDate),
  raw: b,
});

export const fromRental = (b: any): ActivityItem => ({
  id: String(b?.id || b?._id || ''),
  type: 'rental',
  title: first(b?.vehicleName, b?.selectedPackage?.label ? `Rental · ${b.selectedPackage.label}` : '', 'Rental booking'),
  address: first(b?.serviceLocation?.name, b?.serviceLocation?.address, b?.serviceLocation?.city, 'Rental hub'),
  when: when(b?.pickupDateTime || b?.createdAt),
  status: formatStatus(b?.status || 'pending'),
  price: Number(b?.totalCost || 0),
  subtitle: first(b?.bookingReference, b?.selectedPackage?.label, 'Rental'),
  image: first(b?.assignedVehicle?.image, b?.vehicleImage),
  sort: ts(b?.updatedAt || b?.pickupDateTime || b?.createdAt),
  raw: b,
});

export const fromAirway = (b: any): ActivityItem => ({
  id: String(b?.id || b?._id || ''),
  type: 'airways',
  title: first(b?.routeName, b?.flightNumber ? `Flight ${b.flightNumber}` : '', 'Helicopter booking'),
  address: first(b?.airwayName, 'Helicopter service') + (Number(b?.seatCount) ? ` · ${b.seatCount} passenger${Number(b.seatCount) === 1 ? '' : 's'}` : ''),
  when: when(b?.travelDate),
  status: formatStatus(b?.bookingStatus || b?.paymentStatus || 'confirmed'),
  price: Number(b?.totalFare || 0),
  subtitle: 'Helicopter',
  sort: ts(b?.updatedAt || b?.createdAt || b?.travelDate),
  raw: b,
});

export const fromTour = (b: any): ActivityItem => ({
  id: String(b?.id || b?._id || ''),
  type: 'tours',
  title: first(b?.tourName, b?.tourId?.name, 'Tour booking'),
  address: b?.bookingCode ? `#${b.bookingCode}` : `${Number(b?.numberOfPassengers || 0) || ''} traveller(s)`,
  when: when(b?.travelDate),
  status: formatStatus(b?.bookingStatus || b?.paymentStatus || 'confirmed'),
  price: Number(b?.totalFare || 0),
  subtitle: String(b?.paymentStatus || '').toLowerCase() === 'paid' ? 'Paid' : 'Payment pending',
  sort: ts(b?.updatedAt || b?.createdAt || b?.travelDate),
  raw: b,
});

export const detailRoute = (a: ActivityItem): string => {
  switch (a.type) {
    case 'ride':
    case 'parcel':
      return `/taxi/ride/detail/${a.id}`;
    case 'bus':
      return `/taxi/bus/bookings/${a.id}`;
    case 'airways':
      return `/taxi/airways/confirmation/${a.id}`;
    case 'tours':
      return `/taxi/tours/confirmation/${a.id}`;
    case 'rental':
      return `/taxi/rental/confirmed?id=${a.id}`;
    case 'pooling':
      return `/taxi/pooling/booking/${a.id}`;
  }
};

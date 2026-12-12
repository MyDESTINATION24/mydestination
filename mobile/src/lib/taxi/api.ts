import { taxiApi } from '../api';
import { unwrap } from './pricing';

/** Taxi customer endpoints (/api/taxi/...), mirrored from the website's services. */
const get = (url: string, params?: any) => taxiApi.get(url, params ? { params } : undefined).then(unwrap);
const post = (url: string, body?: any) => taxiApi.post(url, body ?? {}).then(unwrap);
const patch = (url: string, body?: any) => taxiApi.patch(url, body ?? {}).then(unwrap);
const del = (url: string, data?: any) => taxiApi.delete(url, data ? { data } : undefined).then(unwrap);

export const taxi = {
  // profile & app
  me: () => get('/users/me'),
  updateMe: (data: any) => patch('/users/me', data),
  appModules: () => get('/users/app-modules'),
  banners: () => get('/users/banners'),
  serviceLocations: () => get('/users/service-locations'),
  serviceStores: () => get('/users/service-stores'),
  settings: (key: string) => get(`/admin/general-settings/${key}`),
  paymentGateway: () => get('/common/payment-gateway'),
  rideModules: () => get('/common/ride_modules'),
  tipSettings: () => get('/rides/app-settings/tip'),
  uploadImage: (dataUrl: string) => post('/common/upload/image', { dataUrl, image: dataUrl }),

  // rides
  vehicleTypes: () => taxiApi.get('/users/vehicle-types').then((r) => r.data),
  setPrices: () => taxiApi.get('/common/set-prices').then((r) => r.data),
  availableDrivers: (params: any) => get('/rides/available-drivers', params),
  createRide: (body: any) => taxiApi.post('/rides', body).then((r) => r.data),
  activeRide: () => get('/rides/active/me'),
  ride: (id: string) => get(`/rides/${id}`),
  rides: (params?: any) => get('/rides', params),
  cancelRide: (id: string, reason?: string) => patch(`/rides/${id}/cancel`, reason ? { reason } : {}),
  rideBids: (id: string) => get(`/rides/${id}/bids`),
  acceptBid: (id: string, bidId: string) => post(`/rides/${id}/bids/${bidId}/accept`),
  raiseBidCeiling: (id: string, incrementSteps = 1) => patch(`/rides/${id}/bids/ceiling`, { incrementSteps }),
  feedback: (id: string, body: any) => patch(`/rides/${id}/feedback`, body),
  completePaymentOrder: (id: string, body?: any) => post(`/rides/${id}/complete-payment/razorpay/order`, body),
  completePaymentVerify: (id: string, body: any) => post(`/rides/${id}/complete-payment/razorpay/verify`, body),
  completePaymentWallet: (id: string, body?: any) => post(`/rides/${id}/complete-payment/wallet`, body),
  rideAction: (id: string, action: string, body?: any) => patch(`/rides/${id}/${action}`, body),

  // promos
  availablePromos: (params: any) => get('/promos/available', params),
  validatePromo: (body: any) => post('/promos/validate', body),

  // deliveries (parcel)
  createDelivery: (body: any) => taxiApi.post('/deliveries', body).then((r) => r.data),
  activeDelivery: () => get('/deliveries/active/me'),

  // wallet
  wallet: () => get('/users/wallet'),
  walletTopupOrder: (amount: number) => post('/users/wallet/phonepe/order', { amount }),
  walletTopupStatus: (id: string) => get(`/users/wallet/phonepe/status/${encodeURIComponent(id)}`),
  walletTransfer: (phone: string, amount: number) => post('/users/wallet/transfer', { phone, amount }),
  walletTransferToDriver: (phone: string, amount: number) => post('/users/wallet/transfer/driver', { phone, amount }),

  // notifications
  notifications: () => get('/users/notifications'),
  deleteNotification: (id: string) => del(`/users/notifications/${id}`),
  clearNotifications: () => del('/users/notifications'),

  // subscriptions
  subscriptionPlans: () => get('/users/subscriptions/plans'),
  mySubscriptions: () => get('/users/subscriptions/me'),
  buySubscription: (planId: string) => post('/users/subscriptions/purchase', { planId }),

  // rental
  rentalVehicles: () => get('/users/rental-vehicles'),
  rentalQuote: (body: any) => post('/users/rental-quote-requests', body),
  rentalAdvanceOrder: (body: any) => post('/users/rental-advance/razorpay/order', body),
  rentalAdvanceWallet: (body: any) => post('/users/rental-advance/wallet', body),
  rentalAdvanceVerify: (body: any) => post('/users/rental-advance/razorpay/verify', body),
  createRentalBooking: (body: any) => post('/users/rental-bookings', body),
  myRentalBookings: (params?: any) => get('/users/rental-bookings', params),
  activeRental: () => get('/users/rental-bookings/active'),
  rentalLocation: (id: string, body: any) => post(`/users/rental-bookings/${id}/location`, body),
  endRental: (id: string) => post(`/users/rental-bookings/${id}/end`),

  // intercity
  intercityPackages: () => get('/users/intercity-packages'),

  // pooling
  poolingSearch: (params: any) => get('/users/pooling/search', params),
  poolingRoute: (id: string, params?: any) => get(`/users/pooling/routes/${id}`, params),
  poolingOrder: (body: any) => post('/users/pooling/bookings/order', body),
  poolingVerify: (body: any) => post('/users/pooling/bookings/verify', body),
  poolingBook: (body: any) => post('/users/pooling/bookings', body),
  myPoolingBookings: () => get('/users/pooling/bookings'),

  // bus
  busRoutes: () => get('/users/buses/routes'),
  busSearch: (fromCity: string, toCity: string, date: string) => get('/users/buses/search', { fromCity, toCity, date }),
  busSeats: (busServiceId: string, scheduleId: string, date: string) => get(`/users/buses/${busServiceId}/seats`, { scheduleId, date }),
  busOrder: (body: any) => post('/users/bus-bookings/order', body),
  busVerify: (body: any) => post('/users/bus-bookings/verify', body),
  myBusBookings: (params?: any) => get('/users/bus-bookings', params),
  busBooking: (id: string) => get(`/users/bus-bookings/${id}`),
  cancelBusBooking: (id: string, body?: any) => post(`/users/bus-bookings/${id}/cancel`, body),
  reviewBusBooking: (id: string, body: any) => post(`/users/bus-bookings/${id}/review`, body),
  busBanners: (params?: any) => get('/users/buses/banners', params),

  // tours
  tours: (category?: string) => get('/users/tours', category ? { category } : undefined),
  tour: (id: string) => get(`/users/tours/${id}`),
  tourBanner: (category?: string) => get('/users/tours/banner', { category }),
  bookTour: (body: any) => post('/users/tours/bookings', body),
  tourOrder: (body: any) => post('/users/tours/bookings/order', body),
  tourVerify: (body: any) => post('/users/tours/bookings/verify', body),
  myTourBookings: () => get('/users/tours/bookings'),
  tourBooking: (id: string) => get(`/users/tours/bookings/${id}`),

  // airways (helicopter)
  airwaySearch: (filters?: any) => get('/users/airways/search', filters),
  airwayRoute: (id: string) => get(`/users/airways/routes/${id}`),
  airwayBookings: (params?: any) => get('/users/airways/bookings', params),
  airwayBooking: (id: string) => get(`/users/airways/bookings/${id}`),
  bookAirway: (body: any) => post('/users/airways/bookings', body),
  airwayOrder: (body: any) => post('/users/airways/bookings/order', body),
  airwayVerify: (body: any) => post('/users/airways/bookings/verify', body),

  // ev stations
  evStations: (lat: number, lng: number, radius = 25) => get(`/users/ev-stations/closest?lat=${lat}&lng=${lng}&radius=${radius}`),

  // safety & support
  sos: (body: any) => post('/users/sos', body),
  supportTitles: (userType = 'user') => get('/support/titles', { userType }),
  myTickets: () => get('/support/tickets/my', { page: 1, limit: 100 }),
  ticket: (code: string) => get(`/support/tickets/${encodeURIComponent(code)}`),
  createTicket: (body: any) => post('/support/tickets', body),
  replyTicket: (code: string, body: any) => post(`/support/tickets/${encodeURIComponent(code)}/reply`, body),

  // referral
  referralSettings: () => get('/common/referrals/settings'),
};

export const listOf = (d: any, ...keys: string[]): any[] => {
  if (Array.isArray(d)) return d;
  for (const k of keys) if (Array.isArray(d?.[k])) return d[k];
  for (const k of ['results', 'items', 'data', 'rides', 'bookings', 'list']) if (Array.isArray(d?.[k])) return d[k];
  if (Array.isArray(d?.paginator?.data)) return d.paginator.data;
  return [];
};

import { Router } from 'express';
import { asyncHandler } from '../../../../utils/asyncHandler.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { otpSendLimiter, otpVerifyLimiter, publicUploadLimiter, credentialLoginLimiter } from '../../middlewares/rateLimit.js';
import { refreshAccessToken, revokeRefresh } from '../../services/refreshTokenController.js';
import {
  authenticateOrResolveUser,
} from '../../middlewares/authMiddleware.js';
import {
  cancelMyBusBooking,
  createBusBookingOrder,
  createRentalAdvancePaymentOrder,
  payRentalAdvanceWithWallet,
  createRentalBookingRequest,
  createRentalQuoteRequest,
  createRazorpayWalletTopupOrder,
  createPhonePeWalletTopupOrder,
  getBusSeatLayout,
  getBusRouteSuggestions,
  getActiveBusBanners,
  getMyBusBookingById,
  listMyBusBookings,
  getUserWallet,
  getCurrentUser,
  getUserNotifications,
  deleteUserNotification,
  endMyActiveRentalRide,
  getIntercityPackageCatalog,
  clearAllUserNotifications,
  getMyActiveRentalBooking,
  listPublicServiceLocations,
  listPublicServiceStores,
  listMyRentalBookings,
  loginUser,
  registerUser,
  requestAccountDeletion,
  saveUserFcmToken,
  searchBuses,
  signupUser,
  startUserOtpRequest,
  submitMyBusBookingReview,
  transferUserWalletToDriver,
  transferUserWallet,
  updateMyActiveRentalLocation,
  updateCurrentUser,
  uploadUserProfileImage,
  verifyBusBookingPayment,
  verifyRentalAdvancePayment,
  verifyRazorpayWalletTopup,
  verifyPhonePeWalletTopup,
  verifyUserOtpRequest,
  verifyUserPhoneForOtpLogin,
  getAvailableSubscriptionPlans,
  getMySubscriptions,
  buySubscription,
} from '../controllers/userController.js';
import {
  searchPoolingRoutes,
  getPoolingRouteDetails,
  createPoolingBookingOrder,
  verifyPoolingBookingPayment,
  createPoolingBooking,
  getMyPoolingBookings
} from '../controllers/poolingController.js';
import {
  createAirwayBooking,
  createAirwayBookingOrder,
  verifyAirwayBookingPayment,
  getAirwayRouteDetails,
  listMyAirwayBookings,
  getMyAirwayBooking,
  searchAirwayRoutes,
} from '../controllers/airwaysController.js';
import {
  getUserTours,
  getUserTourBanner,
  getUserTourById,
  createUserTourBooking,
  createUserTourBookingOrder,
  verifyUserTourBookingPayment,
  listMyTourBookings,
  getMyTourBooking,
} from '../controllers/toursController.js';
import { getClosestEVStations } from '../controllers/evStationController.js';
import { getAppModules, getGoodsTypes, getPublicRentalVehicleCatalog, getPublicVehicleTypeCatalog } from '../../admin/controllers/adminController.js';
import { triggerUserSosAlert } from '../../safety/controllers/safetyController.js';
import { listBanners } from '../../admin/promotions/services/promotionsService.js';

export const userRouter = Router();

userRouter.get('/banners', asyncHandler(async (req, res) => {
  const banners = await listBanners({ active: true });
  res.status(200).json({ success: true, data: banners });
}));

userRouter.get('/app-modules', asyncHandler(getAppModules));
userRouter.get('/intercity-packages', asyncHandler(getIntercityPackageCatalog));
userRouter.get('/goods-types', asyncHandler(getGoodsTypes));
userRouter.get('/vehicle-types', asyncHandler(getPublicVehicleTypeCatalog));
userRouter.get('/rental-vehicles', asyncHandler(getPublicRentalVehicleCatalog));
userRouter.get('/service-locations', asyncHandler(listPublicServiceLocations));
userRouter.get('/service-stores', asyncHandler(listPublicServiceStores));
// Public form: rate limited so it cannot be used to flood the admins' queue.
userRouter.post('/rental-quote-requests', publicUploadLimiter, asyncHandler(createRentalQuoteRequest));
userRouter.post('/rental-bookings', authenticateOrResolveUser(['user']), asyncHandler(createRentalBookingRequest));
userRouter.get('/rental-bookings', authenticateOrResolveUser(['user']), asyncHandler(listMyRentalBookings));
userRouter.get('/rental-bookings/active', authenticateOrResolveUser(['user']), asyncHandler(getMyActiveRentalBooking));
userRouter.post('/rental-bookings/:id/end', authenticateOrResolveUser(['user']), asyncHandler(endMyActiveRentalRide));
// Was reachable with no token at all: the booking id in the URL was treated as
// proof of identity, so anyone holding or guessing one could post location for
// that booking. ObjectIds are not secrets -- the 5-byte random is per process,
// so one leaked id makes its neighbours enumerable. Every client already sends
// a token here (the axios interceptor attaches it for /users routes), so the
// carve-out bought nothing.
userRouter.post(
  '/rental-bookings/:id/location',
  authenticateOrResolveUser(['user']),
  asyncHandler(updateMyActiveRentalLocation),
);
userRouter.post('/register', credentialLoginLimiter, asyncHandler(registerUser));
userRouter.post('/signup', credentialLoginLimiter, asyncHandler(signupUser));
// Password login had no attempt limit, so passwords could be guessed freely.
userRouter.post('/login', credentialLoginLimiter, asyncHandler(loginUser));
// Stays public: Signup uploads the photo before the account (and token) exists.
// Rate limited and restricted to image data URLs so it is not free hosting.
userRouter.post(
  '/profile-image',
  publicUploadLimiter,
  (req, _res, next) => {
    const dataUrl = String(req.body?.dataUrl || '');
    // Size cap (12MB) is enforced in the controller; SVG is refused because it
    // can carry script.
    if (dataUrl && (!/^data:image\/[a-z0-9.+-]+;base64,/i.test(dataUrl) || /^data:image\/svg/i.test(dataUrl))) {
      return next(new ApiError(400, 'Only image uploads are allowed'));
    }
    return next();
  },
  asyncHandler(uploadUserProfileImage),
);
userRouter.post('/auth/send-otp', otpSendLimiter, asyncHandler(startUserOtpRequest));
userRouter.post('/auth/verify-otp', otpVerifyLimiter, asyncHandler(verifyUserOtpRequest));
// Unauthenticated by design: called when the access token has already
// expired. Rate limited so it cannot be used to brute-force tokens.
userRouter.post('/auth/refresh', otpVerifyLimiter, refreshAccessToken);
userRouter.post('/auth/revoke', otpVerifyLimiter, revokeRefresh);
userRouter.post('/otp-login', asyncHandler(verifyUserPhoneForOtpLogin));
userRouter.post('/fcm-token', authenticateOrResolveUser(['user']), asyncHandler(saveUserFcmToken));
userRouter.get('/me', authenticateOrResolveUser(['user']), asyncHandler(getCurrentUser));
userRouter.patch('/me', authenticateOrResolveUser(['user']), asyncHandler(updateCurrentUser));
userRouter.get('/subscriptions/plans', authenticateOrResolveUser(['user']), asyncHandler(getAvailableSubscriptionPlans));
userRouter.get('/subscriptions/me', authenticateOrResolveUser(['user']), asyncHandler(getMySubscriptions));
userRouter.post('/subscriptions/purchase', authenticateOrResolveUser(['user']), asyncHandler(buySubscription));
userRouter.post('/me/delete-request', authenticateOrResolveUser(['user']), asyncHandler(requestAccountDeletion));
userRouter.get('/notifications', authenticateOrResolveUser(['user']), asyncHandler(getUserNotifications));
userRouter.delete('/notifications/:id', authenticateOrResolveUser(['user']), asyncHandler(deleteUserNotification));
userRouter.delete('/notifications', authenticateOrResolveUser(['user']), asyncHandler(clearAllUserNotifications));
userRouter.post('/sos', authenticateOrResolveUser(['user']), asyncHandler(triggerUserSosAlert));
userRouter.get('/wallet', authenticateOrResolveUser(['user']), asyncHandler(getUserWallet));
userRouter.post('/wallet/transfer', authenticateOrResolveUser(['user']), asyncHandler(transferUserWallet));
userRouter.post('/wallet/transfer/driver', authenticateOrResolveUser(['user']), asyncHandler(transferUserWalletToDriver));
userRouter.post('/wallet/razorpay/order', authenticateOrResolveUser(['user']), asyncHandler(createRazorpayWalletTopupOrder));
userRouter.post('/wallet/razorpay/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyRazorpayWalletTopup));
userRouter.post('/wallet/phonepe/order', authenticateOrResolveUser(['user']), asyncHandler(createPhonePeWalletTopupOrder));
userRouter.get('/wallet/phonepe/status/:merchantTransactionId', authenticateOrResolveUser(['user']), asyncHandler(verifyPhonePeWalletTopup));
userRouter.post('/rental-advance/razorpay/order', authenticateOrResolveUser(['user']), asyncHandler(createRentalAdvancePaymentOrder));
userRouter.post('/rental-advance/razorpay/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyRentalAdvancePayment));
userRouter.post('/rental-advance/wallet', authenticateOrResolveUser(['user']), asyncHandler(payRentalAdvanceWithWallet));
userRouter.get('/buses/routes', authenticateOrResolveUser(['user']), asyncHandler(getBusRouteSuggestions));
userRouter.get('/buses/banners', asyncHandler(getActiveBusBanners));
userRouter.get('/buses/search', authenticateOrResolveUser(['user']), asyncHandler(searchBuses));
userRouter.get('/buses/:id/seats', authenticateOrResolveUser(['user']), asyncHandler(getBusSeatLayout));
userRouter.get('/bus-bookings', authenticateOrResolveUser(['user']), asyncHandler(listMyBusBookings));
userRouter.get('/bus-bookings/:id', authenticateOrResolveUser(['user']), asyncHandler(getMyBusBookingById));
userRouter.post('/bus-bookings/:id/review', authenticateOrResolveUser(['user']), asyncHandler(submitMyBusBookingReview));
userRouter.post('/bus-bookings/order', authenticateOrResolveUser(['user']), asyncHandler(createBusBookingOrder));
userRouter.post('/bus-bookings/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyBusBookingPayment));
userRouter.post('/bus-bookings/:id/cancel', authenticateOrResolveUser(['user']), asyncHandler(cancelMyBusBooking));

userRouter.get('/pooling/search', authenticateOrResolveUser(['user']), asyncHandler(searchPoolingRoutes));
userRouter.get('/pooling/routes/:id', authenticateOrResolveUser(['user']), asyncHandler(getPoolingRouteDetails));
userRouter.post('/pooling/bookings/order', authenticateOrResolveUser(['user']), asyncHandler(createPoolingBookingOrder));
userRouter.post('/pooling/bookings/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyPoolingBookingPayment));
userRouter.post('/pooling/bookings', authenticateOrResolveUser(['user']), asyncHandler(createPoolingBooking));
userRouter.get('/pooling/bookings', authenticateOrResolveUser(['user']), asyncHandler(getMyPoolingBookings));
userRouter.get('/airways/search', authenticateOrResolveUser(['user']), asyncHandler(searchAirwayRoutes));
userRouter.get('/airways/routes/:id', authenticateOrResolveUser(['user']), asyncHandler(getAirwayRouteDetails));
userRouter.post('/airways/bookings/order', authenticateOrResolveUser(['user']), asyncHandler(createAirwayBookingOrder));
userRouter.post('/airways/bookings/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyAirwayBookingPayment));
userRouter.get('/airways/bookings', authenticateOrResolveUser(['user']), asyncHandler(listMyAirwayBookings));
userRouter.post('/airways/bookings', authenticateOrResolveUser(['user']), asyncHandler(createAirwayBooking));
userRouter.get('/airways/bookings/:id', authenticateOrResolveUser(['user']), asyncHandler(getMyAirwayBooking));

userRouter.get('/tours/banner', asyncHandler(getUserTourBanner));
userRouter.get('/tours', asyncHandler(getUserTours));
// Must stay above '/tours/:id' -- Express matches in order, so the literal
// 'bookings' segment was being swallowed as an id and cast-erroring to a 500.
userRouter.post('/tours/bookings/order', authenticateOrResolveUser(['user']), asyncHandler(createUserTourBookingOrder));
userRouter.post('/tours/bookings/verify', authenticateOrResolveUser(['user']), asyncHandler(verifyUserTourBookingPayment));
userRouter.post('/tours/bookings', authenticateOrResolveUser(['user']), asyncHandler(createUserTourBooking));
userRouter.get('/tours/bookings', authenticateOrResolveUser(['user']), asyncHandler(listMyTourBookings));
userRouter.get('/tours/bookings/:id', authenticateOrResolveUser(['user']), asyncHandler(getMyTourBooking));
userRouter.get('/tours/:id', asyncHandler(getUserTourById));

userRouter.get('/ev-stations/closest', asyncHandler(getClosestEVStations));

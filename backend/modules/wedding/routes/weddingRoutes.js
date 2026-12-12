import express from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

// The public wedding forms (testimonial, support, vendor apply, view counter)
// took no auth and no rate limit -- and testimonial/vendor-apply upload a
// base64 image to Cloudinary, so an open loop is a way to run up the bill and
// flood the moderation queue. Cap them per IP; these are low-frequency actions
// for any real person.
const publicFormLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  handler: (req, res) => res.status(429).json({ success: false, message: 'Too many submissions. Please try again in a few minutes.' }),
});

const makeVendorAuthLimiter = (limit) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip),
  handler: (req, res) => res.status(429).json({ success: false, message: 'Too many attempts. Please try again in a few minutes.' }),
});
const vendorOtpSendLimiter = makeVendorAuthLimiter(12);
const vendorLoginLimiter = makeVendorAuthLimiter(20);
import {
  adminLoginIpLimiter,
  adminLoginEmailLimiter,
  otpSendPhoneLimiter,
  otpVerifyPhoneLimiter,
  paymentLimiter,
  paymentStatusLimiter,
} from '../../../middlewares/rateLimiters.js';
import { 
  registerVendor, 
  sendVendorOtp,
  loginVendor,
  updatePassword,
  getMe
} from '../controllers/weddingAuthController.js';
import { 
  getVenues, 
  getVenueDetail,
  getAdminVenues, 
  updateVenueStatus,
  createVenue,
  getVendorVenues,
  updateVenue,
  deleteVenue
} from '../controllers/weddingVenueController.js';
import {
  getVendorProfile,
  updateVendorProfile,
  applyAsVendor,
  getPublicVendors,
  getVendorDetail,
  getVendorDashboardStats,
  incrementView
} from '../controllers/weddingVendorController.js';
import { 
  getDestinations, 
  getDestinationById,
  addDestination, 
  updateDestination, 
  deleteDestination,
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory
} from '../controllers/weddingDestinationController.js';
import { 
  createEnquiry, 
  getAdminEnquiries, 
  updateEnquiryStatus, 
  deleteEnquiry,
  getVendorLeads,
  getLeadById,
  updateLeadStatus,
  getMyEnquiries,
  confirmBooking,
  markVendorPaymentReceived
} from '../controllers/weddingEnquiryController.js';
import { 
  getGallery, 
  addGalleryImage, 
  deleteGalleryImage,
  getRealWeddings,
  addRealWedding,
  deleteRealWedding
} from '../controllers/weddingGalleryController.js';
import {
  submitTestimonial,
  getApprovedTestimonials,
  getAllTestimonials,
  updateTestimonialStatus,
  deleteTestimonial
} from '../controllers/weddingTestimonialController.js';
import {
  getTickets,
  resolveTicket,
  resolveAllTickets,
  createTicket,
  replyToTicket,
  getTicketById
} from '../controllers/weddingSupportController.js';
import {
  createReview,
  getVendorReviews,
  replyToReview,
  getPublicReviews
} from '../controllers/weddingReviewController.js';
import {
  loginWeddingAdmin,
  getAdminStats,
  getAdminCustomers,
  getAdminVendors,
  getAdminVendorById,
  updateVendorStatus,
  deleteVendor,
  getAdminFinancials,
  updateCustomerBlockStatus,
  deleteCustomer
} from '../controllers/weddingAdminController.js';
import {
  createPlan,
  getAllPlans,
  updatePlan,
  deletePlan,
  purchaseSubscription
} from '../controllers/weddingSubscriptionController.js';
import { getSettings, updateSettings } from '../controllers/weddingPlatformSettingsController.js';
import { getWallet } from '../controllers/vendorWalletController.js';
import { protect, authorizedRoles, optionalProtect } from '../../../middlewares/authMiddleware.js';

import {
  initiateBookingPayment,
  initiateSubscriptionPayment,
  initiateWalletTopup,
  paymentCallback,
  verifyPaymentStatus
} from '../controllers/weddingPaymentController.js';

// FCM Token Update (inline handler — no separate controller needed)
import User from '../../user/models/User.js';

const router = express.Router();

// Wedding FCM Token Registration endpoint
// Vendor aur User dono isko call karenge login ke baad
router.put('/fcm-token', protect, async (req, res) => {
  try {
    const { fcmToken, platform } = req.body;
    if (!fcmToken) {
      return res.status(400).json({ success: false, message: 'FCM token required' });
    }

    const targetPlatform = platform === 'app' ? 'app' : 'web';
    const tokenField = `fcmTokens.${targetPlatform}`;

    // Remove this token from any other user to prevent duplicate delivery
    await User.updateMany(
      { [tokenField]: fcmToken, _id: { $ne: req.user._id } },
      { $set: { [tokenField]: null } }
    );

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!user.fcmTokens) user.fcmTokens = { app: null, web: null };
    user.fcmTokens[targetPlatform] = fcmToken;
    await user.save();

    console.log(`[WeddingFCM] ${user.role} ${user._id} FCM token saved (${targetPlatform}).`);
    res.json({ success: true, message: `FCM token saved for ${targetPlatform}` });
  } catch (error) {
    console.error('[WeddingFCM] FCM token update error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Public Routes
router.get('/categories', getCategories);
router.get('/destinations', getDestinations);
router.get('/destinations/:id', getDestinationById);
router.get('/venues', getVenues);
router.get('/venues/:id', getVenueDetail);
router.post('/enquiry', optionalProtect, createEnquiry);
router.get('/gallery', getGallery);
router.get('/real-weddings', getRealWeddings);
router.get('/vendors', getPublicVendors);
router.get('/vendors/:id', getVendorDetail);
router.get('/testimonials', getApprovedTestimonials);
router.post('/testimonials', publicFormLimiter, submitTestimonial);
router.post('/support', publicFormLimiter, optionalProtect, createTicket);
router.get('/support/:ticketId', getTicketById);
router.get('/subscriptions', optionalProtect, getAllPlans);

// Public Vendor Application (No auth required)
router.post('/vendor/apply', publicFormLimiter, optionalProtect, applyAsVendor);
router.patch('/increment-view/:type/:id', publicFormLimiter, incrementView);

// Public Review Routes
router.get('/reviews/:targetId', getPublicReviews);
router.post('/reviews', optionalProtect, createReview);
router.get('/my-enquiries', protect, getMyEnquiries);
router.post('/enquiries/:id/pay-and-book', protect, confirmBooking);

// Auth Routes (Vendor)
router.post('/vendor/register', publicFormLimiter, optionalProtect, registerVendor);
// Per-IP caps on top of the per-account guess limit in loginVendor.
router.post('/vendor/send-otp', vendorOtpSendLimiter, otpSendPhoneLimiter, sendVendorOtp);
router.post('/vendor/login', vendorLoginLimiter, otpVerifyPhoneLimiter, loginVendor);

// Vendor Profile Routes (Protected)
router.get('/vendor/dashboard/stats', protect, authorizedRoles('vendor'), getVendorDashboardStats);
router.get('/vendor/profile', protect, authorizedRoles('vendor'), getVendorProfile);
// Vendors only: letting 'user' in let any customer make themselves a vendor
// (with the free trial) without applying or being approved.
router.post('/vendor/profile', protect, authorizedRoles('vendor'), updateVendorProfile);
router.patch('/vendor/password', protect, authorizedRoles('vendor'), updatePassword);
router.get('/vendor/me', protect, authorizedRoles('vendor'), getMe);

// Vendor Venue Routes (Protected)
router.post('/vendor/venues', protect, authorizedRoles('vendor'), createVenue);
router.get('/vendor/venues', protect, authorizedRoles('vendor'), getVendorVenues);
router.put('/vendor/venues/:id', protect, authorizedRoles('vendor'), updateVenue);
router.delete('/vendor/venues/:id', protect, authorizedRoles('vendor'), deleteVenue);

// Vendor Lead Routes (Protected)
router.get('/vendor/leads', protect, authorizedRoles('vendor'), getVendorLeads);
router.get('/vendor/leads/:id', protect, authorizedRoles('vendor'), getLeadById);
router.patch('/vendor/leads/:id/status', protect, authorizedRoles('vendor'), updateLeadStatus);
router.patch('/vendor/leads/:id/payment-status', protect, authorizedRoles('vendor'), markVendorPaymentReceived);

// Vendor Review Routes (Protected)
router.get('/vendor/reviews', protect, authorizedRoles('vendor'), getVendorReviews);
router.patch('/vendor/reviews/:id/reply', protect, authorizedRoles('vendor'), replyToReview);

// Vendor Subscription Routes (Protected)
// /vendor/subscriptions/purchase removed: it activated plans without any
// payment. Plans are bought through /payment/subscription (PhonePe).

// Vendor Wallet Routes (Protected)
router.get('/vendor/wallet', protect, authorizedRoles('vendor'), getWallet);

// Admin Auth Routes (Public)
// Same admin accounts as /api/auth/admin/login, so the same caps: this one had
// none, which allowed unlimited password guessing against the superadmin.
router.post('/admin/login', adminLoginIpLimiter, adminLoginEmailLimiter, loginWeddingAdmin);

// Admin Routes (Protected)
router.get('/admin/stats', protect, authorizedRoles('admin', 'superadmin'), getAdminStats);
router.get('/admin/enquiries', protect, authorizedRoles('admin', 'superadmin'), getAdminEnquiries);
router.patch('/admin/enquiries/:id/status', protect, authorizedRoles('admin', 'superadmin'), updateEnquiryStatus);
router.delete('/admin/enquiries/:id', protect, authorizedRoles('admin', 'superadmin'), deleteEnquiry);
router.get('/admin/customers', protect, authorizedRoles('admin', 'superadmin'), getAdminCustomers);
router.patch('/admin/customers/:id/block', protect, authorizedRoles('admin', 'superadmin'), updateCustomerBlockStatus);
router.delete('/admin/customers/:id', protect, authorizedRoles('admin', 'superadmin'), deleteCustomer);

// Admin Gallery/Weddings
router.post('/admin/gallery', protect, authorizedRoles('admin', 'superadmin'), addGalleryImage);
router.delete('/admin/gallery/:id', protect, authorizedRoles('admin', 'superadmin'), deleteGalleryImage);
router.post('/admin/real-weddings', protect, authorizedRoles('admin', 'superadmin'), addRealWedding);
router.delete('/admin/real-weddings/:id', protect, authorizedRoles('admin', 'superadmin'), deleteRealWedding);

// Admin Venues
router.get('/admin/venues', protect, authorizedRoles('admin', 'superadmin'), getAdminVenues);
router.patch('/admin/venues/:id/status', protect, authorizedRoles('admin', 'superadmin'), updateVenueStatus);

// Admin Vendor Routes
router.get('/admin/vendors', protect, authorizedRoles('admin', 'superadmin'), getAdminVendors);
router.get('/admin/vendors/:id', protect, authorizedRoles('admin', 'superadmin'), getAdminVendorById);
router.patch('/admin/vendors/:id/status', protect, authorizedRoles('admin', 'superadmin'), updateVendorStatus);
router.delete('/admin/vendors/:id', protect, authorizedRoles('admin', 'superadmin'), deleteVendor);
router.get('/admin/financials', protect, authorizedRoles('admin', 'superadmin'), getAdminFinancials);

// Admin Platform Settings Routes
router.get('/admin/settings/financial', protect, authorizedRoles('admin', 'superadmin'), getSettings);
router.patch('/admin/settings/financial', protect, authorizedRoles('admin', 'superadmin'), updateSettings);

// Public Settings Routes
router.get('/settings/financial', getSettings);

// Admin Destination Routes
router.post('/admin/destinations', protect, authorizedRoles('admin', 'superadmin'), addDestination);
router.patch('/admin/destinations/:id', protect, authorizedRoles('admin', 'superadmin'), updateDestination);
router.delete('/admin/destinations/:id', protect, authorizedRoles('admin', 'superadmin'), deleteDestination);

// Admin Category Routes
router.post('/admin/categories', protect, authorizedRoles('admin', 'superadmin'), addCategory);
router.patch('/admin/categories/:id', protect, authorizedRoles('admin', 'superadmin'), updateCategory);
router.delete('/admin/categories/:id', protect, authorizedRoles('admin', 'superadmin'), deleteCategory);

// Admin Testimonial Routes
router.get('/admin/testimonials', protect, authorizedRoles('admin', 'superadmin'), getAllTestimonials);
router.patch('/admin/testimonials/:id/status', protect, authorizedRoles('admin', 'superadmin'), updateTestimonialStatus);
router.delete('/admin/testimonials/:id', protect, authorizedRoles('admin', 'superadmin'), deleteTestimonial);

// Admin Support Routes
router.get('/admin/support', protect, authorizedRoles('admin', 'superadmin'), getTickets);
router.patch('/admin/support/:id/resolve', protect, authorizedRoles('admin', 'superadmin'), resolveTicket);
router.post('/admin/support/resolve-all', protect, authorizedRoles('admin', 'superadmin'), resolveAllTickets);
router.patch('/admin/support/:id/reply', protect, authorizedRoles('admin', 'superadmin'), replyToTicket);

// Admin Subscription Routes
router.post('/admin/subscriptions', protect, authorizedRoles('admin', 'superadmin'), createPlan);
router.get('/admin/subscriptions', protect, authorizedRoles('admin', 'superadmin'), getAllPlans);
router.patch('/admin/subscriptions/:id', protect, authorizedRoles('admin', 'superadmin'), updatePlan);
router.delete('/admin/subscriptions/:id', protect, authorizedRoles('admin', 'superadmin'), deletePlan);

// Payment Routes
router.post('/payment/booking/:id', protect, paymentLimiter, initiateBookingPayment); // User Booking Payment
router.post('/payment/subscription', protect, authorizedRoles('vendor'), paymentLimiter, initiateSubscriptionPayment); // Vendor Subscription
router.post('/payment/wallet-topup', protect, authorizedRoles('vendor'), paymentLimiter, initiateWalletTopup); // Vendor Wallet Topup

// Webhook & Verification (Public & Secure)
router.post('/payment/callback', paymentCallback);
router.get('/payment/status/:orderId', paymentStatusLimiter, verifyPaymentStatus);

export default router;

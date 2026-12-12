import express from 'express';
import {
  createPaymentOrder,
  verifyPayment,
  handleWebhook,
  getPaymentDetails,
  processRefund
} from '../controllers/paymentController.js';
import { protect, authorizedRoles } from '../../../middlewares/authMiddleware.js';
import { paymentLimiter } from '../../../middlewares/rateLimiters.js';
import { getReturnUrlForCheckout } from '../../../services/phonepeCheckout.js';

const router = express.Router();

// Create Razorpay order
router.post('/create-order', protect, paymentLimiter, createPaymentOrder);

// Verify payment
router.post('/verify', protect, paymentLimiter, verifyPayment);

// Razorpay webhook (no auth needed, signature verified)
router.post('/webhook', handleWebhook);

// Where a PhonePe checkout returns to. The Android app opens checkouts in the
// phone's browser and loads this page itself when the customer comes back.
// Public: the hotel, wedding and taxi apps use different logins, and the
// caller must already hold the checkout URL; the answer is only our own page.
router.post('/return-url', paymentLimiter, (req, res) => {
  const returnUrl = getReturnUrlForCheckout(req.body?.checkoutUrl);
  res.json({ success: Boolean(returnUrl), returnUrl: returnUrl || null });
});

// Get payment details
// Admin only: this returns the raw gateway record (payer contact, card/UPI
// details) for any payment id, so any logged-in user could read anyone's.
router.get('/:paymentId', protect, authorizedRoles('admin', 'superadmin'), getPaymentDetails);

// Process refund
// Admin only: any logged-in user could cancel and refund any booking, and the
// partner/admin payouts were never reversed. Customers cancel via /bookings.
router.post('/refund/:bookingId', protect, authorizedRoles('admin', 'superadmin'), processRefund);

export default router;


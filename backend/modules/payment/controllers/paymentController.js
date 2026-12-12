import Razorpay from 'razorpay';
import crypto from 'crypto';
import PaymentConfig from '../../../config/payment.config.js';
import Booking from '../../hotel/models/Booking.js';
import AvailabilityLedger from '../../hotel/models/AvailabilityLedger.js';
import Wallet from '../../user/models/Wallet.js';
import Transaction from '../../user/models/Transaction.js';
import Offer from '../../marketing/models/Offer.js';
import Property from '../../hotel/models/Property.js';
import mongoose from 'mongoose';
import emailService from '../../../services/emailService.js';
import notificationService from '../../../services/notificationService.js';
import smsService from '../../../utils/smsService.js';
import whatsappService from '../../../utils/whatsappService.js';
import referralService from '../../../services/referralService.js';
import { phonepeClient } from '../../wedding/services/phonepeClient.js';

// Initialize Razorpay
let razorpay;
try {
  if (PaymentConfig.razorpayKeyId && PaymentConfig.razorpayKeySecret) {
    razorpay = new Razorpay({
      key_id: PaymentConfig.razorpayKeyId,
      key_secret: PaymentConfig.razorpayKeySecret
    });
  } else {
    // For Development without Keys
    console.warn("⚠️ Razorpay Keys missing. Payment features will fail if used.");
    razorpay = {
      orders: {
        create: () => Promise.reject(new Error("Razorpay Not Initialized")),
        fetch: () => Promise.reject(new Error("Razorpay Not Initialized"))
      },
      payments: {
        fetch: () => Promise.reject(new Error("Razorpay Not Initialized")),
        refund: () => Promise.reject(new Error("Razorpay Not Initialized"))
      }
    };
  }
} catch (err) {
  console.error("Razorpay Init Failed:", err.message);
}

/**
 * @desc    Create Razorpay order for booking payment
 * @route   POST /api/payments/create-order
 * @access  Private
 */
export const createPaymentOrder = async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    // 'protect' only proves someone is logged in, not that this booking is
    // theirs. Without this, any authenticated account could act on any booking.
    if (String(booking.userId) !== String(req.user?._id)) {
      return res.status(403).json({ message: 'Not authorized for this booking' });
    }
    if (booking.paymentStatus === 'paid') return res.status(400).json({ message: 'Booking already paid' });

    let amountInPaise = Math.round(booking.totalAmount * 100);
    if (!amountInPaise || amountInPaise <= 0) return res.status(400).json({ message: 'Invalid booking amount' });

    // WORKAROUND: Razorpay Test Accounts often have a limit (e.g., ₹15,000).
    // If using Test Keys, cap the request amount to ₹10,000 to allow testing the flow.
    const isTestKey = PaymentConfig.razorpayKeyId?.startsWith('rzp_test');
    const MAX_TEST_AMOUNT = 10000 * 100; // ₹10,000

    if (isTestKey && amountInPaise > MAX_TEST_AMOUNT) {
      console.warn(`⚠️ Capping Test Payment of ₹${booking.totalAmount} to ₹10,000 to avoid Razorpay Limit Check.`);
      amountInPaise = MAX_TEST_AMOUNT;
    }

    const options = {
      amount: amountInPaise,
      currency: PaymentConfig.currency,
      receipt: booking._id.toString(),
      notes: {
        bookingId: booking._id.toString(),
        userId: booking.userId.toString(),
        propertyId: booking.propertyId.toString()
      }
    };
    const order = await razorpay.orders.create(options);
    res.json({
      success: true,
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency
      },
      booking: {
        id: booking._id,
        amount: booking.totalAmount,
        status: booking.bookingStatus,
        paymentStatus: booking.paymentStatus
      },
      razorpayKeyId: PaymentConfig.razorpayKeyId
    });
  } catch (error) {
    console.error('Create Payment Order Error:', error);
    res.status(500).json({
      message: 'Failed to create payment order',
      error: error.error?.description || error.message
    });
  }
};

/**
 * @desc    Verify Razorpay payment signature
 * @route   POST /api/payments/verify
 * @access  Private
 */
export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId, phonepe_txn_id } = req.body;

    let paymentMethodToUpdate = 'razorpay';
    let paymentIdToUpdate = razorpay_payment_id;
    let paymentVerified = false;
    let merchantOrderId = null;
    let phonepePaidPaise = 0;

    if (phonepe_txn_id) {
      // --- PHONEPE VERIFICATION ---
      merchantOrderId = phonepe_txn_id;
      if (!phonepeClient) {
        return res.status(500).json({ message: 'PhonePe Client not initialized' });
      }

      // Pass `true` to fetch detailed payment info including UTR
      const response = await phonepeClient.getOrderStatus(phonepe_txn_id, true);
      
      if (response && response.state === 'COMPLETED') {
        paymentVerified = true;
        paymentMethodToUpdate = 'phonepe';
        phonepePaidPaise = Math.round(Number(response.amount) || 0);
        const paymentDetail = response.paymentDetails && response.paymentDetails[0];
        const phonepeTxnId = paymentDetail?.transactionId;
        
        let bankUtr = paymentDetail?.rail?.utr || paymentDetail?.rail?.transactionId || paymentDetail?.rail?.serviceTransactionId;
        
        if (!bankUtr && paymentDetail?.splitInstruments?.length > 0) {
          const splitInst = paymentDetail.splitInstruments[0];
          bankUtr = splitInst.rail?.utr || splitInst.rail?.transactionId || splitInst.rail?.serviceTransactionId;
          
          if (!bankUtr && splitInst.instrument) {
            bankUtr = splitInst.instrument.utr || splitInst.instrument.brn || splitInst.instrument.arn;
          }
        }
        
        paymentIdToUpdate = bankUtr || phonepeTxnId || phonepe_txn_id;
      } else {
        return res.status(400).json({ message: 'Payment verification failed', details: response });
      }
    } else if (razorpay_order_id && razorpay_payment_id) {
      // 1. Verify Razorpay Signature
      const sign = razorpay_order_id + '|' + razorpay_payment_id;
      const expectedSign = crypto
        .createHmac('sha256', PaymentConfig.razorpayKeySecret)
        .update(sign.toString())
        .digest('hex');

      if (razorpay_signature !== expectedSign) {
        return res.status(400).json({ message: 'Invalid payment signature' });
      }
      paymentVerified = true;
    } else {
      return res.status(400).json({ message: 'Invalid payment verification request' });
    }

    if (!paymentVerified) {
       return res.status(400).json({ message: 'Payment not verified' });
    }

    let booking;

    if (bookingId) {
      // --- LEGACY FLOW (Pre-Existing Booking) ---
      booking = await Booking.findById(bookingId);
      if (!booking) return res.status(404).json({ message: 'Booking not found' });
      if (String(booking.userId) !== String(req.user?._id)) {
        return res.status(403).json({ message: 'Not authorized for this booking' });
      }

      // Bind the verified payment to THIS booking. A valid signature only
      // proves that some payment succeeded -- it says nothing about which
      // booking it was for, and bookingId arrives from the client. Without
      // this check, one genuine payment could be replayed against any other
      // booking id to mark it paid and confirmed.
      if (phonepe_txn_id) {
        // merchantOrderId is minted as BK_<bookingId>_<timestamp> at checkout.
        if (!String(phonepe_txn_id).startsWith(`BK_${bookingId}_`)) {
          return res.status(400).json({ message: 'Payment does not belong to this booking' });
        }
        if (booking.gatewayOrderId && String(phonepe_txn_id) !== booking.gatewayOrderId) {
          return res.status(400).json({ message: 'Payment does not belong to this booking' });
        }
        // A completed order only proves something was paid. It has to cover
        // what this booking owes the gateway, or a cheaper order could settle it.
        let duePaise;
        if (Number.isFinite(booking.gatewayAmountDue)) {
          duePaise = Math.round(booking.gatewayAmountDue * 100);
        } else if (booking.paymentMethod === 'prepaid') {
          // Bookings made before gatewayAmountDue existed: advance minus the
          // wallet share, where amountPaid = advance + wallet share.
          const advance = Math.floor(booking.totalAmount * 0.30);
          duePaise = Math.round((2 * advance - (booking.amountPaid || 0)) * 100);
        } else {
          duePaise = Math.round((booking.totalAmount - (booking.amountPaid || 0)) * 100);
        }
        if (!(duePaise > 0) || phonepePaidPaise < duePaise) {
          console.error(`[Payment] Underpaid booking ${bookingId}: paid ${phonepePaidPaise} paise, due ${duePaise}`);
          return res.status(400).json({ message: 'Paid amount does not match this booking' });
        }
      } else {
        const paidOrder = await razorpay.orders.fetch(razorpay_order_id);
        if (String(paidOrder?.notes?.bookingId || '') !== String(bookingId)) {
          return res.status(400).json({ message: 'Payment does not belong to this booking' });
        }
      }

      // Already settled: re-running would overwrite paymentId and re-trigger
      // the payout side effects below.
      if (['paid', 'partial'].includes(booking.paymentStatus)) {
        return res.status(200).json({ message: 'Payment already verified', booking });
      }
      // Claim the booking atomically: two verify calls in flight both passed the
      // check above and each credited the partner and admin payouts below.
      const claimed = await Booking.findOneAndUpdate(
        { _id: booking._id, paymentStatus: { $nin: ['paid', 'partial'] } },
        { $set: { paymentStatus: booking.paymentMethod !== 'prepaid' ? 'paid' : 'partial' } },
        { new: false }
      );
      if (!claimed) {
        return res.status(200).json({ message: 'Payment already verified', booking: await Booking.findById(booking._id) });
      }

      if (booking.paymentMethod !== 'prepaid') {
        booking.paymentStatus = 'paid';
        booking.paymentMethod = paymentMethodToUpdate; // Only overwrite if not prepaid
        booking.amountPaid = booking.totalAmount;
        booking.remainingAmount = 0;
      } else {
        booking.paymentStatus = 'partial';
        // For prepaid, amountPaid and remainingAmount are already set correctly in createBooking
      }
      booking.bookingStatus = 'confirmed';
      booking.paymentId = paymentIdToUpdate;
      await booking.save();

    } else {
      // --- NEW FLOW (Deferred Creation) ---
      // Fetch Order to retrieve Notes containing booking details
      const order = await razorpay.orders.fetch(razorpay_order_id);
      if (!order || !order.notes || order.notes.type !== 'booking_init') {
        // Fallback: If notes missing, we can't create booking properly.
        // But we have payment. This is a critical edge case.
        return res.status(400).json({ message: 'Order context missing. Cannot create booking.' });
      }

      const notes = order.notes;

      // Fetch Booking Property to get Type
      const property = await Property.findById(notes.propertyId).select('propertyType');
      const propertyType = property ? property.propertyType : 'Hotel';

      const newBookingId = 'BK' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString().padStart(3, '0');

      booking = await Booking.create({
        userId: notes.userId,
        bookingId: newBookingId,
        propertyId: notes.propertyId,
        propertyType: propertyType,
        roomTypeId: notes.roomTypeId,
        bookingUnit: notes.bookingUnit,
        checkInDate: notes.checkInDate,
        checkOutDate: notes.checkOutDate,
        totalNights: Number(notes.totalNights),
        guests: JSON.parse(notes.guests),
        pricePerNight: Number(notes.pricePerNight),
        baseAmount: Number(notes.baseAmount),
        extraCharges: Number(notes.extraCharges),
        taxes: Number(notes.taxes),
        discount: Number(notes.discount),
        couponCode: notes.couponCode || null,
        adminCommission: Number(notes.adminCommission),
        partnerPayout: Number(notes.partnerPayout),
        totalAmount: Number(notes.totalAmount),
        prepaidDiscount: Number(notes.prepaidDiscountAmount) || 0,
        amountPaid: Number(notes.advanceAmount) || Number(notes.totalAmount),
        remainingAmount: Number(notes.remainingAmount) || (Number(notes.totalAmount) - (Number(notes.amountPaid) || 0)) || 0,
        paymentStatus: notes.paymentMethod === 'prepaid' ? 'partial' : 'paid',
        bookingStatus: 'confirmed',
        paymentMethod: notes.paymentMethod || 'online',
        paymentId: razorpay_payment_id
      });

      const walletUsedAmount = Number(notes.walletUsedAmount) || 0;
      // Debit User Wallet if used (Partial Online Payment)
      if (walletUsedAmount > 0) {
        const userWallet = await Wallet.findOne({ partnerId: notes.userId, role: 'user' });
        if (userWallet) {
          await userWallet.debit(walletUsedAmount, `Partial Wallet Payment for Booking #${newBookingId}`, newBookingId, 'booking_payment');
        }
      }

      // Ledger created in bookingController
      // await AvailabilityLedger.create({...});

      // Increment Offer Usage
      if (notes.couponCode) {
        await Offer.findOneAndUpdate({ code: notes.couponCode }, { $inc: { usageCount: 1 } });
      }
    }

    // --- PREPARE PAYMENT DATA FOR WALLET CREDIT ---
    // Extract financial details safely from either 'notes' (New Flow) or 'booking' (Legacy Flow)
    const paymentMeta = {};
    if (typeof notes !== 'undefined') {
      paymentMeta.partnerPayout = Number(notes.partnerPayout);
      paymentMeta.adminCommission = Number(notes.adminCommission);
      paymentMeta.taxes = Number(notes.taxes);
      paymentMeta.advanceAmount = Number(notes.advanceAmount);
    } else if (booking) {
      paymentMeta.partnerPayout = booking.partnerPayout;
      paymentMeta.adminCommission = booking.adminCommission;
      paymentMeta.taxes = booking.taxes;
      paymentMeta.advanceAmount = booking.amountPaid;
    }

    // --- PARTNER & ADMIN WALLET SETTLEMENT (Common) ---
    try {
      const fullBooking = await Booking.findById(booking._id).populate('propertyId');
      const partnerId = fullBooking.propertyId?.partnerId;

      const payout = paymentMeta.partnerPayout || 0;
      const commission = paymentMeta.adminCommission || 0;
      const taxes = paymentMeta.taxes || 0;
      const totalAdminCredit = commission + taxes;

      if (partnerId) {
        let partnerWallet = await Wallet.findOne({ partnerId: partnerId, role: 'partner' });
        if (!partnerWallet) {
          partnerWallet = await Wallet.create({
            partnerId: partnerId,
            role: 'partner',
            balance: 0
          });
        }
        
        let paymentMethodCheck = booking ? booking.paymentMethod : (notes?.paymentMethod);

        if (paymentMethodCheck === 'prepaid') {
          // Prepaid Logic: Platform collected only advanceAmount
          const advanceAmount = paymentMeta.advanceAmount || 0;
          const partnerShareOfAdvance = advanceAmount - totalAdminCredit;
          
          if (partnerShareOfAdvance > 0) {
            await partnerWallet.credit(partnerShareOfAdvance, `Advance Payment for Booking #${booking.bookingId}`, booking.bookingId, 'booking_payment');
            console.log(`[Payment] Credited Prepaid Advance Share ₹${partnerShareOfAdvance} to Partner ${partnerId}`);
          } else if (partnerShareOfAdvance < 0) {
            // Admin commission + taxes is more than the 30% advance, so partner owes platform from the remaining amount they will collect at hotel.
            const shortfall = Math.abs(partnerShareOfAdvance);
            await partnerWallet.debit(shortfall, `Commission Shortfall for Prepaid Booking #${booking.bookingId}`, booking.bookingId, 'commission_deduction');
            console.log(`[Payment] Deducted Commission Shortfall ₹${shortfall} from Partner ${partnerId}`);
          }
        } else {
          // Standard Logic: Platform collected full amount
          // Amount without tax (Base + Extra - Discount)
          const taxableAmount = (paymentMeta.partnerPayout || 0) + (paymentMeta.adminCommission || 0);
          
          // A. Credit Partner the amount WITHOUT tax
          if (taxableAmount > 0) {
            await partnerWallet.credit(taxableAmount, `Payment for Booking #${booking.bookingId}`, booking.bookingId, 'booking_payment');
            console.log(`[Payment] Credited Taxable Amount ₹${taxableAmount} to Partner ${partnerId}`);
  
            // B. Debit Partner ONLY the Commission (Tax is already handled by not crediting it)
            if (commission > 0) {
              await partnerWallet.debit(commission, `Platform Commission for Booking #${booking.bookingId}`, booking.bookingId, 'commission_deduction');
              console.log(`[Payment] Deducted Commission ₹${commission} from Partner ${partnerId}`);
            }
          }
        }
      }

      // --- ADMIN WALLET CREDIT ---
      if (totalAdminCredit > 0) {
        const AdminUser = mongoose.model('User');
        const adminUser = await AdminUser.findOne({ role: { $in: ['admin', 'superadmin'] } }).sort({ createdAt: 1 });

        if (adminUser) {
          let adminWallet = await Wallet.findOne({ role: 'admin' });

          if (!adminWallet) {
            adminWallet = await Wallet.create({
              partnerId: adminUser._id,
              role: 'admin',
              balance: 0
            });
          }

          // Credit the wallet (Commission + Tax)
          await adminWallet.credit(totalAdminCredit, `Commission (₹${commission}) & Tax (₹${taxes}) for Booking #${booking.bookingId}`, booking.bookingId, 'commission_tax');
          console.log(`[Payment] Credited ₹${totalAdminCredit} (Comm: ${commission}, Tax: ${taxes}) to Admin Wallet`);
        }
      }
    } catch (err) { console.error("Wallet Settlement Logic Failed", err); }

    // Return full populated booking for confirmation page (partnerId.phone for Contact Property)
    const populatedBooking = await Booking.findById(booking._id)
      .populate({ path: 'propertyId', populate: { path: 'partnerId', select: 'phone' } })
      .populate('roomTypeId')
      .populate('userId', 'name email phone');

    // TRIGGER NOTIFICATIONS (ONLINE PAYMENT SUCCESS)
    try {
      const user = populatedBooking.userId;
      const property = populatedBooking.propertyId;

      // 1. User Email
      if (user && user.email) {
        emailService.sendBookingConfirmationEmail(user, populatedBooking).catch(err => console.error('Email trigger failed:', err));
      }

      // 2. User Push
      if (user) {
        notificationService.sendToUser(user._id, {
          title: 'Booking Confirmed!',
          body: `You are going to ${property.name || 'Hotel'}.`
        }, { type: 'booking', bookingId: populatedBooking._id }, 'user').catch(err => console.error('User Push failed:', err));
      }

      // WhatsApp Notification
      if (populatedBooking.bookingStatus === 'confirmed') {
        whatsappService.sendBookingConfirmation(populatedBooking).catch(err => console.error('WhatsApp trigger failed:', err));
      }

      // 3. Partner Notifications
      if (property && property.partnerId) {
        const isNewBooking = !req.body.bookingId;

        // Push
        notificationService.sendToPartner(property.partnerId, {
          title: isNewBooking ? 'New Booking Alert!' : 'Payment Confirmed',
          body: isNewBooking ? `New booking for ${populatedBooking.guests.adults} Guests. Check App.` : `Payment for Booking #${populatedBooking.bookingId} marked as received.`
        }, { type: isNewBooking ? 'new_booking' : 'payment_confirmed', bookingId: populatedBooking._id }).catch(err => console.error('Partner Push failed:', err));

        // Fetch partner user to get phone and email
        const PartnerModel = mongoose.model('Partner');
        const partnerUser = await PartnerModel.findById(property.partnerId);

        if (partnerUser) {
          // SMS
          if (partnerUser.phone) {
            smsService.sendSMS(partnerUser.phone, isNewBooking ? `New Booking Alert! Booking #${populatedBooking.bookingId} at ${property.name}. Check App for details.` : `Payment Received! Booking #${populatedBooking.bookingId} payment confirmed.`)
              .catch(err => console.error('Partner SMS failed:', err));
          }

          // Email
          if (partnerUser.email) {
            if (isNewBooking) {
              emailService.sendPartnerNewBookingEmail(partnerUser, user, populatedBooking).catch(e => console.error(e));
            } else {
              emailService.sendPartnerBookingStatusUpdateEmail(partnerUser, populatedBooking, 'Payment Received Online').catch(e => console.error(e));
            }
          }
        }
      }
    } catch (notifErr) {
      console.error('Notification Trigger Custom Error:', notifErr);
    }

    // REFERRAL: Trigger Referral Reward
    if (populatedBooking.userId) {
      // userId might be an object or ID depending on population. Since we used populate('userId', 'name...'), it is an object.
      const uId = populatedBooking.userId._id || populatedBooking.userId;
      referralService.processBookingCompletion(uId, populatedBooking._id).catch(e => console.error('Referral Trigger Error (Online):', e));
    }

    res.json({
      success: true,
      message: 'Payment verified successfully',
      booking: populatedBooking
    });
  } catch (error) {
    console.error('Verify Payment Error:', error);
    res.status(500).json({ message: 'Payment verification failed', error: error.message });
  }
};

/**
 * @desc    Handle Razorpay webhook
 * @route   POST /api/payments/webhook
 * @access  Public (Razorpay)
 */
export const handleWebhook = async (req, res) => {
  try {
    // Razorpay signs webhooks with the webhook secret set in its dashboard,
    // which is separate from the API key secret.
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || PaymentConfig.razorpayKeySecret;
    const signature = String(req.headers['x-razorpay-signature'] || '');
    if (!secret) {
      return res.status(503).json({ message: 'Webhook not configured' });
    }

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    const signatureValid = signature.length === expectedSignature.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
    if (!signatureValid) {
      return res.status(400).json({ message: 'Invalid webhook signature' });
    }

    const event = req.body.event;
    const payload = req.body.payload;

    console.log(`📨 Webhook received: ${event}`);

    // Handle different events
    switch (event) {
      case 'payment.captured':
        // Payment successful
        console.log('Payment captured:', payload.payment.entity.id);
        break;

      case 'payment.failed':
        // Payment failed
        console.log('Payment failed:', payload.payment.entity.id);
        break;

      case 'order.paid':
        // Order paid
        console.log('Order paid:', payload.order.entity.id);
        break;

      default:
        console.log('Unhandled event:', event);
    }

    res.json({ status: 'ok' });

  } catch (error) {
    console.error('Webhook Error:', error);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
};

/**
 * @desc    Get payment details
 * @route   GET /api/payments/:paymentId
 * @access  Private
 */
export const getPaymentDetails = async (req, res) => {
  try {
    const { paymentId } = req.params;

    const payment = await razorpay.payments.fetch(paymentId);

    res.json({
      success: true,
      payment
    });

  } catch (error) {
    console.error('Get Payment Details Error:', error);
    res.status(500).json({ message: 'Failed to fetch payment details' });
  }
};

/**
 * @desc    Process refund
 * @route   POST /api/payments/refund/:bookingId
 * @access  Private
 */
export const processRefund = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { amount, reason } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.paymentStatus !== 'paid') return res.status(400).json({ message: 'Booking not paid' });
    const refundAmount = Math.round((amount || booking.totalAmount) * 100);
    const paymentId = booking.paymentId;
    if (!paymentId) return res.status(400).json({ message: 'Payment ID not found on booking' });
    const refund = await razorpay.payments.refund(paymentId, {
      amount: refundAmount,
      notes: { reason, bookingId: booking._id.toString() }
    });
    booking.paymentStatus = 'refunded';
    booking.bookingStatus = 'cancelled';
    booking.cancellationReason = reason;
    booking.cancelledAt = new Date();
    await booking.save();

    await AvailabilityLedger.deleteMany({
      source: 'platform',
      referenceId: booking._id
    });
    res.json({
      success: true,
      message: 'Refund processed successfully',
      refund: {
        id: refund.id,
        amount: refund.amount / 100,
        status: refund.status
      }
    });
  } catch (error) {
    console.error('Process Refund Error:', error);
    res.status(500).json({ message: 'Refund processing failed', error: error.message });
  }
};



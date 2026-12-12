import User from '../../user/models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import smsService from '../../../utils/smsService.js';

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET);
};

export const registerVendor = async (req, res) => {
  try {
    const { name, email, phone, password, category } = req.body;

    if (!name || !email || !phone || !category) {
      return res.status(400).json({ message: 'All fields (Name, Email, Phone, Category) are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);

    // Find any existing user with matching email or phone
    let user = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { phone: String(phone).trim() },
        { phone: cleanPhone },
        { phone: `+91${cleanPhone}` },
        { phone: `91${cleanPhone}` }
      ]
    });

    if (user) {
      // This endpoint is public, and it used to "upgrade" whichever account
      // owned the email or phone and return a token for it -- anyone could sign
      // in as any customer or vendor knowing only their phone number. Only a
      // caller already signed in as that same account may upgrade it.
      const callerId = String(req.user?._id || req.user?.id || '');
      if (!callerId || callerId !== String(user._id)) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email or phone already exists. Please log in instead.'
        });
      }
      user.name = name || user.name;
      user.email = normalizedEmail;
      user.phone = phone;
      user.role = 'vendor';
      user.category = category;
      user.partnerApprovalStatus = 'pending';
      await user.save();
    } else {
      const rawPassword = password || crypto.randomBytes(18).toString('base64url');
      const hashedPassword = await bcrypt.hash(rawPassword, 10);

      user = await User.create({
        name,
        email: normalizedEmail,
        phone,
        password: hashedPassword,
        role: 'vendor',
        category,
        partnerApprovalStatus: 'pending',
        isVerified: false
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      success: true,
      message: 'Vendor registration successful! Pending admin approval.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        category: user.category,
        partnerApprovalStatus: user.partnerApprovalStatus,
        hasActiveSubscription: user.hasActiveSubscription || false,
        leadsRemaining: user.leadsRemaining || 0,
        subscriptionExpiryDate: user.subscriptionExpiryDate || null
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const sendVendorOtp = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }

    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    const user = await User.findOne({
      role: 'vendor',
      $or: [
        { phone: String(phone).trim() },
        { phone: cleanPhone },
        { phone: `+91${cleanPhone}` },
        { phone: `91${cleanPhone}` }
      ]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'No registered vendor found with this phone number' });
    }

    // Check Approval Status
    if (user.partnerApprovalStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        message: user.partnerApprovalStatus === 'rejected' 
          ? 'Your application has been rejected. Please contact support.' 
          : 'Your account is pending admin approval. You will be able to login once approved.',
        partnerApprovalStatus: user.partnerApprovalStatus
      });
    }

    // Generate 6-digit OTP
    const useDefaultOtp = ['1', 'true', 'yes', 'on'].includes(String(process.env.USE_DEFAULT_OTP || '').trim().toLowerCase());
    const isDev = process.env.NODE_ENV !== 'production';
    // The two hardcoded numbers used to receive a fixed OTP in every
    // environment, which is a standing way into those accounts. They are now
    // confined to non-production; USE_DEFAULT_OTP stays as an explicit opt-in.
    const otp = (useDefaultOtp || (isDev && (cleanPhone === '6268423925' || cleanPhone === '9999999999'))) 
      ? '123456' 
      : String(Math.floor(100000 + Math.random() * 900000));

    user.otp = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 mins expiry
    user.otpAttempts = 0;
    await user.save();

    // Send SMS
    try {
      await smsService.sendOTP(user.phone, otp, 'login');
    } catch (smsErr) {
      console.error('Failed to send SMS:', smsErr);
    }

    res.status(200).json({
      success: true,
      message: 'OTP sent successfully to your registered mobile number',
      debugOtp: (isDev || useDefaultOtp) ? otp : undefined
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const loginVendor = async (req, res) => {
  try {
    const { phone, otp, email, password } = req.body;

    // 1. OTP-based Login
    if (phone && otp) {
      const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
      const user = await User.findOne({
        role: 'vendor',
        $or: [
          { phone: String(phone).trim() },
          { phone: cleanPhone },
          { phone: `+91${cleanPhone}` },
          { phone: `91${cleanPhone}` }
        ]
      }).select('+otp +otpExpires +otpAttempts');

      if (!user) {
        return res.status(401).json({ success: false, message: 'Vendor not found with this phone number' });
      }

      // Check Approval Status
      if (user.partnerApprovalStatus !== 'approved') {
        return res.status(403).json({
          success: false,
          message: user.partnerApprovalStatus === 'rejected' 
            ? 'Your application has been rejected. Please contact support.' 
            : 'Your account is pending admin approval. You will be able to login once approved.',
          partnerApprovalStatus: user.partnerApprovalStatus
        });
      }

      // Verify OTP. Guesses were unlimited, so a vendor account could be
      // brute-forced; after 5 wrong codes the OTP is discarded (same cap as the
      // hotel login) and a new one must be requested.
      const MAX_OTP_ATTEMPTS = 5;
      if (!user.otp || user.otp !== String(otp).trim()) {
        if (user.otp) {
          user.otpAttempts = Number(user.otpAttempts || 0) + 1;
          if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
            user.otp = undefined;
            user.otpExpires = undefined;
            user.otpAttempts = 0;
            await user.save();
            return res.status(400).json({ success: false, message: 'Too many wrong attempts. Please request a new OTP.' });
          }
          await user.save();
          const left = MAX_OTP_ATTEMPTS - user.otpAttempts;
          return res.status(400).json({ success: false, message: `Invalid OTP. ${left} attempt${left === 1 ? '' : 's'} left.` });
        }
        return res.status(400).json({ success: false, message: 'Invalid OTP' });
      }

      if (!user.otpExpires || new Date() > new Date(user.otpExpires)) {
        return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
      }

      // Clear OTP
      user.otp = undefined;
      user.otpExpires = undefined;
      user.otpAttempts = 0;
      await user.save();

      const token = generateToken(user._id, user.role);

      return res.status(200).json({
        success: true,
        message: 'Vendor login successful',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          category: user.category,
          partnerApprovalStatus: user.partnerApprovalStatus,
          hasActiveSubscription: user.hasActiveSubscription || false,
          leadsRemaining: user.leadsRemaining || 0,
          subscriptionExpiryDate: user.subscriptionExpiryDate || null
        }
      });
    }

    // 2. Password-based Legacy Fallback
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Phone and OTP are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail, role: 'vendor' });
    
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid vendor credentials' });
    }

    // Check Approval Status
    if (user.partnerApprovalStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        message: user.partnerApprovalStatus === 'rejected' 
          ? 'Your application has been rejected. Please contact support.' 
          : 'Your account is pending admin approval. You will be able to login once approved.',
        partnerApprovalStatus: user.partnerApprovalStatus
      });
    }

    const isMatched = await bcrypt.compare(password, user.password);
    if (!isMatched) {
      return res.status(401).json({ success: false, message: 'Invalid vendor credentials' });
    }

    // Vendors created by the public application form were given the password
    // "<phone>_vendor", which anyone who knows their email and phone can type.
    // Refuse it and send them to OTP login instead.
    if (user.phone && password === `${String(user.phone).trim()}_vendor`) {
      return res.status(403).json({
        success: false,
        message: 'For your security, please log in with OTP and then set a new password.'
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: 'Vendor login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        category: user.category,
        partnerApprovalStatus: user.partnerApprovalStatus,
        hasActiveSubscription: user.hasActiveSubscription || false,
        leadsRemaining: user.leadsRemaining || 0,
        subscriptionExpiryDate: user.subscriptionExpiryDate || null
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect current password' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    res.status(200).json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current logged-in vendor's fresh profile data
// @route   GET /api/wedding/vendor/me
// @access  Private (Vendor)
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        category: user.category,
        partnerApprovalStatus: user.partnerApprovalStatus,
        hasActiveSubscription: user.hasActiveSubscription || false,
        leadsRemaining: user.leadsRemaining || 0,
        subscriptionExpiryDate: user.subscriptionExpiryDate || null,
        subscriptionPlanId: user.subscriptionPlanId || null
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

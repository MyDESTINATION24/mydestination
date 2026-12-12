import User from '../models/User.js';
import Partner from '../../partner/models/Partner.js';
import Admin from '../../admin/models/Admin.js';
import bcrypt from 'bcryptjs';
import { assignPushTokenToEntity } from '../../taxi/services/pushTokenService.js';
import { verifyPhoneChange } from '../../auth/controllers/authController.js';

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      // Backfill the public ID for accounts created before the field existed
      if (!user.publicId) await user.save();

      res.json({
        _id: user._id,
        publicId: user.publicId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isPartner: user.isPartner,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
        partnerSince: user.partnerSince
      });
    } else {
      // Check if it's a partner
      const partner = await Partner.findById(req.user._id);
      if (partner) {
        res.json({
          _id: partner._id,
          name: partner.name,
          email: partner.email,
          phone: partner.phone,
          role: partner.role,
          isPartner: partner.isPartner,
          partnerApprovalStatus: partner.partnerApprovalStatus,
          profileImage: partner.profileImage,
          createdAt: partner.createdAt,
          partnerSince: partner.partnerSince,
          address: partner.address,
          aadhaarNumber: partner.aadhaarNumber,
          panNumber: partner.panNumber
        });
      } else {
        res.status(404).json({ message: 'User not found' });
      }
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
export const updateUserProfile = async (req, res) => {
  try {
    let user = await User.findById(req.user._id);
    let isPartner = false;

    if (!user) {
      user = await Partner.findById(req.user._id);
      isPartner = true;
    }

    if (user) {
      user.name = req.body.name || user.name;
      if (req.body.email) user.email = req.body.email;
      if (req.body.phone && req.body.phone !== user.phone) {
        // Same rule as /auth/update-profile: a new number has to be proven with
        // an OTP sent to it, and cannot belong to another account.
        const phone = req.body.phone;
        if (typeof phone !== 'string' || !/^\d{10}$/.test(phone)) {
          return res.status(400).json({ message: 'Valid 10-digit phone number is required' });
        }
        const Model = isPartner ? Partner : User;
        if (await Model.exists({ phone, _id: { $ne: user._id } })) {
          return res.status(409).json({ message: 'Phone number already in use' });
        }
        const phoneCheck = await verifyPhoneChange(user, phone, req.body.phoneOtp);
        if (!phoneCheck.ok) {
          return res.status(phoneCheck.status).json({ message: phoneCheck.message, requiresPhoneOtp: true });
        }
        user.phone = phone;
      }

      // Passwords are not changed here: this accepted a new password with no
      // current-password check, so anyone holding a token could set one. No
      // screen sends it; vendors use PATCH /wedding/vendor/password.

      if (req.body.profileImage !== undefined) user.profileImage = req.body.profileImage;
      if (req.body.profileImagePublicId !== undefined) user.profileImagePublicId = req.body.profileImagePublicId;

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
        isPartner: isPartner ? updatedUser.isPartner : user.isPartner,
        profileImage: updatedUser.profileImage,
        createdAt: updatedUser.createdAt,
        partnerSince: updatedUser.partnerSince,
        token: req.headers.authorization.split(' ')[1] // Keep existing token
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Get user's saved hotels
 * @route   GET /api/users/saved-hotels
 * @access  Private
 */
export const getSavedHotels = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'savedHotels',
      select: 'propertyName address coverImage avgRating totalReviews minPrice propertyType status isLive',
      match: { status: 'approved' } // Only return approved hotels
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get minimum prices for these properties
    const savedHotelIds = user.savedHotels.map(h => h._id);
    const RoomType = (await import('../../hotel/models/RoomType.js')).default;

    const priceMap = await RoomType.aggregate([
      { $match: { propertyId: { $in: savedHotelIds }, isActive: true } },
      { $group: { _id: '$propertyId', minPrice: { $min: '$pricePerNight' } } }
    ]);

    const prices = {};
    priceMap.forEach(p => {
      prices[p._id.toString()] = p.minPrice;
    });

    // Format the response to match PropertyCard expectations
    const savedHotels = user.savedHotels.map(hotel => ({
      _id: hotel._id,
      propertyName: hotel.propertyName,
      address: hotel.address, // Pass full address object
      coverImage: hotel.coverImage,
      propertyType: hotel.propertyType,
      avgRating: hotel.avgRating,
      totalReviews: hotel.totalReviews,
      minPrice: prices[hotel._id.toString()] || hotel.minPrice || 0,
      status: hotel.status
    }));

    res.json({
      success: true,
      savedHotels
    });

  } catch (error) {
    console.error('Get Saved Hotels Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Toggle Saved Hotel (Wishlist)
 * @route   POST /api/users/saved-hotels/:id
 * @access  Private
 */
export const toggleSavedHotel = async (req, res) => {
  try {
    const hotelId = req.params.id;
    const user = await User.findById(req.user._id);

    // Check if hotel is already saved
    const isSaved = user.savedHotels.some(id => id.toString() === hotelId);

    if (isSaved) {
      // Remove
      user.savedHotels = user.savedHotels.filter(id => id.toString() !== hotelId);
    } else {
      // Add
      user.savedHotels.push(hotelId);
    }

    await user.save();

    res.json({
      success: true,
      message: isSaved ? 'Removed from saved' : 'Added to saved',
      savedHotels: user.savedHotels
    });

  } catch (error) {
    console.error('Toggle Saved Hotel Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update FCM Token
// @desc    Update FCM Token (Universal for User, Vendor, Admin, Partner)
// @route   POST /api/users/fcm-token
// @access  Private
export const updateFcmToken = async (req, res) => {
  try {
    const { platform } = req.body;
    // Driver app sends `token`, the web clients send `fcmToken`.
    const fcmToken = req.body.fcmToken || req.body.token;

    if (!fcmToken) {
      return res.status(400).json({ success: false, message: 'Please provide FCM token' });
    }

    // Taxi drivers store push tokens as fcmTokenMobile/fcmTokenWeb, which is what
    // dispatch reads. The fcmTokens.{app,web} shape below is hotel/wedding-only.
    if (req.auth?.role === 'driver') {
      const saved = assignPushTokenToEntity(req.user, { token: fcmToken, platform });
      await req.user.save();

      console.log(`[FCM Universal] driver ${req.user._id} ${saved.platform} token updated.`);

      return res.json({
        success: true,
        message: 'FCM token updated successfully',
        platform: saved.platform,
      });
    }

    const targetPlatform = platform === 'app' ? 'app' : 'web';
    const tokenField = `fcmTokens.${targetPlatform}`;

    // Select the correct Mongoose Model based on user role
    let TargetModel;
    if (req.user.role === 'admin' || req.user.role === 'superadmin') {
      TargetModel = Admin;
    } else if (req.user.role === 'partner') {
      TargetModel = Partner;
    } else {
      TargetModel = User; // Handles 'user', 'vendor', etc.
    }

    // 1. DEDUPLICATION: Clear this token from any OTHER document in the same collection
    await TargetModel.updateMany(
      { [tokenField]: fcmToken, _id: { $ne: req.user._id } },
      { $set: { [tokenField]: null } }
    );

    // 2. Update the token for the current user
    const userDoc = await TargetModel.findById(req.user._id);
    if (!userDoc) return res.status(404).json({ message: `${req.user.role || 'User'} not found` });

    if (!userDoc.fcmTokens) userDoc.fcmTokens = { app: null, web: null };
    userDoc.fcmTokens[targetPlatform] = fcmToken;
    await userDoc.save();

    console.log(`[FCM Universal] ${req.user.role || 'User'} ${userDoc._id} ${targetPlatform} token updated.`);

    res.json({
      success: true,
      message: `FCM token updated successfully for ${targetPlatform} platform`,
      data: { platform: targetPlatform, tokenUpdated: true, role: req.user.role }
    });

  } catch (error) {
    console.error('Update Universal FCM Token Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Forget this device's push token for the signed-in user (app logout).
 *          Clears it from both slots the API keeps on a user: fcmTokens.{app,web}
 *          (hotel/wedding) and fcmTokenMobile/fcmTokenWeb (taxi). Only fields that
 *          still hold this exact token are cleared.
 * @route   DELETE /api/users/fcm-token  { fcmToken }
 * @access  Private
 */
export const removeFcmToken = async (req, res) => {
  try {
    const fcmToken = String(req.body?.fcmToken || req.body?.token || '').trim();
    if (!fcmToken) {
      return res.status(400).json({ success: false, message: 'Please provide FCM token' });
    }
    if (req.user.role === 'admin' || req.user.role === 'superadmin' || req.user.role === 'partner' || req.auth?.role === 'driver') {
      return res.status(400).json({ success: false, message: 'Not supported for this account type' });
    }

    const id = req.user._id;
    const cleared = [];
    // Raw driver update: the taxi fields are not in the hotel User schema, and the
    // global strictQuery would drop them from the filter (clearing a token that
    // doesn't match). The filter must match this exact token.
    for (const field of ['fcmTokens.app', 'fcmTokens.web', 'fcmTokenMobile', 'fcmTokenWeb']) {
      const r = await User.collection.updateOne({ _id: id, [field]: fcmToken }, { $set: { [field]: null } });
      if (r.modifiedCount) cleared.push(field);
    }

    res.json({ success: true, message: 'Push token removed', data: { cleared } });
  } catch (error) {
    console.error('Remove FCM Token Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @desc    Get user notifications
 * @route   GET /api/users/notifications
 * @access  Private
 */
export const getNotifications = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const Notification = (await import('../models/Notification.js')).default;

    // Create filter for the current user
    const filter = {
      userId: req.user._id,
      userType: req.user.role === 'partner' ? 'partner' : 'user'
    };

    const notifications = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments(filter);
    const unreadCount = await Notification.countDocuments({ ...filter, isRead: false });

    res.json({
      success: true,
      notifications,
      meta: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        unreadCount
      }
    });

  } catch (error) {
    console.error('Get Notifications Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Initialize/Mark Notification as Read (optional, but requested implicitly functionality usually goes with this)
 * @route   PUT /api/users/notifications/:id/read
 * @access  Private
 */
export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const Notification = (await import('../models/Notification.js')).default;

    const notification = await Notification.findOne({
      _id: id,
      userId: req.user._id
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    notification.isRead = true;
    notification.readAt = Date.now();
    await notification.save();

    res.json({ success: true, message: 'Marked as read' });
  } catch (error) {
    console.error('Mark Read Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Delete Notifications (Single or Bulk)
 * @route   DELETE /api/users/notifications
 * @access  Private
 * @body    { ids: ["id1", "id2"] } or implicit query for single
 */
export const deleteNotifications = async (req, res) => {
  try {
    const { ids } = req.body;
    const Notification = (await import('../models/Notification.js')).default;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No notification IDs provided' });
    }

    const result = await Notification.deleteMany({
      _id: { $in: ids },
      userId: req.user._id
    }); // end deleteMany

    res.json({
      success: true,
      message: `Deleted ${result.deletedCount} notifications`,
      deletedCount: result.deletedCount
    });

  } catch (error) {
    console.error('Delete Notifications Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * @desc    Mark All Notifications as Read
 * @route   PUT /api/users/notifications/read-all
 * @access  Private
 */
export const markAllNotificationsRead = async (req, res) => {
  try {
    const Notification = (await import('../models/Notification.js')).default;

    const result = await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
      updatedCount: result.modifiedCount
    });

  } catch (error) {
    console.error('Mark All Read Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
/**
 * @desc    Delete user account (Soft Delete)
 * @route   DELETE /api/users/profile
 * @access  Private
 */
export const deleteUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isDeleted = true;
    user.fcmTokens = { app: null, web: null };
    await user.save();

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete User Account Error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};



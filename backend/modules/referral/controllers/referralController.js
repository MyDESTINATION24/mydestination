import referralService from '../../../services/referralService.js';
import ReferralProgram from '../models/ReferralProgram.js';
import ReferralCode from '../models/ReferralCode.js';
import ReferralTracking from '../models/ReferralTracking.js';
import Booking from '../../hotel/models/Booking.js';
import { resolveReferralCode } from '../../../services/referralRegistry.js';

const APPLY_WINDOW_DAYS = 7;

export const getMyReferral = async (req, res) => {
    try {
        const data = await referralService.getReferralStats(req.user._id);
        res.json({
            success: true,
            data
        });
    } catch (error) {
        console.error('Get My Referral Error:', error);
        res.status(500).json({ message: 'Failed to fetch referral data' });
    }
};

export const createReferralProgram = async (req, res) => {
    try {
        const program = await ReferralProgram.create(req.body);
        res.status(201).json({ success: true, program });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const getActiveProgram = async (req, res) => {
    try {
        const program = await ReferralProgram.findOne({ isActive: true });
        res.json({ success: true, program });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

export const generateCustomCode = async (req, res) => {
    try {
        const { code, userId, role } = req.body;
        // Admin only function
        const newCode = await ReferralCode.create({
            code: code.toUpperCase(),
            ownerId: userId, // ID of user receiving the code
            ownerType: role === 'partner' ? 'Partner' : 'User',
            isActive: true,
            isCustom: true
        });
        res.json({ success: true, code: newCode });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};


/**
 * POST /api/referrals/apply { referralCode }
 * Lets a customer who skipped the code at signup add it shortly after
 * (the app's "Enter referral code" box). Same rules as signup, plus: the
 * account must be new and have no paid or completed booking yet, so the
 * new-user reward can't be claimed by long-standing customers.
 */
export const applyReferralCode = async (req, res) => {
    try {
        const raw = String(req.body?.referralCode || '').trim().toUpperCase();
        if (!raw) return res.status(400).json({ success: false, message: 'Please enter a referral code' });

        const user = req.user;
        if (!user || user.role === 'partner') {
            return res.status(403).json({ success: false, message: 'Referral codes are for customer accounts' });
        }

        const already = await ReferralTracking.findOne({ referredUserId: user._id });
        if (already) return res.status(400).json({ success: false, message: 'A referral code is already applied to your account' });

        const resolved = await resolveReferralCode(raw);
        if (!resolved) return res.status(400).json({ success: false, message: 'Invalid referral code' });
        if (String(resolved.ownerId) === String(user._id)) {
            return res.status(400).json({ success: false, message: "You can't use your own referral code" });
        }

        const createdAt = user.createdAt ? new Date(user.createdAt) : null;
        if (createdAt && Date.now() - createdAt.getTime() > APPLY_WINDOW_DAYS * 86400000) {
            return res.status(400).json({ success: false, message: `Referral codes can only be added within ${APPLY_WINDOW_DAYS} days of signing up` });
        }
        const hasBooking = await Booking.exists({
            userId: user._id,
            $or: [{ paymentStatus: { $in: ['paid', 'partial'] } }, { bookingStatus: { $in: ['completed', 'checked_out', 'checked_in'] } }],
        });
        if (hasBooking) {
            return res.status(400).json({ success: false, message: 'Referral codes are only for new customers before their first booking' });
        }

        const ok = await referralService.processReferralSignup(user, raw);
        if (!ok) return res.status(400).json({ success: false, message: 'This referral code could not be applied' });

        const program = await ReferralProgram.findOne({ isActive: true }).sort({ createdAt: -1 }).lean();
        const reward = program?.rewardAmount;
        res.json({
            success: true,
            message: reward
                ? `Referral code applied! You'll both earn ₹${reward}${program.triggerType === 'first_booking' ? ' after your first booking' : ''}.`
                : 'Referral code applied!',
        });
    } catch (error) {
        console.error('Apply Referral Code Error:', error);
        res.status(500).json({ success: false, message: 'Failed to apply referral code' });
    }
};

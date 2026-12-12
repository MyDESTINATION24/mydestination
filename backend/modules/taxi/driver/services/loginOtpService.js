import crypto from 'node:crypto';
import { logOtpForDebug } from '../../../../utils/otpDebugLog.js';
import { ApiError } from '../../../../utils/ApiError.js';
import { env } from '../../../../config/env.js';
import { Owner } from '../../admin/models/Owner.js';
import { ServiceStore } from '../../admin/models/ServiceStore.js';
import { ServiceCenterStaff } from '../../admin/models/ServiceCenterStaff.js';
import { ServiceCenterStaffInvite } from '../../admin/models/ServiceCenterStaffInvite.js';
import { Driver } from '../models/Driver.js';
import { BusDriver } from '../models/BusDriver.js';
import { DriverLoginSession } from '../models/DriverLoginSession.js';
import { signAccessToken } from './authService.js';
import { issueRefreshToken } from '../../services/refreshTokenService.js';
import { sendOtpSms } from '../../services/smsService.js';

const LOGIN_OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const normalizePhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '').trim();
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
};

const buildPhoneCandidates = (phone) => {
  const normalizedPhone = normalizePhone(phone);
  const candidates = new Set();

  if (normalizedPhone) {
    candidates.add(normalizedPhone);
    candidates.add(`91${normalizedPhone}`);
    candidates.add(`+91${normalizedPhone}`);
  }

  return [...candidates];
};

const generateOtp = () => String(Math.floor(1000 + Math.random() * 9000));
const normalizeRole = (role) => {
  const normalized = String(role || 'driver').toLowerCase();
  if (normalized === 'owner') return 'owner';
  if (normalized === 'pooling') return 'pooling';
  if (
    normalized === 'service_center' ||
    normalized === 'service-center' ||
    normalized === 'servicecenter'
  ) {
    return 'service_center';
  }
  if (
    normalized === 'service_center_staff' ||
    normalized === 'service-center-staff' ||
    normalized === 'servicecenterstaff' ||
    normalized === 'center_staff'
  ) {
    return 'service_center_staff';
  }
  if (normalized === 'bus_driver' || normalized === 'bus-driver' || normalized === 'busdriver') {
    return 'bus_driver';
  }
  return 'driver';
};

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');
const getVisibleOtp = (otp) => (process.env.NODE_ENV !== 'production' ? String(otp) : null);
const isTruthy = (value) => ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());
const getStaticDriverOtpConfig = () => ({
  // No built-in fallback: when STATIC_OTP_PHONE/CODE were unset this used to
  // accept '0000' for a hardcoded number in production. A static test login
  // now exists only if both are explicitly configured.
  phone: env.sms?.staticOtpPhone ? normalizePhone(env.sms.staticOtpPhone) : '',
  otp: String(env.sms?.staticOtpCode || '').trim(),
});
const resolveDriverLoginOtpForPhone = (phone) => {
  const normalizedPhone = normalizePhone(phone);
  const staticOtpConfig = getStaticDriverOtpConfig();

  // A fixed OTP for one number is a permanent way into that account, so it is
  // confined to non-production. It used to apply in every environment.
  if (normalizedPhone === '6268455485' && process.env.NODE_ENV !== 'production') {
    return {
      otp: '0000',
      isStatic: true,
    };
  }

  if (staticOtpConfig.phone && staticOtpConfig.otp && normalizedPhone === staticOtpConfig.phone) {
    return {
      otp: staticOtpConfig.otp,
      isStatic: true,
    };
  }

  return {
    otp: generateOtp(),
    isStatic: false,
  };
};

const getSession = async (phone) => {
  const session = await DriverLoginSession.findOne({ phone: normalizePhone(phone) }).select('+otpHash');

  if (!session) {
    throw new ApiError(404, 'Login session not found');
  }

  if (session.expiresAt && new Date(session.expiresAt).getTime() < Date.now()) {
    await DriverLoginSession.deleteOne({ _id: session._id });
    throw new ApiError(410, 'Login session expired');
  }

  return session;
};

const publicSessionPayload = (session, debugOtp = null) => ({
  phone: session.phone,
  status: 'otp_sent',
  debugOtp,
});

const publicDriverPayload = (driver) => ({
  id: driver._id,
  name: driver.name,
  phone: driver.phone,
  email: driver.email,
  gender: driver.gender,
  vehicleType: driver.vehicleType,
  registerFor: driver.registerFor,
  vehicleNumber: driver.vehicleNumber,
  vehicleColor: driver.vehicleColor,
  city: driver.city,
  approve: driver.approve,
  status: driver.status,
  rating: driver.rating,
  isOnline: driver.isOnline,
  isOnRide: driver.isOnRide,
});

const publicOwnerPayload = (owner) => ({
  id: owner._id,
  name: owner.name || owner.company_name || '',
  company_name: owner.company_name || '',
  phone: owner.mobile || owner.phone || '',
  email: owner.email || '',
  city: owner.city || '',
  approve: owner.approve,
  status: owner.status,
});

const publicServiceCenterPayload = (center) => ({
  id: center._id,
  name: center.name || '',
  owner_name: center.owner_name || '',
  phone: center.owner_phone || '',
  address: center.address || '',
  status: center.status || 'active',
});

const publicServiceCenterStaffPayload = (staff) => ({
  id: staff._id,
  name: staff.name || '',
  phone: staff.phone || '',
  status: staff.status || 'active',
  serviceCenterId: staff.serviceCenterId ? String(staff.serviceCenterId) : '',
});

const publicBusDriverPayload = (driver) => ({
  id: driver._id,
  name: driver.name || '',
  phone: driver.phone || '',
  email: driver.email || '',
  approve: driver.approve,
  active: driver.active,
  status: driver.status || 'approved',
  assignedBusServiceId: driver.assignedBusServiceId ? String(driver.assignedBusServiceId) : '',
  operatorName: driver.operatorName || '',
  busName: driver.busName || '',
  serviceNumber: driver.serviceNumber || '',
  routeName: driver.routeName || '',
  originCity: driver.originCity || '',
  destinationCity: driver.destinationCity || '',
});

const isApprovedDriver = (driver) =>
  Boolean(driver) &&
  driver.approve !== false &&
  String(driver.status || '').toLowerCase() !== 'pending';

const isApprovedOwner = (owner) =>
  Boolean(owner) &&
  owner.active !== false &&
  (owner.approve === true || String(owner.status || '').toLowerCase() === 'approved');

const isApprovedBusDriver = (driver) =>
  Boolean(driver) &&
  driver.active !== false &&
  driver.approve !== false &&
  !['pending', 'blocked'].includes(String(driver.status || '').toLowerCase());

const isApprovedServiceCenter = (center) =>
  Boolean(center) &&
  center.active !== false &&
  String(center.status || '').toLowerCase() !== 'inactive';

const isApprovedServiceCenterStaff = (staff) =>
  Boolean(staff) &&
  staff.active !== false &&
  String(staff.status || '').toLowerCase() !== 'inactive';

export const startDriverLoginOtp = async ({ phone, role = 'driver' }) => {
  const normalizedPhone = normalizePhone(phone);
  const normalizedRole = normalizeRole(role);
  const phoneCandidates = buildPhoneCandidates(phone);

  if (!normalizedPhone || normalizedPhone.length !== 10) {
    throw new ApiError(400, 'A valid 10-digit mobile number is required');
  }

  const account =
    normalizedRole === 'owner'
      ? await Owner.findOne({
          $or: [{ mobile: { $in: phoneCandidates } }, { phone: { $in: phoneCandidates } }],
        })
      : normalizedRole === 'service_center'
        ? await ServiceStore.findOne({ owner_phone: { $in: phoneCandidates } })
      : normalizedRole === 'service_center_staff'
        ? await ServiceCenterStaff.findOne({ phone: { $in: phoneCandidates } })
      : normalizedRole === 'bus_driver'
        ? await BusDriver.findOne({ phone: { $in: phoneCandidates } })
        : await Driver.findOne({ phone: { $in: phoneCandidates } });

  // A staff member has no account until they redeem their invite. If their
  // centre has invited this number, let the OTP proceed -- the account is
  // created on verification, so only whoever controls the number can claim it.
  const pendingInvite =
    !account && normalizedRole === 'service_center_staff'
      ? await ServiceCenterStaffInvite.findOne({
          phone: { $in: phoneCandidates },
          redeemedAt: null,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        })
      : null;

  if (!account && !pendingInvite) {
    throw new ApiError(
      404,
      `${
        normalizedRole === 'owner'
          ? 'Owner'
          : normalizedRole === 'service_center'
            ? 'Service center'
          : normalizedRole === 'service_center_staff'
            ? 'Service center staff'
          : normalizedRole === 'bus_driver'
            ? 'Bus driver'
          : normalizedRole === 'pooling'
            ? 'Pooling driver'
            : 'Driver'
      } account not found`,
    );
  }

  if (normalizedRole === 'pooling') {
    const isPoolingDriver = account.registerFor === 'pooling' || (account.serviceCategories && account.serviceCategories.includes('pooling'));
    if (!isPoolingDriver) {
      throw new ApiError(400, 'This account is not registered for pooling services');
    }
  }

  // Allow login even if account is pending approval to show registration status
  // if (
  //   (normalizedRole === 'owner' && !isApprovedOwner(account)) ||
  //   (normalizedRole === 'service_center' && !isApprovedServiceCenter(account)) ||
  //   (normalizedRole === 'service_center_staff' && !isApprovedServiceCenterStaff(account)) ||
  //   (normalizedRole === 'driver' && !isApprovedDriver(account)) ||
  //   (normalizedRole === 'bus_driver' && !isApprovedBusDriver(account))
  // ) {
  //   throw new ApiError(
  //     403,
  //     `${
  //       normalizedRole === 'owner'
  //         ? 'Owner'
  //         : normalizedRole === 'service_center'
  //           ? 'Service center'
  //         : normalizedRole === 'service_center_staff'
  //           ? 'Service center staff'
  //         : normalizedRole === 'bus_driver'
  //           ? 'Bus driver'
  //           : 'Driver'
  //     } account is pending approval`,
  //   );
  // }

  const { otp, isStatic } = resolveDriverLoginOtpForPhone(normalizedPhone);
  logOtpForDebug(normalizedPhone, otp, 'taxi/driver/send-otp');
  const now = Date.now();

  const session = await DriverLoginSession.findOneAndUpdate(
    { phone: normalizedPhone },
    {
      phone: normalizedPhone,
      // driverId is required by the schema; for an invite there is no account
      // yet, so the invite stands in and pendingStaffInviteId is what the
      // verify step actually keys off.
      driverId: account?._id || pendingInvite._id,
      pendingStaffInviteId: account ? null : pendingInvite._id,
      accountRole: normalizedRole,
      otpHash: hashOtp(otp),
      // A newly issued code gets a fresh allowance -- otherwise earlier mistypes
      // carry over and lock someone out of a code they just asked for.
      otpAttempts: 0,
      otpExpiresAt: new Date(now + LOGIN_OTP_TTL_MS),
      verifiedAt: null,
      expiresAt: new Date(now + LOGIN_OTP_TTL_MS),
    },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );

  const smsDispatch = isStatic
    ? {
        mode: 'static',
        message: 'Static OTP enabled',
      }
    : await sendOtpSms({
        phone: normalizedPhone,
        otp,
        purpose: 'driver login OTP',
      });
  const debugOtp = getVisibleOtp(otp);

  if (debugOtp) {
    console.log(`[loginOtpService] OTP for ${normalizedPhone} = ${debugOtp} (${smsDispatch.mode})`);
  }

  return {
    message: smsDispatch.mode === 'live' ? 'OTP sent successfully' : 'OTP generated successfully',
    session: publicSessionPayload(session, debugOtp),
  };
};

export const verifyDriverLoginOtp = async ({ phone, otp }) => {
  const session = await getSession(phone);
  const normalizedRole = normalizeRole(session.accountRole);

  if (!otp || String(otp).trim().length !== 4) {
    throw new ApiError(400, 'A valid 4-digit OTP is required');
  }

  if (!session.otpExpiresAt || new Date(session.otpExpiresAt).getTime() < Date.now()) {
    throw new ApiError(410, 'OTP has expired');
  }

  // A 4-digit code is 9000 possibilities and the session lives for 10 minutes,
  // so without a cap it can simply be walked through. Burn the session once the
  // allowance is spent -- the caller has to request a fresh OTP.
  if (Number(session.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
    await DriverLoginSession.deleteOne({ _id: session._id });
    throw new ApiError(429, 'Too many incorrect attempts. Please request a new OTP.');
  }

  if (session.otpHash !== hashOtp(otp)) {
    session.otpAttempts = Number(session.otpAttempts || 0) + 1;
    await session.save();

    if (session.otpAttempts >= MAX_OTP_ATTEMPTS) {
      await DriverLoginSession.deleteOne({ _id: session._id });
      throw new ApiError(429, 'Too many incorrect attempts. Please request a new OTP.');
    }

    throw new ApiError(401, 'Invalid OTP');
  }

  // The OTP has just proven this number. If it came in against an invite, the
  // staff account is created now and bound to the centre that issued it -- the
  // centre chooses the employer, never the person signing up.
  if (session.pendingStaffInviteId) {
    const invite = await ServiceCenterStaffInvite.findOne({
      _id: session.pendingStaffInviteId,
      redeemedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!invite) {
      throw new ApiError(410, 'This staff invite is no longer valid. Ask your service center to send a new one.');
    }

    // Re-checked here, not just at invite time: an account could have been
    // created by any other route while the invite sat unredeemed.
    const alreadyStaff = await ServiceCenterStaff.findOne({ phone: invite.phone });

    if (alreadyStaff) {
      invite.redeemedAt = new Date();
      invite.redeemedStaffId = alreadyStaff._id;
      await invite.save();
    } else {
      const createdStaff = await ServiceCenterStaff.create({
        serviceCenterId: invite.serviceCenterId,
        name: invite.name,
        phone: invite.phone,
        active: true,
        status: 'active',
      });

      invite.redeemedAt = new Date();
      invite.redeemedStaffId = createdStaff._id;
      await invite.save();
    }

    session.pendingStaffInviteId = null;
    session.driverId = invite.redeemedStaffId;
    await session.save();
  }

  const account =
    normalizedRole === 'owner'
      ? await Owner.findById(session.driverId)
      : normalizedRole === 'service_center'
        ? await ServiceStore.findById(session.driverId)
      : normalizedRole === 'service_center_staff'
        ? await ServiceCenterStaff.findById(session.driverId)
      : normalizedRole === 'bus_driver'
        ? await BusDriver.findById(session.driverId)
        : await Driver.findById(session.driverId);

  if (!account) {
    throw new ApiError(
      404,
      `${
        normalizedRole === 'owner'
          ? 'Owner'
          : normalizedRole === 'service_center'
            ? 'Service center'
          : normalizedRole === 'service_center_staff'
            ? 'Service center staff'
          : normalizedRole === 'bus_driver'
            ? 'Bus driver'
            : 'Driver'
      } account not found`,
    );
  }

  // Allow verification even if account is pending approval
  // if (
  //   (normalizedRole === 'owner' && !isApprovedOwner(account)) ||
  //   (normalizedRole === 'service_center' && !isApprovedServiceCenter(account)) ||
  //   (normalizedRole === 'service_center_staff' && !isApprovedServiceCenterStaff(account)) ||
  //   (normalizedRole === 'driver' && !isApprovedDriver(account)) ||
  //   (normalizedRole === 'bus_driver' && !isApprovedBusDriver(account))
  // ) {
  //   throw new ApiError(
  //     403,
  //     `${
  //       normalizedRole === 'owner'
  //         ? 'Owner'
  //         : normalizedRole === 'service_center'
  //           ? 'Service center'
  //         : normalizedRole === 'service_center_staff'
  //           ? 'Service center staff'
  //         : normalizedRole === 'bus_driver'
  //           ? 'Bus driver'
  //           : 'Driver'
  //       } account is pending approval`,
  //     );
  //   }

  if (normalizedRole === 'bus_driver') {
    account.lastLoginAt = new Date();
    await account.save();
  }

  session.verifiedAt = new Date();
  session.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await session.save();
  await DriverLoginSession.deleteOne({ _id: session._id });

  return {
    message: 'OTP verified successfully',
    token: signAccessToken({ sub: String(account._id), role: normalizedRole }),
    // Paired refresh token: an expired access token renews silently rather
    // than signing the driver out, which used to happen on returning to the
    // app from elsewhere.
    refreshToken: await issueRefreshToken({ subjectId: String(account._id), role: normalizedRole }),
    driver:
      normalizedRole === 'owner'
        ? publicOwnerPayload(account)
        : normalizedRole === 'service_center'
          ? publicServiceCenterPayload(account)
          : normalizedRole === 'service_center_staff'
            ? publicServiceCenterStaffPayload(account)
        : normalizedRole === 'bus_driver'
          ? publicBusDriverPayload(account)
          : publicDriverPayload(account),
  };
};

import jwt from 'jsonwebtoken';
import Admin from '../modules/admin/models/Admin.js';

/**
 * View-only admin accounts (Admin.readOnly = true), e.g. the client's login.
 *
 * One gate in front of every /api route (hotel, taxi, wedding, CMS), so a route
 * added later is covered without having to remember it. The panels also show a
 * "view only" banner, but this is what actually stops a change.
 *
 * The flag is read from the database on each request, not trusted from the
 * token: switching an account to view-only applies to sessions already open.
 */
export const READ_ONLY_CODE = 'READ_ONLY_ADMIN';
const VIEW_ONLY_MESSAGE = 'This is a view-only login. Changes are not allowed.';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Signing in must work even if the browser still sends an old view-only token.
// These handlers ignore the Authorization header.
const SIGN_IN_PATH = /^\/(auth\/admin\/login|wedding\/admin\/login|(taxi|v1)\/admin\/login)\/?$/i;

// Reads that hand out payment, SMS, email and Firebase credentials. Someone who
// may only look must not walk away with keys that can move money. The map key is
// left out: the browser needs it to draw maps.
const SECRET_READ_PATH = /^\/(taxi|v1)\/admin\/integration-settings\/(?!map\/?$)/i;

const isAdminRole = (role) => /admin/i.test(String(role || ''));

const findReadOnly = async (id) => {
  const admin = await Admin.findById(id).select('readOnly').lean();
  return admin?.readOnly === true;
};

/** True when a verified token payload belongs to a view-only admin. */
export const isReadOnlyAdminPayload = async (payload, lookup = findReadOnly) => {
  if (!isAdminRole(payload?.role)) return false;
  const id = payload.sub || payload.id;
  return id ? lookup(String(id)) : false;
};

export const createReadOnlyAdminGuard = (lookup = findReadOnly) => async (req, res, next) => {
  const isRead = SAFE_METHODS.has(req.method);
  if (isRead && !SECRET_READ_PATH.test(req.path)) return next();
  if (!isRead && SIGN_IN_PATH.test(req.path)) return next();

  // Same parsing as the taxi middleware, which accepts any scheme word.
  const token = String(req.headers.authorization || '').split(' ')[1];
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(); // invalid or expired: the route's own auth reports it
  }

  try {
    if (!(await isReadOnlyAdminPayload(payload, lookup))) return next();
  } catch (error) {
    // Could not tell, so refuse rather than risk letting a change through.
    return next(error);
  }

  return res.status(403).json({
    success: false,
    code: READ_ONLY_CODE,
    message: isRead ? 'This is a view-only login. Keys and passwords are hidden.' : VIEW_ONLY_MESSAGE,
  });
};

export const readOnlyAdminGuard = createReadOnlyAdminGuard();

// Socket events a view-only admin may still send: they only subscribe to updates.
const VIEW_SOCKET_EVENTS = new Set(['client:health', 'chat:join', 'joinRide', 'ride:join', 'ride:rejoin-current']);

/** Per-socket filter: drops every event that is not a plain subscription. */
export const readOnlySocketFilter = (socket) => ([event, ...args], next) => {
  if (VIEW_SOCKET_EVENTS.has(event)) return next();
  const ack = args[args.length - 1];
  if (typeof ack === 'function') ack({ ok: false, code: READ_ONLY_CODE, message: VIEW_ONLY_MESSAGE });
  socket.emit('errorMessage', { code: READ_ONLY_CODE, message: VIEW_ONLY_MESSAGE });
};

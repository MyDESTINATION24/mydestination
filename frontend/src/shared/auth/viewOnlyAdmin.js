/**
 * View-only admin logins (backend: middlewares/readOnlyAdmin.js).
 *
 * The server is what refuses changes. This only lets the admin panels show it:
 * a badge, hidden edit/delete buttons, and a notice when a change was refused.
 */
export const VIEW_ONLY_REFUSED_EVENT = 'admin:view-only-refused';
const READ_ONLY_CODE = 'READ_ONLY_ADMIN';

const decode = (token) => {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
};

// The token each panel signs with, in the order its API client looks them up.
const tokenKeysFor = (path) => {
  if (path.startsWith('/wedding/admin')) return ['admin_token', 'adminToken'];
  if (path.startsWith('/taxi/admin')) return ['taxiAdminToken', 'adminToken'];
  if (path.startsWith('/admin') || path.startsWith('/cms-admin')) return ['cmsToken', 'adminToken', 'admin_token', 'taxiAdminToken'];
  return [];
};

export const isViewOnlyAdmin = (path = window.location.pathname) => {
  if (/\/login\/?$/.test(path)) return false;
  const key = tokenKeysFor(path).find((name) => localStorage.getItem(name));
  return key ? decode(localStorage.getItem(key))?.readOnly === true : false;
};

const announce = (url, body) => {
  // Background calls the panels make by themselves, not something the person did.
  if (/fcm-token|read-all/.test(String(url || ''))) return;
  if (String(body || '').includes(READ_ONLY_CODE)) window.dispatchEvent(new Event(VIEW_ONLY_REFUSED_EVENT));
};

let watching = false;
/** Panels call the API through axios and fetch in many places, so watch both here. */
export const watchRefusedChanges = () => {
  if (watching || typeof window === 'undefined') return;
  watching = true;

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.addEventListener('load', () => {
      if (this.status !== 403) return;
      try {
        announce(url, this.responseText);
      } catch {
        // binary response: nothing to read
      }
    });
    return open.call(this, method, url, ...rest);
  };

  const originalFetch = window.fetch;
  window.fetch = async (...args) => {
    const response = await originalFetch.apply(window, args);
    if (response.status === 403) {
      response.clone().text().then((body) => announce(response.url, body)).catch(() => {});
    }
    return response;
  };
};

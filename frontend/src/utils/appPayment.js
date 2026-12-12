import { useEffect, useState } from 'react';
import apiService from '../services/apiService';

/**
 * Payments from inside the Android app.
 *
 * The app is a WebView. PhonePe's checkout hands off to UPI apps with
 * intent:// links the installed app cannot open correctly, so the payment
 * failed with PhonePe's "Something went wrong". Inside the app we therefore
 * open the checkout in Chrome (googlechrome:// link, which the app passes to
 * Android). When the customer switches back, the app loads the page PhonePe
 * returns to, which runs the usual payment check (the PhonePe webhook also
 * credits the payment on its own).
 */

const PENDING_KEY = 'md_pending_app_payment';
const PENDING_MAX_AGE_MS = 2 * 60 * 60 * 1000;

export const isInsideApp = () =>
  typeof window !== 'undefined' && typeof window.flutter_inappwebview !== 'undefined';

const readPending = () => {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
  } catch {
    return null;
  }
};
const savePending = (value) => localStorage.setItem(PENDING_KEY, JSON.stringify(value));
const clearPending = () => localStorage.removeItem(PENDING_KEY);

// Only ever navigate within this site.
const toLocalPath = (url) => {
  try {
    const parsed = new URL(url, window.location.origin);
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
};

/** Send the customer to a PhonePe checkout URL. */
export async function openPaymentPage(checkoutUrl) {
  if (!checkoutUrl) return;
  if (!isInsideApp()) {
    window.location.assign(checkoutUrl);
    return;
  }

  let returnPath = null;
  try {
    const res = await apiService.post('/payments/return-url', { checkoutUrl });
    if (res?.data?.returnUrl) returnPath = toLocalPath(res.data.returnUrl);
  } catch {
    // Fall back to reloading the current page on return.
  }

  savePending({
    returnPath: returnPath || `${window.location.pathname}${window.location.search}`,
    at: Date.now(),
    leftApp: false,
  });

  // Ask for Chrome by name. A plain https link (or an intent fallback) is given
  // to whichever app claims it, and on some phones that was Bajaj Finserv
  // instead of a browser. Only Chrome answers googlechrome:// links; the app
  // hands any non-web scheme to Android.
  window.location.href = `googlechrome://navigate?url=${encodeURIComponent(checkoutUrl)}`;

  // No Chrome on the phone: the app stays in front. Pay inside the app then,
  // which still works for cards, net banking and UPI ID.
  setTimeout(() => {
    const pending = readPending();
    if (document.visibilityState === 'visible' && pending && !pending.leftApp) {
      clearPending();
      window.location.assign(checkoutUrl);
    }
  }, 2500);
}

/** Mounted once: when the customer comes back to the app, finish the payment. */
export function useAppPaymentResume() {
  useEffect(() => {
    if (!isInsideApp()) return undefined;

    const finish = () => {
      const pending = readPending();
      if (!pending) return;
      clearPending();
      if (Date.now() - pending.at > PENDING_MAX_AGE_MS) return;
      const target = toLocalPath(pending.returnPath);
      if (!target) return;
      if (`${window.location.pathname}${window.location.search}` === target) {
        window.location.reload();
      } else {
        window.location.assign(target);
      }
    };

    // The app may have been closed while the browser was open.
    const startup = readPending();
    if (startup && Date.now() - startup.at > 5000) finish();

    const onVisibility = () => {
      const pending = readPending();
      if (!pending) return;
      if (document.visibilityState === 'hidden') {
        savePending({ ...pending, leftApp: true });
      } else if (pending.leftApp) {
        finish();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
}

const RETURN_PARAMS = ['phonepe_wallet_txn', 'phonepe_txn', 'phonepe_txn_id'];
const AUTH_KEYS = ['token', 'userToken', 'driverToken', 'partner_token', 'vendor_token', 'adminToken', 'admin_token'];

/**
 * In the phone's browser, PhonePe returns to our page, where the customer is
 * usually not logged in (the login lives in the app). Say so instead of
 * showing a login or an error.
 */
export function useShowBackToAppNotice() {
  const [show] = useState(() => {
    if (typeof window === 'undefined' || isInsideApp()) return false;
    if (!/Android/i.test(navigator.userAgent)) return false;
    const params = new URLSearchParams(window.location.search);
    const isReturn = RETURN_PARAMS.some((key) => params.has(key))
      || /\/payment\/status/.test(window.location.pathname);
    if (!isReturn) return false;
    return !AUTH_KEYS.some((key) => localStorage.getItem(key));
  });
  return show;
}

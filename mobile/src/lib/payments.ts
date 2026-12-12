import * as WebBrowser from 'expo-web-browser';
import { api, errorMessage, taxiApi } from './api';
import { KEYS, storage } from './storage';

/**
 * PhonePe from the native app.
 *
 * The checkout opens in a Chrome Custom Tab (UPI apps open from there). For
 * app requests the API makes PhonePe return to mydestination.in/app-return,
 * which forwards to mydestination://payment-return?to=<original return page>.
 * The payment-return screen then runs the check for that kind of payment.
 * If the customer closes the tab instead, we run the same check here.
 */

export type PaymentKind =
  | 'wallet'
  | 'hotel_booking'
  | 'wedding_booking'
  | 'wedding_subscription'
  | 'taxi_wallet'
  | 'taxi_airways'
  | 'taxi_tours'
  | 'taxi_generic';

export type PendingPayment = {
  kind: PaymentKind;
  orderId?: string;
  bookingId?: string;
  amount?: number;
  /** Where to go after a successful check. */
  successRoute?: string;
  /** Free-form data a verifier needs (e.g. taxi draft ids). */
  extra?: Record<string, any>;
  checkoutUrl: string;
  at: number;
};

export type PaymentResult = { ok: boolean; pending?: boolean; title: string; message: string; route?: string };

const PENDING_KEY = 'md_pending_payment';
export const RETURN_URL = 'mydestination://payment-return';

export const savePending = (p: PendingPayment) => storage.setJSON(PENDING_KEY, p);
export const readPending = () => storage.getJSON<PendingPayment>(PENDING_KEY);
export const clearPending = () => storage.remove(PENDING_KEY);

const paramsOf = (url?: string | null): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!url) return out;
  const q = url.split('?')[1] || '';
  q.split('&').forEach((kv) => {
    if (!kv) return;
    const [k, v = ''] = kv.split('=');
    try {
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch {
      out[k] = v;
    }
  });
  return out;
};

const pathOf = (url?: string | null) => {
  if (!url) return '';
  const m = url.match(/^https?:\/\/[^/]+(\/[^?#]*)?/i);
  return (m ? m[1] : url.split('?')[0]) || '/';
};

/** Run the check for a payment. `returnTo` is the page PhonePe returned to (if known). */
export async function verifyPayment(pending: PendingPayment, returnTo?: string | null): Promise<PaymentResult> {
  const q = paramsOf(returnTo);
  try {
    switch (pending.kind) {
      case 'wallet': {
        const txn = q.phonepe_wallet_txn || pending.orderId;
        if (!txn) throw { message: 'Missing payment reference' };
        const res = await api.post('/wallet/verify-add-money', { phonepe_txn_id: txn, amount: q.amount || pending.amount, viewAs: q.viewAs || 'user' }).then((r) => r.data);
        return res?.success
          ? { ok: true, title: 'Money added', message: res.message || 'Your wallet has been topped up.', route: pending.successRoute || '/(tabs)/wallet' }
          : { ok: false, title: 'Payment not completed', message: res?.message || 'We could not confirm this payment.' };
      }
      case 'hotel_booking': {
        const txn = q.phonepe_txn || pending.orderId;
        const bookingId = q.bookingId || pending.bookingId;
        const res = await api.post('/payments/verify', { phonepe_txn_id: txn, bookingId }).then((r) => r.data);
        const id = res?.booking?._id || bookingId;
        return res?.success
          ? { ok: true, title: 'Booking confirmed', message: 'Payment received. Your stay is booked.', route: `/bookings/${id}` }
          : { ok: false, title: 'Payment not completed', message: res?.message || 'We could not confirm this payment.', route: bookingId ? `/bookings/${bookingId}` : undefined };
      }
      case 'wedding_booking':
      case 'wedding_subscription': {
        if (!pending.orderId) throw { message: 'Missing payment reference' };
        const res = await api.get(`/wedding/payment/status/${pending.orderId}`).then((r) => r.data);
        const state = String(res?.data?.state || res?.state || res?.status || '').toUpperCase();
        if (res?.success && /(COMPLETED|SUCCESS|PAID)/.test(state || 'COMPLETED')) {
          return { ok: true, title: 'Payment successful', message: res?.message || 'Your payment is complete.', route: pending.successRoute || '/wedding/my-enquiries' };
        }
        if (/PENDING/.test(state)) return { ok: false, pending: true, title: 'Payment pending', message: 'PhonePe is still processing this payment. We will update you shortly.' };
        return { ok: false, title: 'Payment not completed', message: res?.message || 'We could not confirm this payment.' };
      }
      case 'taxi_wallet': {
        const txn = q.phonepe_txn || pending.orderId;
        const res = await taxiApi.get(`/users/wallet/phonepe/status/${encodeURIComponent(String(txn))}`).then((r) => r.data);
        const ok = res?.success !== false && /(success|completed|credited|paid)/i.test(JSON.stringify(res?.data || res || {}));
        return ok
          ? { ok: true, title: 'Money added', message: 'Your cab wallet has been topped up.', route: pending.successRoute || '/taxi/wallet' }
          : { ok: false, title: 'Payment not completed', message: res?.message || 'We could not confirm this payment.' };
      }
      case 'taxi_airways':
      case 'taxi_tours':
      case 'taxi_generic': {
        const verify = pending.extra?.verify as { path: string; body?: Record<string, any>; method?: 'get' | 'post' } | undefined;
        if (!verify) return { ok: true, pending: true, title: 'Payment submitted', message: 'We are confirming your payment.', route: pending.successRoute };
        const txn = q.phonepe_txn || pending.orderId;
        const body = { ...(verify.body || {}), merchantTransactionId: txn, phonepe_txn: txn };
        const res = verify.method === 'get' ? await taxiApi.get(verify.path).then((r) => r.data) : await taxiApi.post(verify.path, body).then((r) => r.data);
        const d = res?.data || res;
        const st = String(d?.status || '').toLowerCase();
        if (st === 'pending') return { ok: false, pending: true, title: 'Payment processing', message: 'Payment is still processing. Check My bookings shortly.' };
        if (st === 'failed' || res?.success === false) return { ok: false, title: 'Payment not completed', message: res?.message || 'Payment was not completed.' };
        const id = String(d?.id || d?._id || d?.booking?.id || d?.booking?._id || '');
        return { ok: true, title: 'Booked and paid', message: res?.message || 'Payment received. Your booking is confirmed.', route: pending.successRoute?.replace(':id', id) };
      }
    }
  } catch (e) {
    return { ok: false, title: 'Could not confirm payment', message: errorMessage(e, 'Please check again in a moment.') };
  }
  return { ok: false, title: 'Unknown payment', message: 'Please check your bookings and wallet.' };
}

let sessionOpen = false;
export const isPaymentSessionOpen = () => sessionOpen;

/**
 * Open a PhonePe checkout. Resolves after the customer comes back.
 * When PhonePe hands control back through mydestination://payment-return the
 * payment-return screen does the check; otherwise (tab closed) we do it here.
 */
export async function payWithPhonePe(checkoutUrl: string, pending: Omit<PendingPayment, 'checkoutUrl' | 'at'>): Promise<PaymentResult | null> {
  const record: PendingPayment = { ...pending, checkoutUrl, at: Date.now() };
  await savePending(record);
  sessionOpen = true;
  try {
    const result = await WebBrowser.openAuthSessionAsync(checkoutUrl, RETURN_URL, { showInRecents: true });
    if (result.type === 'success') {
      // The payment-return route handles it (it receives the same link).
      return null;
    }
    // Closed without the redirect: look up where PhonePe would have returned and check anyway.
    let returnTo: string | null = null;
    try {
      const r = await api.post('/payments/return-url', { checkoutUrl }).then((x) => x.data);
      returnTo = r?.returnUrl || null;
    } catch {
      // fall back to the stored references
    }
    const outcome = await verifyPayment(record, returnTo);
    if (outcome.ok) await clearPending();
    return outcome;
  } finally {
    sessionOpen = false;
  }
}

/** Show the outcome of a check that payWithPhonePe ran itself. */
export const showPaymentOutcome = (outcome: PaymentResult | null) => {
  if (!outcome) return;
  // Lazy import keeps this module usable outside React.
  const { router } = require('expo-router');
  router.push({
    pathname: '/payment-return',
    params: { state: outcome.ok ? 'ok' : outcome.pending ? 'pending' : 'failed', title: outcome.title, message: outcome.message, route: outcome.route || '' },
  });
};

export { pathOf, paramsOf };
export const PAYMENT_KEYS = { PENDING_KEY, KEYS };

import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { req } from './api';
import { KEYS, storage } from './storage';

/**
 * PhonePe checkout, opened in the in-app browser. The server applies an order
 * (plan or wallet credit) when its status is checked, so after the browser
 * closes the app always asks GET /wedding/payment/status/:orderId.
 */
export type PayKind = 'subscription' | 'wallet';
type Checkout = { url?: string; orderId?: string; message?: string };

const open = async (kind: PayKind, res: Checkout) => {
  if (!res?.url || !res.orderId) throw new Error(res?.message || 'Could not start the payment. Please try again.');
  await storage.setJSON(KEYS.pendingOrder, { orderId: res.orderId, kind }).catch(() => {});
  if (Platform.OS === 'web') window.open(res.url, '_blank');
  else await WebBrowser.openBrowserAsync(res.url);
  router.push({ pathname: '/payment-status', params: { orderId: res.orderId, kind } });
};

export const buyPlan = async (plan: any) =>
  open(
    'subscription',
    await req.post('/wedding/payment/subscription', {
      planId: plan._id,
      amount: plan.price,
      validityMonths: plan.validityMonths,
      validityType: plan.validityType || 'months',
    }),
  );

export const topUpWallet = async (amount: number) => open('wallet', await req.post('/wedding/payment/wallet-topup', { amount }));

export type PayState = { state: 'COMPLETED' | 'FAILED' | 'PENDING'; amount?: number };
export const checkOrder = async (orderId: string): Promise<PayState> => {
  const res = await req.get(`/wedding/payment/status/${encodeURIComponent(orderId)}`);
  const body = res?.data?.state ? res.data : res;
  const raw = String(body?.state || 'PENDING').toUpperCase();
  return { state: raw === 'COMPLETED' ? 'COMPLETED' : raw === 'FAILED' ? 'FAILED' : 'PENDING', amount: Number(body?.amount || 0) / 100 || undefined };
};

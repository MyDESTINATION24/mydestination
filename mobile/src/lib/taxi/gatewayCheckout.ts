import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import type { RazorpayOrder, RazorpayResult } from '@/components/RazorpayCheckout';
import { errorMessage, taxiApi } from '../api';
import { PaymentKind, payWithPhonePe, showPaymentOutcome } from '../payments';
import { taxi } from './api';

/**
 * Taxi bookings that charge through the admin's active gateway (tours,
 * helicopter, cab share): PhonePe opens the browser checkout; Razorpay
 * opens the in-app checkout. Same order/verify endpoints as the website.
 */
export function useGatewayCheckout() {
  const [order, setOrder] = useState<RazorpayOrder | null>(null);
  const [onRzp, setOnRzp] = useState<{ ok: (r: RazorpayResult) => void; cancel: () => void } | null>(null);

  const start = useCallback(
    async (args: {
      kind: PaymentKind;
      createOrder: () => Promise<any>;
      verifyPath: string;
      verifyBody: Record<string, any>;
      successRoute: string; // may contain ':id'
      title: string;
      description: string;
      prefill?: RazorpayOrder['prefill'];
    }): Promise<{ error?: string }> => {
      const gw = await taxi.paymentGateway().catch(() => null);
      const slug = String(gw?.activeGateway?.slug || '').toLowerCase();
      if (!slug) return { error: 'No payment gateway is enabled right now.' };
      try {
        const session = await args.createOrder();
        if (slug === 'phone_pay') {
          if (!session?.checkoutUrl) return { error: 'Unable to start PhonePe payment' };
          const outcome = await payWithPhonePe(session.checkoutUrl, {
            kind: args.kind,
            orderId: session.merchantTransactionId,
            successRoute: args.successRoute,
            extra: { verify: { path: args.verifyPath, body: { gateway: 'phone_pay', ...args.verifyBody } } },
          });
          showPaymentOutcome(outcome);
          return {};
        }
        if (slug === 'razor_pay') {
          if (!session?.keyId || !session?.orderId) return { error: 'Unable to start payment' };
          await new Promise<void>((resolve) => {
            setOnRzp({
              ok: async (r) => {
                setOrder(null);
                resolve();
                try {
                  const booking = await taxiApi.post(args.verifyPath, { gateway: 'razor_pay', ...r, ...args.verifyBody }).then((x) => x.data?.data || x.data);
                  const id = String(booking?.id || booking?._id || '');
                  router.replace(args.successRoute.replace(':id', id) as any);
                } catch (e) {
                  showPaymentOutcome({ ok: false, title: 'Payment verification failed', message: errorMessage(e, 'Contact support if money was deducted.') });
                }
              },
              cancel: () => {
                setOrder(null);
                resolve();
              },
            });
            setOrder({
              keyId: session.keyId,
              orderId: session.orderId,
              amount: session.amount,
              currency: session.currency,
              name: args.title,
              description: args.description,
              prefill: args.prefill,
            });
          });
          return {};
        }
        return { error: `${gw?.activeGateway?.label || 'This gateway'} is not supported for this booking yet.` };
      } catch (e) {
        return { error: errorMessage(e, 'Could not start payment') };
      }
    },
    [],
  );

  return { start, order, onRzp };
}

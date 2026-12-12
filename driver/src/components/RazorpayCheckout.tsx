import React from 'react';
import { Modal, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Header } from './ui';
import { colors } from '@/theme';

export type RazorpayOrder = { keyId: string; orderId: string; amount: number; currency?: string; name?: string; description?: string; prefill?: { name?: string; email?: string; contact?: string } };
export type RazorpayResult = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };

/** Razorpay Standard Checkout in a WebView (the website uses the same checkout.js). */
export default function RazorpayCheckout({
  order,
  onSuccess,
  onDismiss,
  onFailure,
}: {
  order: RazorpayOrder | null;
  onSuccess: (r: RazorpayResult) => void;
  onDismiss: () => void;
  onFailure: (message: string) => void;
}) {
  if (!order) return null;
  const options = {
    key: order.keyId,
    amount: order.amount,
    currency: order.currency || 'INR',
    name: order.name || 'MY DESTINATION',
    description: order.description || 'Payment',
    order_id: order.orderId,
    prefill: order.prefill || {},
    theme: { color: colors.primary },
  };
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#fff">
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function post(t,d){window.ReactNativeWebView.postMessage(JSON.stringify({type:t,data:d}))}
  var o=${JSON.stringify(options)};
  o.handler=function(r){post('success',r)};
  o.modal={ondismiss:function(){post('dismiss')}};
  var rzp=new Razorpay(o);
  rzp.on('payment.failed',function(e){post('failed',(e&&e.error&&(e.error.description||e.error.reason))||'Payment failed')});
  rzp.open();
</script></body></html>`;

  return (
    <Modal visible animationType="slide" onRequestClose={onDismiss}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
        <Header title="Secure payment" onBack={onDismiss} />
        {Platform.OS === 'web' ? (
          <View />
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html, baseUrl: 'https://mydestination.in' }}
            javaScriptEnabled
            domStorageEnabled
            onMessage={(e) => {
              try {
                const msg = JSON.parse(e.nativeEvent.data);
                if (msg.type === 'success') onSuccess(msg.data);
                else if (msg.type === 'failed') onFailure(String(msg.data));
                else onDismiss();
              } catch {
                // ignore
              }
            }}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

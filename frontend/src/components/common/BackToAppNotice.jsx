import { useShowBackToAppNotice } from '../../utils/appPayment';

/**
 * Shown in the phone's browser after a PhonePe payment that was started in
 * the MY DESTINATION app: the payment is confirmed back in the app.
 */
export default function BackToAppNotice() {
  const show = useShowBackToAppNotice();
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[20000] flex items-center justify-center bg-white px-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-600">
          ✓
        </div>
        <h1 className="mb-2 text-xl font-bold text-slate-900">Payment finished</h1>
        <p className="mb-6 text-sm leading-relaxed text-slate-600">
          Go back to the <strong>MY DESTINATION</strong> app. It will confirm your
          payment and update your wallet or booking. You can close this tab.
        </p>
        <a
          href="intent://open#Intent;package=com.mydestination.user;end"
          className="inline-block rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white"
        >
          Open the app
        </a>
      </div>
    </div>
  );
}

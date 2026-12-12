import { useEffect, useMemo } from 'react';

/**
 * PhonePe returns here for payments started in the native app (the API sends
 * that app's checkouts through /app-return). Hand the original return page
 * back to the app, which runs its own payment check.
 */
const APP_SCHEME = 'mydestination://payment-return';

export default function AppReturnPage() {
  const to = useMemo(() => new URLSearchParams(window.location.search).get('to') || '', []);
  const appUrl = `${APP_SCHEME}?to=${encodeURIComponent(to)}`;

  useEffect(() => {
    window.location.replace(appUrl);
  }, [appUrl]);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-white px-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        <h1 className="mb-2 text-xl font-bold text-slate-900">Returning to the app…</h1>
        <p className="mb-6 text-sm text-slate-600">
          If nothing happens, tap the button below to finish your payment in the My Destination app.
        </p>
        <a href={appUrl} className="inline-block rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white">
          Open the app
        </a>
      </div>
    </div>
  );
}

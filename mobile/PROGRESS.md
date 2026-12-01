# Native user app — progress

Expo SDK 58 + Expo Router app in `mobile/`, replacing the Flutter web-view app.
Play Store package: **com.mydestination.user** (current listing; `com.unq.dreamdestination` is the old one).
Update this file whenever a module is finished, so any session can pick up.

## Rules
- Port each screen from the website (`frontend/src/...`): same endpoints, payloads and pricing logic.
- **Don't build an APK until the user says so.** Verify with `npx tsc --noEmit` and the `mobile-web` preview (`.claude/launch.json`).
- Commit + push to `main` after each finished module; run `node frontend/scripts/check-injected-code.mjs` first.
- No parallel/background agents.
- Expo docs for SDK 58 only (see `mobile/AGENTS.md`); install with `npx expo install`.

## Architecture (where things are)
- `src/lib/api.ts` — `api` (/api) and `taxiApi` (/api/taxi), same customer token; sends `X-App-Client: native`.
- `src/lib/auth.tsx`, `storage.ts`, `useApi.ts`, `links.ts` (maps website paths to app routes).
- `src/lib/payments.ts` — PhonePe via Chrome Custom Tab; server returns via `mydestination.in/app-return` → `mydestination://payment-return` (`src/app/payment-return.tsx`). Kinds: wallet, hotel_booking, wedding_*, taxi_*.
- `src/components/RazorpayCheckout.tsx` — Razorpay checkout in a WebView (ride completion, bus).
- `src/lib/taxi/gatewayCheckout.ts` — order/verify with the admin's active gateway (PhonePe or Razorpay) for tours, helicopter, cab share. **Written, not yet used by a screen.**
- Taxi: `src/lib/taxi/` (api, geo, pricing, socket, store, driver, activity, busStore), `src/components/taxi/` (TaxiMap, PlaceSearch).
- Maps: Google with `GOOGLE_MAPS_ANDROID_KEY` env at build (app.config.js, never in git); falls back to OpenStreetMap / Photon / OSRM. The user still needs to create an Android-restricted key (Maps SDK, Places API (New), Routes API).
- Not-yet-built sections fall back to the website: `src/app/taxi/[...rest].tsx`, `src/app/wedding/[...rest].tsx`.

## Status

### Phase 1 — base, hotels, account ✅
Login/signup (OTP, referral), home, hotels (list, search, property, checkout), bookings, wallet, profile + edit, saved, addresses, notifications, offers, settings, refer & earn + "enter referral code" (`POST /api/referrals/apply`), blogs/articles/sections, legal, contact, support FAQs, animated splash, Android back rules.

### Phase 2 — taxi 🟡
Done: taxi home, ride (select location → vehicle → searching → tracking → chat → complete), ride detail, activity (all services), parcel (type, details, searching/tracking reuse ride), cab wallet, SOS, support tickets, promo codes, bus (search, list, preview, seats, checkout, confirm, bookings, booking detail).

In progress: tours — `taxi/tours/index.tsx` and `taxi/tours/[id].tsx` written; **todo `taxi/tours/book/[id].tsx` and `taxi/tours/confirmation/[id].tsx`** (website: `frontend/src/modules/taxi/user/pages/tours/TourBooking.jsx`, TourConfirmation.jsx; price = price × passengers (× days if per_day) + 5% tax; pay online via gatewayCheckout or `paymentMethod: 'reserve'`). Not yet committed.

Todo:
- Helicopter: `pages/airways/*` → `/taxi/airways`, `/taxi/airways/routes/[id]`, `/taxi/airways/confirmation/[id]` (endpoints in `lib/taxi/api.ts`).
- Cab sharing / pooling: `pages/pooling/*`, `pages/cab/*`, `pages/cabsharing/*` (incl. airport, spiritual); detail route `/taxi/pooling/booking/[id]`.
- Rental: `pages/rental/*` (home, vehicle, schedule, KYC, deposit, confirmed).
- Outstation: `pages/intercity/*` (uses ride flow with `serviceType: 'intercity'`; vehicle screen already supports driver bidding).
- EV stations: `pages/ev-stations/EVStationsMap.jsx` → `/taxi/ev-stations`.
- Then remove the `taxi/[...rest].tsx` fallback.

### Phase 3 — wedding ⏳
Website: `frontend/src/modules/wedding-integrated/` (user-facing views only: destinations, planners, vendors, enquiry, my-enquiries, bookings, saved, wallet, support tickets, real weddings, payment status). Payment status: `GET /api/wedding/payment/status/:orderId`.

### Phase 4 — polish ⏳
Push notifications (FCM, `PUT /users/fcm-token`), deep links, offline handling, Google sign-in, then APK/AAB only when the user asks.

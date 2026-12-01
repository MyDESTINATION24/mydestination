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

### Phase 2 — taxi ✅
Taxi home, ride (select location → vehicle → searching → tracking → chat → complete), ride detail, activity (all services), parcel, cab wallet, SOS, support tickets, promo codes, subscriptions, cab notifications, bus (search → bookings detail), tours (list, detail, book, confirmation), helicopter (search, route booking, confirmation), cab share/pooling (search, seats + Razorpay, booking), rental (list, vehicle + hubs + quote, schedule, KYC upload, deposit, confirmed/end), outstation (packages → book → ride search), EV stations.
- The website's `/cab/*` and `/cab-sharing` pages are mock-ups with no API; the app redirects them to cab share / normal rides.
- `taxi/[...rest].tsx` stays only as a safety net for unknown website paths (opens the site).

### Phase 3 — wedding ⏳
Website: `frontend/src/modules/wedding-integrated/` (user-facing views only: destinations, planners, vendors, enquiry, my-enquiries, bookings, saved, wallet, support tickets, real weddings, payment status). Payment status: `GET /api/wedding/payment/status/:orderId`.
- Done: survey + `src/lib/weddingApi.ts` (all customer endpoints, budget buckets, platform fee, device-stored favourites and ticket ids).
- Next: screens under `src/app/wedding/` — index (home: destinations, real weddings, planners `category:'Planner'`, budget buckets, testimonials + submit), destinations (+ `?budget=` filter, category chips) and `[id]` (venues + planners for destinationId, save heart), planners (`category:'Planning & Decor'`) + `[id]`, vendors (hub of categories; `?category=` listing) + `[id]` (vendor, else venue; increment view; reviews; enquiry with targetType/targetId, budget from price.base/premium), enquiry (3 steps, ENQUIRY_SERVICES), my-enquiries (status Accepted & unpaid → pay: percentage fee asks booking amount → confirmBooking, then payBooking → payWithPhonePe kind `wedding_booking`), bookings + `[id]` (from my-enquiries), saved, support (form + my tickets by stored ids; contact from `/cms/landing-page`), real-weddings/by-location/[id] + gallery/[id]. Redirect wallet → `/(tabs)/wallet`, settings/account → `/profile/edit`, my-tickets → support, payment/status → my-enquiries. Keep `[...rest].tsx` as safety net.

### Phase 4 — polish ⏳
Push notifications (FCM, `PUT /users/fcm-token`), deep links, offline handling, Google sign-in, then APK/AAB only when the user asks.

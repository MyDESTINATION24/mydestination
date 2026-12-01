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

### Phase 3 — wedding ✅
Website: `frontend/src/modules/wedding-integrated/` (user-facing views). API in `src/lib/weddingApi.ts`; shared UI in `src/components/wedding/` (`kit.tsx`: maroon/gold `W` palette, cards, lightbox, sign-in prompt, booking helpers; `forms.tsx`: bottom sheet, proposal request, testimonial).
- Screens in `src/app/wedding/`: home (hero, shortcuts, how it works, destinations, planners, why us, real weddings, testimonials + share story, budget buckets), destinations (search, category + budget chips, `?budget=`) + `[id]` (stats, rich description, venues, planners, save heart), planners + `[id]` (portfolio, reviews, request proposal), vendors (category hub; `?category=` listing with city circles) + `[vendorId]` (vendor else venue, view count, portfolio/albums/YouTube, about + packages, reviews + write review, enquiry with base/premium package), enquiry (3 steps, prefilled from the account), my-enquiries (status notes; Accepted & unpaid → platform-fee sheet → PhonePe kind `wedding_booking`), bookings + `[bookingId]`, saved (device list), support (raise ticket + my tickets by stored ids), real-weddings/by-location + gallery (mosaic, share).
- Redirects: wallet → `/(tabs)/wallet`, settings/account → `/profile/edit`, my-tickets → support `?tab=mine`, payment/status → my-enquiries. `[...rest].tsx` stays as a safety net.
- Not tested end to end: submitting enquiries/reviews/tickets/testimonials and the platform-fee payment (they write to the live API). The "Planning & Decor" planner list is empty on the live data (same call as the website).

### Branding
New palm-and-plane logo (2026-12-01): icon, adaptive icon, favicon, `logo.png`, `splash-icon.png`. Native splash background `#FFF8EF` = `SPLASH_BG` in `AnimatedSplash.tsx`; keep them in sync.

### Phase 4 — polish ⏳
- Push ✅ code (`src/lib/push.ts`, hooked in `_layout.tsx`): channel `default`, permission, raw FCM token via `getDevicePushTokenAsync`, re-register on token rotation, tap → `openLink(data.url)` (warm + cold start). Registers **taxi first** (`POST /api/taxi/users/fcm-token {token, platform:'mobile'}` → `fcmTokenMobile`) **then main** (`POST /api/users/fcm-token {fcmToken, platform:'app'}` → `fcmTokens.app`), because the taxi save clears `fcmTokens`. White tray icon `assets/images/notification-icon.png`. The API sends `click_action: FLUTTER_NOTIFICATION_CLICK`, so the main activity has an intent filter for that action.
  - `mobile/google-services.json` is committed (Firebase project my-destination-45c93, copied from the old Flutter app `D:/projects/mydestination_user`). Not tested on a device yet.
  - Logout calls `DELETE /api/users/fcm-token {fcmToken}` (new; clears this token from fcmTokens.app/web and fcmTokenMobile/Web of that account only).
- Deep links ✅ code: `src/app/+native-intent.tsx` maps incoming `mydestination://` and `https://mydestination.in/...` links through `src/lib/linkMap.ts` (router-free copy of the website→app rules; `links.ts` re-exports). Android App Link intent filters for /hotel, /property, /wedding, /taxi, /blogs, /articles, /sections, /r/ (not /app-return).
  - `frontend/public/.well-known/assetlinks.json` lists the **upload key** SHA-256 (8A:20:DF:…:8E:16, keystore `mydestination_user.jks` in the old Flutter app). Play App Signing re-signs Play installs, so the **Play app signing key SHA-256** (Play Console → App integrity) must be added there too before https links open the app for Play users.
- Offline ✅: `src/components/OfflineBanner.tsx` (NetInfo) — "You're offline" strip, "Back online" when it returns.
- Google sign-in: skipped for now (user's call, 2026-12-01). Backend has no Google login endpoint and it needs OAuth client IDs.
- Then APK/AAB only when the user asks.

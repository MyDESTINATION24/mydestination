# Native driver app — progress

Expo SDK 58 + Expo Router app in `driver/`, ported from the website's driver module `frontend/src/modules/taxi/driver/` (the live code; `modules/driver` is old).
Package: **com.mydestination.driver**. App name "MD Driver", scheme `mddriver`, EAS owner `omp10` (no EAS projectId yet).
Update this file whenever a module is finished, so any session can pick up.

## Rules
- Same endpoints, payloads and socket events as the website: `/api/taxi/drivers/...`, socket at `/taxi/socket.io`. Backend source for payloads: `backend/modules/taxi/driver/`.
- **Don't build an APK until the user says so.** Verify with `npx tsc --noEmit` and the web preview.
- Commit + push to `main` after each finished module; run `node frontend/scripts/check-injected-code.mjs` first.
- No parallel/background agents. Never type OTPs or passwords for the user.
- Expo docs for SDK 58 only (`driver/AGENTS.md`); install with `npx expo install`.

## Architecture
- `src/lib/api.ts` — `taxiApi`/`api` with the driver Bearer token; refreshes on 401/403 via `POST /drivers/auth/refresh`. `req.*` return the response body (like the website's axios).
- `src/lib/auth.tsx` — token/refresh/role/profile. Roles: driver, owner, bus_driver, pooling, service_center, service_center_staff. `homeFor(role)`: `/(driver)/home`, `/owner`, `/bus`, `/pooling`, `/service-center`.
- `src/lib/socket.ts` (ride requests, bids, trip state, chat), `location.ts`, `duty.tsx` (online/offline, 10 s location pings, incoming requests), `jobs.ts`, `alertSound.ts`, `push.ts` (FCM token → `POST /drivers/fcm-token`).
- `src/lib/documents.ts` (templates + `POST /common/upload/image`), `pickImage.ts`, `vehicleForm.ts`, `regSession.ts`.
- Portal helpers: `owner.ts`, `serviceCenter.ts`, `busDesk.tsx` (shared bus-driver state).
- UI kit copied from `mobile/` (`components/ui.tsx`, toast, OtpInput, TaxiMap, RazorpayCheckout) plus `TabBar`, `Select`, `StepShell`, `IncomingRequest`, `LowBalanceModal`, `AccountScreen`, `BusPicker`.

## Status (all typecheck; not yet run in the web preview or on a device)

### Auth & registration ✅
Welcome, login with role chips, 4-digit OTP, onboarding (personal → referral → vehicle with seat blueprint → documents) → `POST /drivers/onboarding/complete`, approval status (polls every 15 s).

### Cab driver ✅
Home with go online/offline (selfie when required), incoming request sheet with countdown and bids, low-balance modal, active trip (to pickup → OTP → in trip → payment cash/QR with polling → review), ride chat, history, wallet (Razorpay WebView, PhonePe via `X-App-Client: web`), incentives, account menu with route booking.
Settings: edit profile, documents (re-upload), vehicle (re-approval), notifications + scheduled rides, payout info, referral, Security & SOS (`POST /drivers/sos`, emergency contacts), support hub + live support chat (`/chats/*`, polls every 5 s), delete account (OTP).

### Owner portal ✅
Tabs: Dashboard (`/drivers/fleet/dashboard`), Drivers (list/add/edit), Vehicle (own + fleet vehicles, add with fleet document templates, edit/delete), Bus (shown when `enable_bus_service` = 1: list, pause/activate, edit basics, delete), Account. Bus bookings with date strip, status filter, seat/full cancellation.
- Not ported: the website's bus *creator* (seat-layout/route/schedule designer, ~2k lines, desktop-oriented). Owners create buses on the website; the app edits the basics.

### Service center ✅
Tabs: Home (queue counts), Jobs (search/filter) → booking detail (customer + documents, handover and return checklists, KM/fuel/notes, 7-slot photos, status/staff/note, request end ride, complete with the website's return-inspection check, biometric consent settings), Team (invite, add, edit, remove, revoke invites; center admins only), Fleet (rental vehicles with pricing packages, gallery; admins only), Me.
- Not ported: fingerprint capture/verify. The website needs a USB-scanner/Flutter bridge (and falls back to a typed demo template); no native bridge exists in this app.

### Bus driver ✅
Tabs: Home (coach, fare, seats, route stops, logout), Schedule (edit runs → `PATCH /drivers/bus/schedules`), Desk (seat map → `POST /drivers/bus/reservations`), Bookings (search/filter, call passenger).

### Pooling driver ✅
One screen with Reservations (complete / no-show / cancel → `PATCH /drivers/pooling/bookings/:id`), Routes (schedules, stations), Vehicle.

## Open items
- **Web preview:** add to `.claude/launch.json` (a hook blocked this session from editing it):
  `{"name":"driver-web","runtimeExecutable":"npx","runtimeArgs":["expo","start","--web","--port","8082"],"cwd":"driver","port":8082,"env":{"BROWSER":"none","EXPO_NO_TELEMETRY":"1"}}`
- **Background duty (Ola/Uber style):** `src/lib/backgroundDuty.ts`. Going online starts an Android foreground service ("You're online") with background location (`expo-task-manager`), so the socket and location keep running when minimised or the screen is off. A request that arrives in the background raises a heads-up notification on the max-importance `ride_requests` channel. Needs "Allow all the time" location; without it the app falls back to foreground-only. Only testable on a device build, not in the web preview.
- **Firebase:** push for a killed app needs `google-services.json` with an Android app `com.mydestination.driver` in Firebase project `my-destination-45c93` (the one the backend sends from). Not created yet. The backend already sends ride-request pushes to the `ride_requests` channel.
- **Lint:** `npx eslint src` still flags React-compiler rules (refs read during render, setState in effects) mostly in files copied from `mobile/`; typecheck is clean.
- **Not tested against the live API** with a signed-in account in each role.
- No APK built.

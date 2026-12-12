# MD Hotel Partner: progress

A native Android app for hotel partners (`com.mydestination.partner`, Expo SDK 58, Expo Router). It ports the website's `/hotel/*` routes (`frontend/src/App.jsx`) and calls the same endpoints on `https://api.mydestination.in/api`.

## Status: all screens built

`npx tsc --noEmit` passes. Every screen has been rendered in the web preview.

| Area | Route(s) | API |
|---|---|---|
| Login and register (OTP) | `/login`, `/register` (`?mode=edit`) | `/auth/send-otp`, `/auth/verify-otp`, `/auth/validate-exists`, `/auth/partner/register`, `/auth/partner/upload-docs-base64` |
| Pending approval | `/pending` (checks every 30 s) | `/auth/me` |
| Dashboard | `/(tabs)/dashboard` | `/properties/my`, `/bookings/partner`, `/wallet`, `/reviews/partner/stats` |
| Properties | `/(tabs)/properties`, `/property/[id]` | `/properties/my`, `/properties/:id`, `DELETE /properties/:id` |
| Join / add / edit wizard (hotel, resort, hostel, villa, PG, homestay) | `/join`, `/join/[type]` (`?id=` to edit, draft saved locally) | `POST`/`PUT /properties`, `/properties/:id/room-types`, `/hotels/upload-base64`, `/hotels/location/*` |
| Inventory | `/(tabs)/inventory`, `/inventory/[id]` | `/availability/partner/ledger`, `walkin`, `external-booking`, `block-inventory` |
| Bookings | `/(tabs)/bookings`, `/booking/[id]` | `/bookings/partner`, `/bookings/:id/partner-detail`, plus `mark-paid`, `no-show`, `check-in`, `check-out` |
| Wallet and transactions | `/wallet`, `/transactions` | `/wallet`, `/wallet/stats`, `/wallet/transactions`, `/wallet/withdraw`, `/wallet/add-money`, `/wallet/verify-add-money` |
| Bank details | `/bank-details` | `PUT`/`DELETE /wallet/bank-details` |
| Reviews | `/reviews` | `/reviews/partner/all`, `/reviews/partner/stats`, `/reviews/:id/reply` |
| Notifications | `/notifications` | `/hotels/notifications`, `read-all`, `DELETE` |
| KYC | `/kyc` | the partner's real Aadhaar / PAN / bank data, where the website shows mock data |
| Profile and settings | `/(tabs)/profile`, `/settings` | `/auth/update-profile`, `/auth/phone-change/send-otp`, `DELETE /partners/profile` |
| Support and contact | `/support`, `/contact` | `/faqs?audience=partner`, `POST /contact/partner` |
| Terms, privacy, about | `/page/terms`, `/page/privacy`, `/page/about` | `/info/partner/:slug` |

## Open items

- **Live API not yet checked while signed in.** The preview has only been checked signed out. Logging in needs a real SMS OTP, so the partner must sign in themselves in the browser pane before the protected screens can be checked against live data.
- **No push notifications yet.** There is no FCM / expo-notifications and no EAS projectId. Run `eas init` under account **omp10** before the first build.
- **`ui-customizer` skipped**, as the brief allowed.
- **Unconfigured content on the live server.** `/info/partner/*` returns 404 and `/faqs?audience=partner` is empty, so the app shows built-in fallback text until an admin fills them in.
- **No APK built.** Only build when the user asks.

## Run the web preview

Add this entry to `.claude/launch.json`:

```json
{ "name": "partner-web", "runtimeExecutable": "npx", "runtimeArgs": ["expo", "start", "--web", "--port", "8083"], "cwd": "hotel-partner", "port": 8083, "env": { "BROWSER": "none", "EXPO_NO_TELEMETRY": "1" } }
```

Or run it directly from `hotel-partner/`:

```powershell
$env:BROWSER='none'; npx expo start --web --port 8083
```

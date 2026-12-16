# My Destination Vendor (Android)

Native app for the website's wedding vendor portal (`/wedding/vendor/*`, source in
`frontend/src/modules/wedding-integrated/vendor/`). Expo SDK 58, Expo Router, same live
API (`https://api.mydestination.in/api`). Package `com.mydestination.weddingvendor`.

## Screens

| Website | App |
| --- | --- |
| Login / signup (OTP) | `login`, `register` |
| Onboarding, 6 steps | `onboarding/*` |
| Pending approval / rejected | `pending` |
| Dashboard | `(tabs)/dashboard` |
| Leads inbox, lead details, status changes | `(tabs)/leads`, `lead/[id]` |
| Global search | `search` |
| Add / edit / list venues (Venue Managers only) | `(tabs)/add-venue`, `(tabs)/my-venues`, `venue/[id]` |
| Work manager, portfolio, albums, videos | `work`, `portfolio`, `album/[id]` |
| Services | `services` |
| Reviews and replies | `(tabs)/reviews` |
| Profile editor (Profile, Price, Project) | `(tabs)/profile` |
| Settings, password | `(tabs)/settings` |
| Notifications | `notifications` |
| Wallet and top-up | `(tabs)/wallet` |
| Subscription, PhonePe, payment status | `(tabs)/subscription`, `subscribe`, `payment-status` |

## How it was checked (16 Dec 2026)

- `npx tsc --noEmit` passes. `npx expo lint` reports React Compiler rule errors
  (refs or setState in effects); most come from code shared with `hotel-partner`.
- Web preview at 375 x 812. Login and signup were opened against the live site.
- Every signed-in screen except `search`, `portfolio` and a new album was opened with
  **sample API replies inside the browser**, not a real vendor account. With the same
  samples: editing a service, saving prices, adding a video and replying to a review
  sent the expected request and kept the rest of the profile.

## Launch crash (first APK, build 2806bf2e)

The first APK closed as soon as it opened. No phone log was available, so **the cause is not
confirmed**; check the next APK on a phone. Changed since:

- Removed the `hermes-compiler` 260318099.0.4 override. React Native ships engine
  260318099.0.5, so the JavaScript was compiled by a different version than the one running it.
  The override only helped local Windows builds. The other apps still have it.
- Expo 58.1.3, expo-router 58.1, React Native 0.88.2 (fixes an Android view crash),
  react-native-screens 4.31. Removed `expo-linear-gradient`.
- `components/CrashScreen.tsx` shows JavaScript errors on screen instead of closing the app.
  It cannot catch a crash in native code.

The release JavaScript was run in Node with stubbed native modules and draws the login screen.

## Not tested

- **Anything signed in against the live API.** It needs a vendor to log in with their OTP.
- Real OTP login and signup, and submitting an application.
- Saving to the live server: profile, venue, lead status, review reply, password.
- A real PhonePe payment (plan or wallet top-up).
- Camera and photo picker, the keyboard and the Back button on a real phone.

## On the website, but with no working API

- Profile "About", banner and avatar: the server ignores them.
- Lead alert and WhatsApp toggles in Settings: never saved by the server.
- Work manager "projects": kept only in the browser. The app manages the saved
  portfolio, albums and videos instead.
- Delete account: `DELETE /users/profile` only flags the user, and the wedding login and
  listings do not check that flag. The app opens an email to support instead.

## Differences from the website

- `POST /wedding/vendor/profile` replaces the whole profile, and several website screens
  send only part of it, which can wipe photos or services. The app always reads the latest
  profile and sends all of it back.
- Notifications come from `/users/notifications`. The website's bell asks `/notifications`,
  which never holds wedding alerts.
- Wallet top-up uses the real PhonePe order; the website only simulates one.
- An unconfirmed payment is shown as unconfirmed. The website shows success when the check fails.
- Plans priced ₹0 show "Ask support to activate", because the server refuses to sell them online.
- KYC takes photos only (the website also accepts PDF). During onboarding, photos are lost if
  the app is closed; text is kept.
- No push notifications yet (no Firebase setup for this package).

## Backend and website problems found (not fixed)

- Leads, reviews and ownership checks use only the vendor's first venue, while the dashboard
  counts all of them, so a recent lead from another venue can fail to open.
- Updating a venue ignores `destinationId` (the app sends `destination` too).
- Onboarding's package description is ignored by the server.
- Pending vendors who log out cannot log in again until they are approved.
- Vendors who never set a password cannot set one from Settings.
- "Payment received" on a lead cannot be undone.
- The live category is "Venues", but the website shows venue pages only to "Venue Manager", so
  venue owners who sign up never see them. The app accepts both names.
- Approved vendors without a plan are sent to `/hotel/dashboard` on the website.
- Photos are stored inside the profile document, which MongoDB limits to 16 MB.

## Build

EAS, Expo account `omp10`, from this folder:

```
npx eas-cli@latest build -p android --profile preview --non-interactive --no-wait
```

`preview` gives an APK, `production` an app bundle. Local Windows builds fail (path length,
Smart App Control). The root `.easignore` lists this app's generated folders.

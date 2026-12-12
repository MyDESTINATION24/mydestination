// Extends app.json with values that must not live in git.
// Google Maps: the app reads the key at runtime from the backend
// (GET /api/taxi/common/map-config = admin → Integration settings → Map APIs),
// so it needs no build-time key and there is no native map.
//
// Push notifications use google-services.json (Firebase project my-destination-45c93,
// copied from the old Flutter app; Firebase client config is not a secret).
// GOOGLE_SERVICES_JSON can point at a different file for a one-off build.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const localServices = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localServices) ? './google-services.json' : undefined);
  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    extra: { ...(config.extra || {}) },
  };
};

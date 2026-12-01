// Extends app.json with values that must not live in git.
// GOOGLE_MAPS_ANDROID_KEY: a Google Maps Platform key restricted to this
// Android app (package com.mydestination.user + signing SHA-1), with
// "Maps SDK for Android", "Places API (New)" and "Routes API" enabled.
// Without it, maps fall back to OpenStreetMap tiles and place search to Photon.
//
// Push notifications use google-services.json (Firebase project my-destination-45c93,
// copied from the old Flutter app; Firebase client config is not a secret).
// GOOGLE_SERVICES_JSON can point at a different file for a one-off build.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY || '';
  const localServices = path.join(__dirname, 'google-services.json');
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localServices) ? './google-services.json' : undefined);
  return {
    ...config,
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
      config: {
        ...(config.android?.config || {}),
        ...(mapsKey ? { googleMaps: { apiKey: mapsKey } } : {}),
      },
    },
    extra: {
      ...(config.extra || {}),
      googleMapsKey: mapsKey,
    },
  };
};

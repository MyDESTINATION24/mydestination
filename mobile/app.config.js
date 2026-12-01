// Extends app.json with values that must not live in git.
// GOOGLE_MAPS_ANDROID_KEY: a Google Maps Platform key restricted to this
// Android app (package com.mydestination.user + signing SHA-1), with
// "Maps SDK for Android", "Places API (New)" and "Routes API" enabled.
// Without it, maps fall back to OpenStreetMap tiles and place search to Photon.
module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY || '';
  return {
    ...config,
    android: {
      ...config.android,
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

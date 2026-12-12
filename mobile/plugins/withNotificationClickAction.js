// The API sends FCM notifications with click_action "FLUTTER_NOTIFICATION_CLICK"
// (left over from the Flutter app). Android only opens the app on tap if an
// activity handles that exact action. app.json intentFilters would prefix it
// ("android.intent.action.…"), so add the filter to MainActivity here.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const ACTION = 'FLUTTER_NOTIFICATION_CLICK';

module.exports = function withNotificationClickAction(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    const filters = activity['intent-filter'] || [];
    const has = filters.some((f) => (f.action || []).some((a) => a.$['android:name'] === ACTION));
    if (!has) {
      filters.push({ action: [{ $: { 'android:name': ACTION } }], category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }] });
    }
    activity['intent-filter'] = filters;
    return cfg;
  });
};

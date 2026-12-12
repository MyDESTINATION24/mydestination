import { useEffect, useRef } from 'react';
import { BackHandler, Platform, ToastAndroid } from 'react-native';
import { router, usePathname } from 'expo-router';

/** Screens where Back may leave the app (after a second press). */
const EXIT_SCREENS = new Set(['/', '/welcome', '/login', '/home', '/owner', '/bus', '/pooling', '/service-center']);

/**
 * Android Back:
 *  - anywhere with history  -> go back (default navigation)
 *  - a screen with no history (opened from a link/notification) -> go Home
 *  - Home / login           -> "Press back again to exit", then exit
 * Tab switching back to Home is handled by the tab navigator (backBehavior).
 */
export function useAndroidBack() {
  const pathname = usePathname();
  const lastPress = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (EXIT_SCREENS.has(pathname)) {
        const now = Date.now();
        if (now - lastPress.current < 2000) {
          BackHandler.exitApp();
          return true;
        }
        lastPress.current = now;
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        return true;
      }
      if (router.canGoBack()) return false; // normal back navigation
      router.replace('/');
      return true;
    });
    return () => sub.remove();
  }, [pathname]);
}

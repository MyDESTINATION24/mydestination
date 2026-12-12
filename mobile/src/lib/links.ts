import { Linking } from 'react-native';
import { router } from 'expo-router';
import { SITE_URL } from './config';
import { toAppPath } from './linkMap';

export { toAppPath };

export const openLink = (path?: string | null) => {
  if (!path) return;
  const appPath = toAppPath(path);
  if (appPath) {
    router.push(appPath as any);
    return;
  }
  const url = /^https?:|^tel:|^mailto:|^whatsapp:/i.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
  Linking.openURL(url).catch(() => {});
};

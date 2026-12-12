import React, { useEffect } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Globe } from 'lucide-react-native';
import { Button, Empty, Header } from './ui';
import { SITE_URL } from '@/lib/config';
import { colors } from '@/theme';

/**
 * Sections not yet built natively open the live website page in an in-app
 * browser tab, so every link in the app works today.
 */
export default function WebFallback({ title, path }: { title: string; path: string }) {
  const url = `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const open = () => WebBrowser.openBrowserAsync(url, { toolbarColor: colors.primary, showTitle: true }).catch(() => {});
  useEffect(() => {
    open().then(() => {
      if (router.canGoBack()) router.back();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={title} />
      <Empty title={`Opening ${title}…`} message="This section opens in the browser for now." icon={<Globe size={28} color={colors.primary} />} />
      <View style={{ paddingHorizontal: 24 }}>
        <Button title="Open again" variant="outline" onPress={open} />
      </View>
    </View>
  );
}

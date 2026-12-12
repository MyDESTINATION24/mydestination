import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Inter_700Bold, Inter_800ExtraBold, Inter_900Black } from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import AnimatedSplash, { SPLASH_BG } from '@/components/AnimatedSplash';
import { AuthProvider, useAuth } from '@/lib/auth';
import { useAndroidBack } from '@/lib/backButton';
import { captureInstallReferrer } from '@/lib/installReferrer';
import OfflineBanner from '@/components/OfflineBanner';
import { ToastProvider } from '@/components/toast';
import { usePushNotifications } from '@/lib/push';
import { colors } from '@/theme';
import '@/lib/webAlert';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { ready: authReady, user } = useAuth();
  // Inter for headings, as on the website (h1–h6). If loading fails, headings fall back to the system font.
  const [fontsLoaded, fontError] = useFonts({ Inter_700Bold, Inter_800ExtraBold, Inter_900Black });
  const ready = authReady && (fontsLoaded || !!fontError);
  const [splashDone, setSplashDone] = useState(false);
  const finish = useCallback(() => setSplashDone(true), []);
  useAndroidBack();
  usePushNotifications(user?._id, ready);

  useEffect(() => {
    captureInstallReferrer();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: SPLASH_BG }}>
      {ready ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        />
      ) : null}
      <OfflineBanner />
      {!splashDone ? <AnimatedSplash ready={ready} onDone={finish} /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      {/* Android is edge-to-edge, so the window no longer shrinks for the keyboard: this tracks it for every screen. */}
      <KeyboardProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            <RootStack />
          </ToastProvider>
        </AuthProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

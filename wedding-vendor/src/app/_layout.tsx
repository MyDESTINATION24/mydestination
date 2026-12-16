import React, { useEffect } from 'react';
import { View } from 'react-native';
import { ErrorBoundaryProps, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Inter_900Black } from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { AuthProvider, useAuth } from '@/lib/auth';
import { useAndroidBack } from '@/lib/backButton';
import { ProfileProvider } from '@/lib/profileStore';
import CrashScreen, { CrashGuard } from '@/components/CrashScreen';
import OfflineBanner from '@/components/OfflineBanner';
import { ToastProvider } from '@/components/toast';
import { colors } from '@/theme';
import '@/lib/webAlert';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Splash can never hang: hide after 6s whatever happens.
setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 6000);

function RootStack() {
  const { ready: authReady } = useAuth();
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Inter_900Black });
  const ready = authReady && (fontsLoaded || !!fontError);
  useAndroidBack();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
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
    </View>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <CrashScreen error={error} onRetry={retry} />;
}

export default function RootLayout() {
  return (
    <CrashGuard>
      <SafeAreaProvider>
        <KeyboardProvider>
          <AuthProvider>
            <ProfileProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                <RootStack />
              </ToastProvider>
            </ProfileProvider>
          </AuthProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </CrashGuard>
  );
}

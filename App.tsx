import React, { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { flushOfflineQueue } from './src/api/client';
import { LoadingState } from './src/components/ui/StateViews';
import { RootNavigator } from './src/navigation/RootNavigator';
import { initFcmPushNotifications } from './src/services/fcm';
import { createDefaultChannels } from './src/services/notifications';
import { checkDeviceSecurity } from './src/services/rootDetection';
import { useAuthStore } from './src/store/authStore';
import { useSettingsStore } from './src/store/settingsStore';
import { ThemeProvider } from './src/theme/ThemeContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
    },
  },
});

const AppShell: React.FC = () => {
  const { isHydrated, hydrate, isAuthenticated, setLocked } = useAuthStore();
  const requireAuthOnReopen = useSettingsStore((s) => s.requireAuthOnReopen);

  useEffect(() => {
    void hydrate();
    void createDefaultChannels();

    const sec = checkDeviceSecurity();
    if (sec.isCompromised) {
      Alert.alert(
        'Security Risk Detected',
        `${sec.reasons.join(' ')} Sensitive financial data may be exposed on compromised devices.`,
      );
    }
  }, [hydrate]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cleanup: (() => void) | undefined;
    void initFcmPushNotifications('primary-mobile-device')
      .then((unsub) => {
        cleanup = unsub;
      })
      .catch(() => {
        // Firebase native config (google-services.json / GoogleService-Info.plist) not yet added
      });
    return () => cleanup?.();
  }, [isAuthenticated]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void flushOfflineQueue();
      }
      if (state === 'background' && isAuthenticated && requireAuthOnReopen) {
        setLocked(true);
      }
    });
    return () => sub.remove();
  }, [isAuthenticated, requireAuthOnReopen, setLocked]);

  if (!isHydrated) {
    return <LoadingState message="Initializing FinTrack..." />;
  }

  return <RootNavigator />;
};

export default function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AppShell />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

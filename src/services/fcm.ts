import notifee from '@notifee/react-native';
import messaging from '@react-native-firebase/messaging';
import { Platform } from 'react-native';
import { apiClient } from '../api/client';

/**
 * Registers background/quit-state FCM handler.
 * Call this at app entrypoint (index.js) before AppRegistry.registerComponent.
 */
export function registerFcmBackgroundHandler(): void {
  messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    // System tray displays notification payloads automatically;
    // data-only messages can be surfaced via Notifee here if needed.
    if (!remoteMessage.notification && remoteMessage.data?.title) {
      await notifee.displayNotification({
        title: String(remoteMessage.data.title),
        body: String(remoteMessage.data.body ?? 'New financial reminder'),
        android: { channelId: 'fintrack_custom' },
      });
    }
  });
}

/** This device's push token, or undefined if it isn't available promptly. */
export async function currentFcmToken(): Promise<string | undefined> {
  try {
    return await Promise.race([
      messaging().getToken(),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 3000)),
    ]);
  } catch {
    return undefined;
  }
}

/**
 * Requests FCM permission, retrieves the device token, registers it with the
 * backend (/users/devices), and listens for foreground messages & token refreshes.
 */
export async function initFcmPushNotifications(deviceId: string): Promise<() => void> {
  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (enabled) {
    const fcmToken = await messaging().getToken();
    if (fcmToken) {
      await apiClient.post('/users/devices', {
        deviceId,
        platform: Platform.OS,
        fcmToken,
      });
    }
  }

  const unsubTokenRefresh = messaging().onTokenRefresh(async (newToken) => {
    await apiClient.post('/users/devices', {
      deviceId,
      platform: Platform.OS,
      fcmToken: newToken,
    });
  });

  const unsubForeground = messaging().onMessage(async (remoteMessage) => {
    await notifee.displayNotification({
      title: remoteMessage.notification?.title ?? 'FinTrack',
      body: remoteMessage.notification?.body ?? 'You have a new notification',
      android: {
        channelId: 'fintrack_custom',
        pressAction: { id: 'default' },
      },
    });
  });

  return () => {
    unsubTokenRefresh();
    unsubForeground();
  };
}

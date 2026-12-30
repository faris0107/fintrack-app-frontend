import notifee, {
  AndroidImportance,
  AuthorizationStatus,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';

export type NotificationCategory = 'salary' | 'borrowed' | 'lent' | 'budget' | 'custom' | 'overdue';

const CHANNEL_MAP: Record<NotificationCategory, { id: string; name: string; defaultSound: string }> = {
  salary: { id: 'fintrack_salary', name: 'Salary Reminders', defaultSound: 'salary_chime' },
  borrowed: { id: 'fintrack_borrowed', name: 'Loan Repayments', defaultSound: 'loan_alert' },
  lent: { id: 'fintrack_lent', name: 'Collection Reminders', defaultSound: 'collection_ping' },
  budget: { id: 'fintrack_budget', name: 'Budget Alerts', defaultSound: 'chime_default' },
  custom: { id: 'fintrack_custom', name: 'Custom Reminders', defaultSound: 'chime_default' },
  overdue: { id: 'fintrack_overdue', name: 'Overdue Alerts', defaultSound: 'urgent_alarm' },
};

export async function ensureNotificationPermissions(): Promise<{
  granted: boolean;
  exactAlarmSupported: boolean;
}> {
  const settings = await notifee.requestPermission();
  const granted =
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;

  let exactAlarmSupported = true;
  if (Platform.OS === 'android') {
    const androidSettings = await notifee.getNotificationSettings();
    exactAlarmSupported = androidSettings.android?.alarm === 1;
  }

  return { granted, exactAlarmSupported };
}

export async function createDefaultChannels(soundOverrides?: Partial<Record<NotificationCategory, string>>) {
  if (Platform.OS !== 'android') return;

  for (const [cat, cfg] of Object.entries(CHANNEL_MAP) as Array<
    [NotificationCategory, (typeof CHANNEL_MAP)[NotificationCategory]]
  >) {
    await notifee.createChannel({
      id: cfg.id,
      name: cfg.name,
      importance: cat === 'overdue' ? AndroidImportance.HIGH : AndroidImportance.DEFAULT,
      sound: soundOverrides?.[cat] ?? cfg.defaultSound,
      vibration: true,
    });
  }
}

/**
 * Schedules a local reminder notification.
 * Respects privacy by hiding financial amounts when hidePreview is true.
 * Note: On iOS, pending local notifications are capped at 64 by the OS;
 * on Android 12+, exact alarms require SCHEDULE_EXACT_ALARM permission.
 */
export async function scheduleLocalReminder(params: {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  scheduledAt: Date;
  hidePreview?: boolean;
  sound?: string;
}): Promise<string> {
  const channel = CHANNEL_MAP[params.category];
  const trigger: TimestampTrigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: params.scheduledAt.getTime(),
  };

  const displayBody = params.hidePreview
    ? 'You have an upcoming financial reminder. Open FinTrack to view details.'
    : params.body;

  return notifee.createTriggerNotification(
    {
      id: params.id,
      title: params.title,
      body: displayBody,
      android: {
        channelId: channel.id,
        sound: params.sound ?? channel.defaultSound,
        pressAction: { id: 'default' },
      },
      ios: {
        sound: `${params.sound ?? channel.defaultSound}.wav`,
      },
    },
    trigger,
  );
}

export async function cancelScheduledReminder(notificationId: string): Promise<void> {
  await notifee.cancelNotification(notificationId);
}

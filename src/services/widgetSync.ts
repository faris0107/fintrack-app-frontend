import { MMKV } from 'react-native-mmkv';
import { apiClient } from '../api/client';

const storage = new MMKV({ id: 'fintrack-widget' });
const WIDGET_KEY = 'fintrack_widget_snapshot';

export interface WidgetSnapshot {
  remainingSalaryBalance: number;
  totalMonthlyExpenses: number;
  nextReminder: { id: string; title: string; scheduledAt: string } | null;
  updatedAt: string;
}

export async function syncWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const res = await apiClient.get('/dashboard/widget-snapshot');
    const data = res.data as WidgetSnapshot;
    storage.set(WIDGET_KEY, JSON.stringify(data));
    return data;
  } catch {
    return null;
  }
}

export function getCachedWidgetSnapshot(): WidgetSnapshot | null {
  const raw = storage.getString(WIDGET_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WidgetSnapshot;
  } catch {
    return null;
  }
}

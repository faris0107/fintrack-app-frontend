import { MMKV } from 'react-native-mmkv';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

const storage = new MMKV({ id: 'fintrack-settings' });
const THEME_KEY = 'fintrack_theme_mode';

function loadInitialTheme(): ThemeMode {
  const saved = storage.getString(THEME_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
}

interface SettingsState {
  currencyCode: string;
  currencySymbol: string;
  timezone: string;
  language: string;
  themeMode: ThemeMode;
  biometricEnabled: boolean;
  faceIdEnabled: boolean;
  requireAuthOnReopen: boolean;
  hideNotificationPreviews: boolean;
  updateSettings: (partial: Partial<Omit<SettingsState, 'updateSettings'>>) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  currencyCode: 'INR',
  currencySymbol: '₹',
  timezone: 'Asia/Kolkata',
  language: 'en',
  themeMode: loadInitialTheme(),
  biometricEnabled: false,
  faceIdEnabled: false,
  requireAuthOnReopen: true,
  hideNotificationPreviews: true,
  updateSettings: (partial) => {
    if (partial.themeMode) {
      storage.set(THEME_KEY, partial.themeMode);
    }
    set((state) => ({ ...state, ...partial }));
  },
}));

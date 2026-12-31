import { MMKV } from 'react-native-mmkv';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

const storage = new MMKV({ id: 'fintrack-settings' });
const THEME_KEY = 'fintrack_theme_mode';
const BIOMETRIC_KEY = 'fintrack_biometric_enabled';
const FACE_ID_KEY = 'fintrack_face_id_enabled';
const REQUIRE_AUTH_KEY = 'fintrack_require_auth_reopen';
const HIDE_PREVIEWS_KEY = 'fintrack_hide_notification_previews';

function loadInitialTheme(): ThemeMode {
  const saved = storage.getString(THEME_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
}

function loadBool(key: string, fallback: boolean): boolean {
  return storage.contains(key) ? Boolean(storage.getBoolean(key)) : fallback;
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
  biometricEnabled: loadBool(BIOMETRIC_KEY, true),
  faceIdEnabled: loadBool(FACE_ID_KEY, false),
  requireAuthOnReopen: loadBool(REQUIRE_AUTH_KEY, true),
  hideNotificationPreviews: loadBool(HIDE_PREVIEWS_KEY, true),
  updateSettings: (partial) => {
    if (partial.themeMode) {
      storage.set(THEME_KEY, partial.themeMode);
    }
    if (partial.biometricEnabled !== undefined) {
      storage.set(BIOMETRIC_KEY, partial.biometricEnabled);
    }
    if (partial.faceIdEnabled !== undefined) {
      storage.set(FACE_ID_KEY, partial.faceIdEnabled);
    }
    if (partial.requireAuthOnReopen !== undefined) {
      storage.set(REQUIRE_AUTH_KEY, partial.requireAuthOnReopen);
    }
    if (partial.hideNotificationPreviews !== undefined) {
      storage.set(HIDE_PREVIEWS_KEY, partial.hideNotificationPreviews);
    }
    set((state) => ({ ...state, ...partial }));
  },
}));

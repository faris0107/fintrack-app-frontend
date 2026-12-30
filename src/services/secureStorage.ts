import * as Keychain from 'react-native-keychain';

const TOKEN_SERVICE = 'com.fintrack.auth.tokens';
const ENCRYPTION_SERVICE = 'com.fintrack.mmkv.key';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export async function saveAuthTokens(tokens: StoredTokens): Promise<void> {
  await Keychain.setGenericPassword('fintrack_session', JSON.stringify(tokens), {
    service: TOKEN_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function loadAuthTokens(): Promise<StoredTokens | null> {
  const creds = await Keychain.getGenericPassword({ service: TOKEN_SERVICE });
  if (!creds) return null;
  try {
    return JSON.parse(creds.password) as StoredTokens;
  } catch {
    return null;
  }
}

export async function clearAuthTokens(): Promise<void> {
  await Keychain.resetGenericPassword({ service: TOKEN_SERVICE });
}

export async function getOrCreateLocalEncryptionKey(): Promise<string> {
  const existing = await Keychain.getGenericPassword({ service: ENCRYPTION_SERVICE });
  if (existing) return existing.password;
  const key = `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  await Keychain.setGenericPassword('mmkv_key', key, {
    service: ENCRYPTION_SERVICE,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return key;
}

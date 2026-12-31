import { Alert } from 'react-native';

export function apiErrorMessage(err: any, fallback: string): string {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join('\n');
  if (msg) return msg;
  return err?.response ? fallback : 'Could not reach the server. Check your connection and try again.';
}

/**
 * Tells the user what happened to a failed save. Returns true when the request was
 * queued for automatic retry, so the form should close instead of being resubmitted.
 */
export function reportSaveError(err: any, fallback: string): boolean {
  if (err?.queuedOffline) {
    Alert.alert('Saved Offline', 'This will sync when you reopen the app with a connection.');
    return true;
  }
  Alert.alert('Error', apiErrorMessage(err, fallback));
  return false;
}

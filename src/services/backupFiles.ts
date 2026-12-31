import { Alert } from 'react-native';
import DocumentPicker, { isCancel, types } from 'react-native-document-picker';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { useBackupStore } from '../store/backupStore';

const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Backup files are encrypted JSON; returns null for anything else. */
export function parseBackupFile(text: string): object | null {
  try {
    const value = JSON.parse(text);
    return value && typeof value.ciphertextBase64 === 'string' ? value : null;
  } catch {
    return null;
  }
}

/** Opens the system sheet to save the encrypted backup to Files, Drive or another app. */
export async function shareBackupFile(fileName: string, envelope: object): Promise<void> {
  const path = `${RNFS.CachesDirectoryPath}/${fileName}`;
  await RNFS.writeFile(path, JSON.stringify(envelope), 'utf8');
  // The file stays in the app's cache: the receiving app may still be reading it after this returns
  await Share.open({ url: `file://${path}`, type: 'application/json', failOnCancel: false });
}

/** Lets the user choose a backup file; it is held in the backup store until they confirm. */
export async function pickBackupFile(): Promise<void> {
  let copy: string | undefined;
  try {
    const file = await DocumentPicker.pickSingle({ type: [types.allFiles], copyTo: 'cachesDirectory' });
    if (!file.fileCopyUri) throw new Error('The file could not be copied');
    copy = decodeURIComponent(file.fileCopyUri.replace(/^file:\/\//, ''));
    const tooLarge = (file.size ?? 0) > MAX_FILE_BYTES;
    const envelope = tooLarge ? null : parseBackupFile(await RNFS.readFile(copy, 'utf8'));
    if (envelope) useBackupStore.getState().setPicked({ name: file.name ?? 'backup file', envelope });
    else Alert.alert('Restore Backup', 'This is not a FinTrack backup file.');
  } catch (err) {
    if (!isCancel(err)) Alert.alert('Restore Backup', 'Could not read this file. Please try again.');
  } finally {
    if (copy) await RNFS.unlink(copy).catch(() => undefined);
  }
}

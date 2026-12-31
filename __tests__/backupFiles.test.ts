import { Alert } from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import RNFS from 'react-native-fs';
import { parseBackupFile, pickBackupFile } from '../src/services/backupFiles';
import { useBackupStore } from '../src/store/backupStore';

jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
jest.mock('react-native-share', () => ({ __esModule: true, default: { open: jest.fn() } }));
jest.mock('react-native-fs', () => ({
  __esModule: true,
  default: { readFile: jest.fn(), unlink: jest.fn(async () => undefined) },
}));
jest.mock('react-native-document-picker', () => ({
  __esModule: true,
  default: { pickSingle: jest.fn() },
  types: { allFiles: '*/*' },
  isCancel: (err: any) => err?.code === 'CANCELLED',
}));

const pickSingle = DocumentPicker.pickSingle as jest.Mock;
const readFile = RNFS.readFile as unknown as jest.Mock;
const envelope = { version: '2.0', ciphertextBase64: 'abc' };

describe('backup files', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useBackupStore.getState().setPicked(null);
    pickSingle.mockResolvedValue({ name: 'my backup.json', size: 100, fileCopyUri: 'file:///cache/my%20backup.json' });
  });

  it('recognises only FinTrack backups', () => {
    expect(parseBackupFile(JSON.stringify(envelope))).toEqual(envelope);
    for (const text of ['', 'hello', 'null', '[]', '{"a":1}']) expect(parseBackupFile(text)).toBeNull();
  });

  it('holds the chosen file until the user confirms, and removes the temporary copy', async () => {
    readFile.mockResolvedValue(JSON.stringify(envelope));
    await pickBackupFile();
    expect(useBackupStore.getState().picked).toEqual({ name: 'my backup.json', envelope });
    expect(RNFS.unlink).toHaveBeenCalledWith('/cache/my backup.json');
  });

  it('explains when the file is something else', async () => {
    readFile.mockResolvedValue('%PDF-1.7');
    await pickBackupFile();
    expect(useBackupStore.getState().picked).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('Restore Backup', 'This is not a FinTrack backup file.');
    expect(RNFS.unlink).toHaveBeenCalled();
  });

  it('says nothing when the user cancels', async () => {
    pickSingle.mockRejectedValue({ code: 'CANCELLED' });
    await pickBackupFile();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

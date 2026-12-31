import { Alert } from 'react-native';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import RNFS from 'react-native-fs';
import { ImagePickerResponse, launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { useReceiptStore } from '../store/receiptStore';
import { localDay } from '../utils/forms';
import { parseReceipt, toRows } from './receiptParser';

/** Removes the picker's temporary copy; never touches the user's own photo. */
async function deleteTemporaryCopy(uri: string): Promise<void> {
  const path = decodeURIComponent(uri.replace(/^file:\/\//, ''));
  if (path.includes('/cache/') || path.startsWith(RNFS.TemporaryDirectoryPath)) {
    await RNFS.unlink(path).catch(() => undefined);
  }
}

function pickerProblem(result: ImagePickerResponse): string | null {
  if (!result.errorCode) return null;
  if (result.errorCode === 'camera_unavailable') return 'No camera is available on this device.';
  if (result.errorCode === 'permission') return 'Allow camera or photo access in Settings, then try again.';
  return 'Could not open the photo. Please try again.';
}

/** Reads a receipt on the phone itself; the photo is not uploaded or kept. */
export async function scanReceipt(from: 'camera' | 'gallery'): Promise<void> {
  const { begin, finish } = useReceiptStore.getState();
  const scanId = begin();
  let uri: string | undefined;
  try {
    const options = { mediaType: 'photo', selectionLimit: 1, quality: 1 } as const;
    const result = await (from === 'camera'
      ? launchCamera({ ...options, saveToPhotos: false })
      : launchImageLibrary(options));
    const problem = pickerProblem(result);
    if (problem) Alert.alert('Scan Receipt', problem);

    uri = result.assets?.[0]?.uri;
    if (problem || !uri) {
      finish(scanId, null);
      return;
    }

    const { blocks } = await TextRecognition.recognize(uri);
    const receipt = parseReceipt(toRows(blocks.flatMap((b) => b.lines)), localDay());
    finish(scanId, receipt);
  } catch {
    finish(scanId, null);
    Alert.alert('Scan Receipt', 'Could not read this photo. Please try again.');
  } finally {
    if (uri) await deleteTemporaryCopy(uri);
  }
}

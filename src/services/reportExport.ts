import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { apiClient, BASE_URL } from '../api/client';
import { loadAuthTokens } from './secureStorage';

const FORMATS = {
  pdf: { ext: 'pdf', mime: 'application/pdf' },
  excel: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
};

/** Downloads the report into the app's private cache and opens the system share/save sheet. */
export async function exportReport(format: keyof typeof FORMATS): Promise<void> {
  const { ext, mime } = FORMATS[format];
  const path = `${RNFS.CachesDirectoryPath}/fintrack_report.${ext}`;

  const download = async () => {
    const tokens = await loadAuthTokens();
    const { promise } = RNFS.downloadFile({
      fromUrl: `${BASE_URL}/reports/export/${format}`,
      toFile: path,
      headers: {
        Authorization: `Bearer ${tokens?.accessToken ?? ''}`,
        'ngrok-skip-browser-warning': 'true',
      },
    });
    return (await promise).statusCode;
  };

  let status = await download();
  if (status === 401) {
    // The download bypasses apiClient, so use a normal request to refresh the access token
    await apiClient.get('/users/me');
    status = await download();
  }
  if (status !== 200) throw new Error(`Report download failed (${status})`);

  await Share.open({ url: `file://${path}`, type: mime, failOnCancel: false });
}

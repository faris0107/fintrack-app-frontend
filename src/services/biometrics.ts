import ReactNativeBiometrics, { BiometryTypes } from 'react-native-biometrics';

const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: false });

export interface BiometricSupport {
  available: boolean;
  biometryType: 'FaceID' | 'TouchID' | 'Biometrics' | null;
}

/**
 * Queries native Keychain/Keystore biometric availability.
 * Never transmits or stores biometric templates on the server.
 */
export async function checkBiometricSupport(): Promise<BiometricSupport> {
  const { available, biometryType } = await rnBiometrics.isSensorAvailable();
  if (!available) {
    return { available: false, biometryType: null };
  }
  if (biometryType === BiometryTypes.FaceID) {
    return { available: true, biometryType: 'FaceID' };
  }
  if (biometryType === BiometryTypes.TouchID) {
    return { available: true, biometryType: 'TouchID' };
  }
  return { available: true, biometryType: 'Biometrics' };
}

export async function authenticateWithBiometrics(promptMessage = 'Unlock FinTrack'): Promise<boolean> {
  try {
    const { success } = await rnBiometrics.simplePrompt({
      promptMessage,
      cancelButtonText: 'Use Password',
    });
    return success;
  } catch {
    return false;
  }
}

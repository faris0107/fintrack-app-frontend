import JailMonkey from 'jail-monkey';

export interface DeviceSecurityStatus {
  isCompromised: boolean;
  reasons: string[];
}

export function checkDeviceSecurity(): DeviceSecurityStatus {
  const reasons: string[] = [];
  try {
    if (JailMonkey.isJailBroken()) {
      reasons.push('Device appears to be rooted or jailbroken.');
    }
    if (JailMonkey.hookDetected()) {
      reasons.push('Runtime hooking framework detected.');
    }
  } catch {
    // Native module unavailable in unit test environment
  }
  return {
    isCompromised: reasons.length > 0,
    reasons,
  };
}

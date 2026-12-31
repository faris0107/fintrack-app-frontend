import { create } from 'zustand';
import { ParsedReceipt } from '../services/receiptParser';

interface ReceiptState {
  scanId: number;
  status: 'idle' | 'working' | 'ready';
  receipt: ParsedReceipt | null;
  begin: () => number;
  /** Ignored when the scan was cancelled or the user signed out meanwhile. */
  finish: (scanId: number, receipt: ParsedReceipt | null) => void;
  clear: () => void;
}

/**
 * Kept outside the screen because opening the camera sends the app to the background, which locks
 * it and unmounts every screen. The scan is shown once the user has unlocked. Never written to disk.
 */
export const useReceiptStore = create<ReceiptState>((set, get) => ({
  scanId: 0,
  status: 'idle',
  receipt: null,
  begin: () => {
    const scanId = get().scanId + 1;
    set({ scanId, status: 'working', receipt: null });
    return scanId;
  },
  finish: (scanId, receipt) => {
    if (get().scanId !== scanId || get().status !== 'working') return;
    set({ status: receipt ? 'ready' : 'idle', receipt });
  },
  clear: () => set((s) => ({ scanId: s.scanId + 1, status: 'idle', receipt: null })),
}));

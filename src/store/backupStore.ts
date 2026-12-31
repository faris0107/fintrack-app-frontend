import { create } from 'zustand';

interface BackupState {
  /** Backup file the user chose and has not confirmed yet. */
  picked: { name: string; envelope: object } | null;
  setPicked: (picked: BackupState['picked']) => void;
}

/**
 * Kept outside the screen because opening the file picker sends the app to the background, which
 * can lock it and unmount every screen. Never written to disk.
 */
export const useBackupStore = create<BackupState>((set) => ({
  picked: null,
  setPicked: (picked) => set({ picked }),
}));

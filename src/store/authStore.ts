import { create } from 'zustand';
import { clearAuthTokens, loadAuthTokens, saveAuthTokens } from '../services/secureStorage';
import { useBackupStore } from './backupStore';
import { useReceiptStore } from './receiptStore';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: string;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  isHydrated: boolean;
  setSession: (user: AuthUser, accessToken: string, refreshToken: string) => Promise<void>;
  setLocked: (locked: boolean) => void;
  hydrate: () => Promise<void>;
  logoutLocal: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLocked: false,
  isHydrated: false,

  setSession: async (user, accessToken, refreshToken) => {
    await saveAuthTokens({ accessToken, refreshToken });
    set({ user, isAuthenticated: true, isLocked: false });
  },

  setLocked: (locked) => set({ isLocked: locked }),

  hydrate: async () => {
    const tokens = await loadAuthTokens();
    set({
      isAuthenticated: !!tokens?.refreshToken,
      isLocked: !!tokens?.refreshToken,
      isHydrated: true,
    });
  },

  logoutLocal: async () => {
    useReceiptStore.getState().clear();
    useBackupStore.getState().setPicked(null);
    await clearAuthTokens();
    set({ user: null, isAuthenticated: false, isLocked: false });
  },
}));

import { create } from 'zustand';

import type { AuthUser } from '@/types';

/**
 * Account state. Not persisted in Zustand: the Supabase client persists the
 * auth session in AsyncStorage, and the root layout restores it on launch.
 */
export interface AuthState {
  user: AuthUser | null;
  /** True after the initial session restore has finished. */
  initialized: boolean;
  setUser: (user: AuthUser | null) => void;
  setInitialized: (initialized: boolean) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  initialized: false,
  setUser: (user) => set({ user }),
  setInitialized: (initialized) => set({ initialized }),
  reset: () => set({ user: null, initialized: true }),
}));

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { DEFAULT_SETTINGS, PERSIST_VERSION } from '@/constants/defaults';
import { nowIso } from '@/lib/ids';
import type { QuietHours, Settings } from '@/types';

import { STORAGE_KEYS, createDosewellStorage } from './storage';
import { useSyncStore } from './syncStore';

interface SettingsPersisted {
  settings: Settings;
}

export interface SettingsState extends SettingsPersisted {
  hydrated: boolean;
  updateSettings: (patch: Partial<Settings>) => void;
  setQuietHours: (patch: Partial<QuietHours>) => void;
  acceptDisclaimer: () => void;
  completeOnboarding: () => void;
  /** Fills home/tracked time zones on first launch. Does not enqueue sync. */
  initializeTimeZones: (deviceTimeZone: string) => void;
  reset: () => void;
}

function mergeWithDefaults(persisted: Partial<Settings> | undefined): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...persisted,
    quietHours: {
      ...DEFAULT_SETTINGS.quietHours,
      ...(persisted?.quietHours ?? {}),
    },
  };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      settings: { ...DEFAULT_SETTINGS },
      hydrated: false,

      updateSettings: (patch) => {
        const previous = get().settings;
        const next: Settings = {
          ...previous,
          ...patch,
          quietHours: patch.quietHours ? { ...previous.quietHours, ...patch.quietHours } : previous.quietHours,
        };
        set({ settings: next });
        useSyncStore.getState().enqueue({
          entity: 'settings',
          entityId: 'settings',
          operation: 'upsert',
          updatedAt: nowIso(),
        });
      },

      setQuietHours: (patch) => {
        const previous = get().settings;
        const next: Settings = {
          ...previous,
          quietHours: { ...previous.quietHours, ...patch },
        };
        set({ settings: next });
        useSyncStore.getState().enqueue({
          entity: 'settings',
          entityId: 'settings',
          operation: 'upsert',
          updatedAt: nowIso(),
        });
      },

      acceptDisclaimer: () => {
        get().updateSettings({
          disclaimerAcceptedAt: nowIso(),
        });
      },

      completeOnboarding: () => {
        get().updateSettings({ onboardingDone: true });
      },

      initializeTimeZones: (deviceTimeZone) => {
        const previous = get().settings;
        if (!deviceTimeZone) return;
        if (previous.homeTimeZone && previous.trackedTimeZone) return;
        set({
          settings: {
            ...previous,
            homeTimeZone: previous.homeTimeZone || deviceTimeZone,
            trackedTimeZone: previous.trackedTimeZone || deviceTimeZone,
          },
        });
      },

      reset: () => {
        set({ settings: { ...DEFAULT_SETTINGS, quietHours: { ...DEFAULT_SETTINGS.quietHours } } });
      },
    }),
    {
      name: STORAGE_KEYS.settings,
      version: PERSIST_VERSION,
      storage: createDosewellStorage<SettingsPersisted>(),
      partialize: (state): SettingsPersisted => ({ settings: state.settings }),
      merge: (persisted, current) => {
        const stored = persisted as Partial<SettingsPersisted> | undefined;
        return {
          ...current,
          settings: mergeWithDefaults(stored?.settings),
        };
      },
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('[settings] could not restore saved settings');
        useSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);

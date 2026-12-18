import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage, type PersistStorage } from 'zustand/middleware';

/**
 * AsyncStorage keys. All local stores live under the "dosewell." prefix so
 * "Delete all data" can remove them precisely.
 */
export const STORAGE_KEYS = {
  medications: 'dosewell.medications.v1',
  doseLogs: 'dosewell.doseLogs.v1',
  settings: 'dosewell.settings.v1',
  sync: 'dosewell.sync.v1',
  caregivers: 'dosewell.caregivers.v1',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

/** Creates a JSON storage adapter backed by AsyncStorage for a persisted slice. */
export function createDosewellStorage<T>(): PersistStorage<T> {
  const storage = createJSONStorage<T>(() => AsyncStorage);
  if (!storage) {
    throw new Error('AsyncStorage is not available on this platform');
  }
  return storage;
}

/** Removes every persisted Dosewell key from AsyncStorage. */
export async function clearAllPersistedKeys(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
}

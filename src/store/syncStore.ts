import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { PERSIST_VERSION } from '@/constants/defaults';
import { newId, nowIso } from '@/lib/ids';
import type { IsoDateTime, OutboxItem, SyncEntity, SyncOperationType, SyncStatus, UUID } from '@/types';

import { STORAGE_KEYS, createDosewellStorage } from './storage';

export interface EnqueueInput {
  entity: SyncEntity;
  entityId: string;
  operation: SyncOperationType;
  updatedAt?: IsoDateTime;
}

interface SyncPersisted {
  outbox: OutboxItem[];
  lastSyncedAt: IsoDateTime | null;
}

export interface SyncState extends SyncPersisted {
  status: SyncStatus;
  lastError: string | null;
  hydrated: boolean;
  /** Adds an operation, replacing any earlier operation for the same row. */
  enqueue: (input: EnqueueInput) => void;
  removeItems: (ids: readonly UUID[]) => void;
  markAttempt: (ids: readonly UUID[]) => void;
  setStatus: (status: SyncStatus, error?: string | null) => void;
  setLastSyncedAt: (iso: IsoDateTime) => void;
  reset: () => void;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (set, get) => ({
      outbox: [],
      lastSyncedAt: null,
      status: 'idle',
      lastError: null,
      hydrated: false,

      enqueue: (input) => {
        const updatedAt = input.updatedAt ?? nowIso();
        set((state) => {
          const rest = state.outbox.filter(
            (item) => !(item.entity === input.entity && item.entityId === input.entityId),
          );
          const item: OutboxItem = {
            id: newId(),
            entity: input.entity,
            entityId: input.entityId,
            operation: input.operation,
            updatedAt,
            createdAt: nowIso(),
            attempts: 0,
          };
          return { outbox: [...rest, item] };
        });
      },

      removeItems: (ids) => {
        if (ids.length === 0) return;
        const remove = new Set(ids);
        set((state) => ({ outbox: state.outbox.filter((item) => !remove.has(item.id)) }));
      },

      markAttempt: (ids) => {
        if (ids.length === 0) return;
        const touched = new Set(ids);
        set((state) => ({
          outbox: state.outbox.map((item) =>
            touched.has(item.id) ? { ...item, attempts: item.attempts + 1 } : item,
          ),
        }));
      },

      setStatus: (status, error = null) => {
        set({ status, lastError: error });
      },

      setLastSyncedAt: (iso) => {
        set({ lastSyncedAt: iso });
      },

      reset: () => {
        const hydrated = get().hydrated;
        set({
          outbox: [],
          lastSyncedAt: null,
          status: 'idle',
          lastError: null,
          hydrated,
        });
      },
    }),
    {
      name: STORAGE_KEYS.sync,
      version: PERSIST_VERSION,
      storage: createDosewellStorage<SyncPersisted>(),
      partialize: (state): SyncPersisted => ({
        outbox: state.outbox,
        lastSyncedAt: state.lastSyncedAt,
      }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          // No health data in logs.
          console.warn('[sync] could not restore saved sync state');
        }
        useSyncStore.setState({ hydrated: true });
      },
    },
  ),
);

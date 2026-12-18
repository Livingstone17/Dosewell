import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { PERSIST_VERSION } from '@/constants/defaults';
import { newId, nowIso } from '@/lib/ids';
import type {
  IsoDateTime,
  Medication,
  MedicationUpdate,
  NewMedicationInput,
  Supply,
  UUID,
} from '@/types';

import { STORAGE_KEYS, createDosewellStorage } from './storage';
import { useSyncStore } from './syncStore';

interface MedicationPersisted {
  medications: Record<UUID, Medication>;
}

export interface MedicationState extends MedicationPersisted {
  hydrated: boolean;
  addMedication: (input: NewMedicationInput) => Medication;
  updateMedication: (id: UUID, patch: MedicationUpdate) => void;
  setPaused: (id: UUID, paused: boolean) => void;
  deleteMedication: (id: UUID) => void;
  /** Sets a new supply count (refill or first entry). */
  setSupply: (id: UUID, supply: Supply | undefined) => void;
  /** Decreases remaining by one. Returns true when the low threshold was just crossed. */
  decrementSupply: (id: UUID, amount?: number) => boolean;
  /** Increases remaining by one (undo of a taken dose). Never exceeds the max. */
  incrementSupply: (id: UUID, amount?: number) => void;
  setSharedWithCaregivers: (id: UUID, shared: boolean) => void;
  /** Union merge used by sync pull; never enqueues outbox items. */
  applyRemoteMedications: (remote: readonly Medication[]) => void;
  reset: () => void;
}

function enqueueMedication(id: UUID, operation: 'upsert' | 'delete', updatedAt: IsoDateTime): void {
  useSyncStore.getState().enqueue({ entity: 'medication', entityId: id, operation, updatedAt });
}

export const useMedicationStore = create<MedicationState>()(
  persist(
    (set, get) => ({
      medications: {},
      hydrated: false,

      addMedication: (input) => {
        const timestamp = nowIso();
        const medication: Medication = {
          ...input,
          id: newId(),
          name: input.name.trim(),
          strength: input.strength.trim(),
          notes: input.notes.trim(),
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        set((state) => ({
          medications: { ...state.medications, [medication.id]: medication },
        }));
        enqueueMedication(medication.id, 'upsert', timestamp);
        return medication;
      },

      updateMedication: (id, patch) => {
        const existing = get().medications[id];
        if (!existing) return;
        const timestamp = nowIso();
        const next: Medication = {
          ...existing,
          ...patch,
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: timestamp,
        };
        set((state) => ({ medications: { ...state.medications, [id]: next } }));
        enqueueMedication(id, 'upsert', timestamp);
      },

      setPaused: (id, paused) => {
        get().updateMedication(id, { paused });
      },

      deleteMedication: (id) => {
        const existing = get().medications[id];
        if (!existing || existing.deletedAt) return;
        const timestamp = nowIso();
        const next: Medication = {
          ...existing,
          paused: true,
          deletedAt: timestamp,
          updatedAt: timestamp,
        };
        set((state) => ({ medications: { ...state.medications, [id]: next } }));
        enqueueMedication(id, 'delete', timestamp);
      },

      setSupply: (id, supply) => {
        const existing = get().medications[id];
        if (!existing) return;
        const normalized: Supply | undefined = supply
          ? {
              remaining: Math.max(0, Math.floor(supply.remaining)),
              lowThreshold: Math.max(0, Math.floor(supply.lowThreshold)),
            }
          : undefined;
        get().updateMedication(id, { supply: normalized });
      },

      decrementSupply: (id, amount = 1) => {
        const existing = get().medications[id];
        if (!existing?.supply) return false;
        const before = existing.supply.remaining;
        const after = Math.max(0, before - Math.max(0, amount));
        if (after === before) return false;
        const timestamp = nowIso();
        const next: Medication = {
          ...existing,
          supply: { ...existing.supply, remaining: after },
          updatedAt: timestamp,
        };
        set((state) => ({ medications: { ...state.medications, [id]: next } }));
        enqueueMedication(id, 'upsert', timestamp);
        const threshold = existing.supply.lowThreshold;
        return before > threshold && after <= threshold;
      },

      incrementSupply: (id, amount = 1) => {
        const existing = get().medications[id];
        if (!existing?.supply) return;
        const after = existing.supply.remaining + Math.max(0, amount);
        if (after === existing.supply.remaining) return;
        const timestamp = nowIso();
        const next: Medication = {
          ...existing,
          supply: { ...existing.supply, remaining: after },
          updatedAt: timestamp,
        };
        set((state) => ({ medications: { ...state.medications, [id]: next } }));
        enqueueMedication(id, 'upsert', timestamp);
      },

      setSharedWithCaregivers: (id, shared) => {
        get().updateMedication(id, { sharedWithCaregivers: shared });
      },

      applyRemoteMedications: (remote) => {
        const current = get().medications;
        let changed = false;
        const next: Record<UUID, Medication> = { ...current };
        for (const incoming of remote) {
          const local = current[incoming.id];
          if (!local || incoming.updatedAt > local.updatedAt) {
            if (!local || JSON.stringify(local) !== JSON.stringify(incoming)) {
              next[incoming.id] = incoming;
              changed = true;
            }
          }
        }
        if (changed) set({ medications: next });
      },

      reset: () => {
        set({ medications: {} });
      },
    }),
    {
      name: STORAGE_KEYS.medications,
      version: PERSIST_VERSION,
      storage: createDosewellStorage<MedicationPersisted>(),
      partialize: (state): MedicationPersisted => ({ medications: state.medications }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('[medications] could not restore saved data');
        useMedicationStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Active (not soft-deleted) medications as a list. */
export function selectActiveMedications(state: MedicationState): Medication[] {
  return Object.values(state.medications).filter((m) => !m.deletedAt);
}

/** Active medications sorted by name, then id, for stable lists. */
export function sortMedicationsByName(medications: readonly Medication[]): Medication[] {
  return [...medications].sort((a, b) => {
    const byName = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    return byName !== 0 ? byName : a.id.localeCompare(b.id);
  });
}

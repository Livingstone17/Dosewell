import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { PERSIST_VERSION } from '@/constants/defaults';
import { newId, nowIso } from '@/lib/ids';
import { doseSlotId } from '@/lib/uuid';
import type { DoseLog, DoseSlot, DoseStatus, IsoDateTime, UUID } from '@/types';

import { useMedicationStore } from './medicationStore';
import { STORAGE_KEYS, createDosewellStorage } from './storage';
import { useSyncStore } from './syncStore';

type LoggedStatus = Extract<DoseStatus, 'taken' | 'skipped' | 'missed'>;

interface DoseLogPersisted {
  logs: Record<UUID, DoseLog>;
}

export interface LogDoseInput {
  medicationId: UUID;
  /** Null for as-needed or unscheduled entries. */
  scheduledFor: IsoDateTime | null;
  status: LoggedStatus;
  loggedAt?: IsoDateTime;
  note?: string;
  /** Optional explicit id; otherwise deterministic for scheduled doses. */
  id?: UUID;
}

export interface LogDoseResult {
  log: DoseLog;
  /** False when the same action was already applied (duplicate tap). */
  changed: boolean;
  /** True when this change crossed the medication's low-supply threshold. */
  supplyLow: boolean;
}

export interface UpdateLogPatch {
  status?: LoggedStatus;
  loggedAt?: IsoDateTime | null;
  note?: string | null;
}

export interface DoseLogState extends DoseLogPersisted {
  hydrated: boolean;
  /**
   * Materializes pending logs for scheduled occurrences. Deterministic ids make
   * this idempotent, so it is safe to call on every reschedule and sync.
   * Pending slots are uploaded by slot sync, not by the outbox.
   */
  ensurePendingSlots: (occurrences: readonly DoseSlot[]) => void;
  /**
   * Soft-deletes future pending logs that are no longer scheduled (for example
   * after editing, pausing, or deleting a medication). Returns how many changed.
   */
  prunePendingSlots: (validSlotIds: ReadonlySet<UUID>, now: Date) => number;
  logDose: (input: LogDoseInput) => LogDoseResult;
  logAsNeeded: (input: { medicationId: UUID; loggedAt?: IsoDateTime; note?: string }) => LogDoseResult;
  markTaken: (medicationId: UUID, scheduledFor: IsoDateTime, loggedAt?: IsoDateTime) => LogDoseResult;
  markSkipped: (medicationId: UUID, scheduledFor: IsoDateTime, note?: string) => LogDoseResult;
  markMissed: (medicationId: UUID, scheduledFor: IsoDateTime) => LogDoseResult;
  snoozeDose: (logId: UUID, snoozedUntil: IsoDateTime) => void;
  /** Marks pending/snoozed doses past grace as missed. Idempotent. */
  recordMissedDoses: (graceMinutes: number, now?: Date) => number;
  updateLog: (logId: UUID, patch: UpdateLogPatch) => void;
  /** Undo: soft-deletes a log and restores supply when it was taken. */
  softDeleteLog: (logId: UUID) => void;
  /** Union merge used by sync pull; never enqueues outbox items. */
  applyRemoteLogs: (remote: readonly DoseLog[]) => void;
  reset: () => void;
}

function enqueueLog(id: UUID, operation: 'upsert' | 'delete', updatedAt: IsoDateTime): void {
  useSyncStore.getState().enqueue({ entity: 'doseLog', entityId: id, operation, updatedAt });
}

/**
 * Applies supply changes for a status transition and returns true when the low
 * threshold was crossed. Supply only moves for medications that track supply.
 */
function adjustSupplyForStatusChange(
  medicationId: UUID,
  previous: DoseStatus | null,
  next: DoseStatus,
): boolean {
  const medStore = useMedicationStore.getState();
  if (next === 'taken' && previous !== 'taken') {
    return medStore.decrementSupply(medicationId, 1);
  }
  if (previous === 'taken' && next !== 'taken') {
    medStore.incrementSupply(medicationId, 1);
  }
  return false;
}

export const useDoseLogStore = create<DoseLogState>()(
  persist(
    (set, get) => ({
      logs: {},
      hydrated: false,

      ensurePendingSlots: (occurrences) => {
        const current = get().logs;
        let changed = false;
        const next = { ...current };
        const timestamp = nowIso();
        for (const slot of occurrences) {
          const id = doseSlotId(slot.medicationId, slot.scheduledFor);
          const existing = current[id];
          if (existing) {
            // Revive a soft-deleted slot if the schedule exists again.
            if (existing.deletedAt) {
              next[id] = {
                ...existing,
                status: 'pending',
                deletedAt: null,
                snoozedUntil: null,
                loggedAt: undefined,
                updatedAt: timestamp,
              };
              changed = true;
              enqueueLog(id, 'upsert', timestamp);
            }
            continue;
          }
          next[id] = {
            id,
            medicationId: slot.medicationId,
            scheduledFor: slot.scheduledFor,
            status: 'pending',
            updatedAt: timestamp,
          };
          changed = true;
        }
        if (changed) set({ logs: next });
      },

      prunePendingSlots: (validSlotIds, now) => {
        const nowMs = now.getTime();
        const current = get().logs;
        const timestamp = now.toISOString();
        let count = 0;
        const next = { ...current };
        for (const log of Object.values(current)) {
          if (log.deletedAt) continue;
          if (log.status !== 'pending') continue;
          if (!log.scheduledFor) continue;
          if (new Date(log.scheduledFor).getTime() <= nowMs) continue;
          if (validSlotIds.has(log.id)) continue;
          next[log.id] = { ...log, deletedAt: timestamp, updatedAt: timestamp };
          enqueueLog(log.id, 'delete', timestamp);
          count += 1;
        }
        if (count > 0) set({ logs: next });
        return count;
      },

      logDose: (input) => {
        const current = get().logs;
        let existing: DoseLog | undefined;

        if (input.id) existing = current[input.id];
        if (!existing && input.scheduledFor) {
          existing = current[doseSlotId(input.medicationId, input.scheduledFor)];
          if (!existing) {
            existing = Object.values(current).find(
              (l) =>
                !l.deletedAt &&
                l.medicationId === input.medicationId &&
                l.scheduledFor === input.scheduledFor,
            );
          }
        }

        // Idempotent: repeating the same action returns the stored log.
        if (existing && !existing.deletedAt && existing.status === input.status) {
          return { log: existing, changed: false, supplyLow: false };
        }

        const timestamp = nowIso();
        const previousStatus: DoseStatus | null =
          existing && !existing.deletedAt ? existing.status : null;
        const loggedAt =
          input.status === 'missed' ? undefined : (input.loggedAt ?? timestamp);
        const id =
          existing?.id ??
          input.id ??
          (input.scheduledFor
            ? doseSlotId(input.medicationId, input.scheduledFor)
            : newId());

        const log: DoseLog = {
          id,
          medicationId: existing?.medicationId ?? input.medicationId,
          scheduledFor: existing?.scheduledFor ?? input.scheduledFor,
          loggedAt,
          status: input.status,
          note: input.note ?? existing?.note,
          snoozedUntil: null,
          updatedAt: timestamp,
          deletedAt: null,
        };

        set((state) => ({ logs: { ...state.logs, [id]: log } }));
        const supplyLow = adjustSupplyForStatusChange(log.medicationId, previousStatus, input.status);
        enqueueLog(id, 'upsert', timestamp);
        return { log, changed: true, supplyLow };
      },

      logAsNeeded: (input) => {
        const timestamp = nowIso();
        const id = newId();
        const log: DoseLog = {
          id,
          medicationId: input.medicationId,
          scheduledFor: null,
          loggedAt: input.loggedAt ?? timestamp,
          status: 'taken',
          note: input.note,
          updatedAt: timestamp,
          deletedAt: null,
        };
        set((state) => ({ logs: { ...state.logs, [id]: log } }));
        const supplyLow = adjustSupplyForStatusChange(input.medicationId, null, 'taken');
        enqueueLog(id, 'upsert', timestamp);
        return { log, changed: true, supplyLow };
      },

      markTaken: (medicationId, scheduledFor, loggedAt) =>
        get().logDose({ medicationId, scheduledFor, status: 'taken', loggedAt }),

      markSkipped: (medicationId, scheduledFor, note) =>
        get().logDose({ medicationId, scheduledFor, status: 'skipped', note }),

      markMissed: (medicationId, scheduledFor) =>
        get().logDose({ medicationId, scheduledFor, status: 'missed' }),

      snoozeDose: (logId, snoozedUntil) => {
        const existing = get().logs[logId];
        if (!existing || existing.deletedAt) return;
        if (existing.status === 'taken' || existing.status === 'skipped' || existing.status === 'missed') {
          return;
        }
        const timestamp = nowIso();
        const next: DoseLog = {
          ...existing,
          status: 'snoozed',
          snoozedUntil,
          updatedAt: timestamp,
        };
        set((state) => ({ logs: { ...state.logs, [logId]: next } }));
        enqueueLog(logId, 'upsert', timestamp);
      },

      recordMissedDoses: (graceMinutes, now = new Date()) => {
        const nowMs = now.getTime();
        const graceMs = Math.max(0, graceMinutes) * 60_000;
        const timestamp = now.toISOString();
        const current = get().logs;
        const next = { ...current };
        let count = 0;

        for (const log of Object.values(current)) {
          if (log.deletedAt) continue;
          if (!log.scheduledFor) continue;
          if (log.status !== 'pending' && log.status !== 'snoozed') continue;
          const scheduledMs = new Date(log.scheduledFor).getTime();
          if (!Number.isFinite(scheduledMs)) continue;
          if (nowMs <= scheduledMs + graceMs) continue;
          // A dose that is still inside its snooze window is not missed yet.
          if (log.status === 'snoozed' && log.snoozedUntil) {
            const snoozedMs = new Date(log.snoozedUntil).getTime();
            if (Number.isFinite(snoozedMs) && snoozedMs > nowMs) continue;
          }
          next[log.id] = {
            ...log,
            status: 'missed',
            snoozedUntil: null,
            updatedAt: timestamp,
          };
          enqueueLog(log.id, 'upsert', timestamp);
          count += 1;
        }

        if (count > 0) set({ logs: next });
        return count;
      },

      updateLog: (logId, patch) => {
        const existing = get().logs[logId];
        if (!existing || existing.deletedAt) return;
        const nextStatus: DoseStatus = patch.status ?? existing.status;
        if (nextStatus === 'pending' || nextStatus === 'snoozed') return;
        const timestamp = nowIso();

        let loggedAt = existing.loggedAt;
        if (nextStatus === 'missed') {
          loggedAt = undefined;
        } else if (patch.loggedAt === null) {
          loggedAt = undefined;
        } else if (patch.loggedAt) {
          loggedAt = patch.loggedAt;
        } else if (!loggedAt) {
          loggedAt = timestamp;
        }

        let note = existing.note;
        if (patch.note === null) note = undefined;
        else if (patch.note !== undefined) note = patch.note;

        const next: DoseLog = {
          ...existing,
          status: nextStatus,
          loggedAt,
          note,
          snoozedUntil: null,
          updatedAt: timestamp,
        };

        set((state) => ({ logs: { ...state.logs, [logId]: next } }));
        if (nextStatus !== existing.status) {
          adjustSupplyForStatusChange(existing.medicationId, existing.status, nextStatus);
        }
        enqueueLog(logId, 'upsert', timestamp);
      },

      softDeleteLog: (logId) => {
        const existing = get().logs[logId];
        if (!existing || existing.deletedAt) return;
        const timestamp = nowIso();
        const next: DoseLog = { ...existing, deletedAt: timestamp, updatedAt: timestamp };
        set((state) => ({ logs: { ...state.logs, [logId]: next } }));
        if (existing.status === 'taken') {
          adjustSupplyForStatusChange(existing.medicationId, 'taken', 'skipped');
        }
        enqueueLog(logId, 'delete', timestamp);
      },

      applyRemoteLogs: (remote) => {
        const current = get().logs;
        let changed = false;
        const next = { ...current };
        for (const incoming of remote) {
          const local = current[incoming.id];
          if (!local || incoming.updatedAt > local.updatedAt) {
            if (!local || JSON.stringify(local) !== JSON.stringify(incoming)) {
              next[incoming.id] = incoming;
              changed = true;
            }
          }
        }
        if (changed) set({ logs: next });
      },

      reset: () => {
        set({ logs: {} });
      },
    }),
    {
      name: STORAGE_KEYS.doseLogs,
      version: PERSIST_VERSION,
      storage: createDosewellStorage<DoseLogPersisted>(),
      partialize: (state): DoseLogPersisted => ({ logs: state.logs }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.warn('[doseLogs] could not restore saved data');
        useDoseLogStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Finds the live log for a medication occurrence, if one exists. */
export function findLogForSlot(
  logs: Record<UUID, DoseLog>,
  medicationId: UUID,
  scheduledFor: IsoDateTime,
): DoseLog | undefined {
  const direct = logs[doseSlotId(medicationId, scheduledFor)];
  if (direct && !direct.deletedAt) return direct;
  return Object.values(logs).find(
    (l) => !l.deletedAt && l.medicationId === medicationId && l.scheduledFor === scheduledFor,
  );
}

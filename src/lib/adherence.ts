/**
 * Pure adherence calculations. No React or platform imports.
 *
 * Rules:
 * - Adherence = taken / scheduled, where scheduled = taken + missed.
 * - Skipped doses are reported separately and never lower adherence.
 * - Pending and future doses are not part of the denominator.
 */

import type { DoseDisplayState, DoseLog, IsoDateTime } from '@/types';

import { DUE_SOON_MINUTES } from '@/constants/defaults';
import { addDaysToDateKey, toDateKeyInTimeZone } from './local-time';

export interface AdherenceSummary {
  taken: number;
  missed: number;
  skipped: number;
  pending: number;
  /** taken + missed */
  scheduled: number;
  /** 0..100, or null when nothing was scheduled in the range. */
  percent: number | null;
}

export function emptyAdherence(): AdherenceSummary {
  return { taken: 0, missed: 0, skipped: 0, pending: 0, scheduled: 0, percent: null };
}

/**
 * Computes the state shown in Today and History for a scheduled dose log.
 * `pending` logs past the grace period show as missed even before the store
 * writes the missed status.
 */
export function getDoseDisplayState(
  log: DoseLog,
  now: Date,
  graceMinutes: number,
  dueSoonMinutes: number = DUE_SOON_MINUTES,
): DoseDisplayState {
  switch (log.status) {
    case 'taken':
      return 'taken';
    case 'skipped':
      return 'skipped';
    case 'missed':
      return 'missed';
    case 'snoozed': {
      if (log.snoozedUntil && new Date(log.snoozedUntil).getTime() > now.getTime()) {
        return 'snoozed';
      }
      return 'due';
    }
    case 'pending':
    default: {
      if (!log.scheduledFor) return 'due';
      const scheduled = new Date(log.scheduledFor).getTime();
      const nowMs = now.getTime();
      if (nowMs > scheduled + graceMinutes * 60_000) return 'missed';
      if (nowMs >= scheduled - Math.max(0, dueSoonMinutes) * 60_000) return 'due';
      return 'upcoming';
    }
  }
}

function isLiveLog(log: DoseLog): boolean {
  return !log.deletedAt;
}

/**
 * Sums adherence for scheduled logs whose `scheduledFor` lies in [from, to].
 * As-needed logs (scheduledFor === null) are ignored.
 */
export function computeAdherence(
  logs: readonly DoseLog[],
  from: Date,
  to: Date,
  options?: { medicationId?: string },
): AdherenceSummary {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  let taken = 0;
  let missed = 0;
  let skipped = 0;
  let pending = 0;

  for (const log of logs) {
    if (!isLiveLog(log)) continue;
    if (!log.scheduledFor) continue;
    if (options?.medicationId && log.medicationId !== options.medicationId) continue;
    const ts = new Date(log.scheduledFor).getTime();
    if (!Number.isFinite(ts) || ts < fromMs || ts > toMs) continue;
    switch (log.status) {
      case 'taken':
        taken += 1;
        break;
      case 'missed':
        missed += 1;
        break;
      case 'skipped':
        skipped += 1;
        break;
      case 'pending':
      case 'snoozed':
        pending += 1;
        break;
      default:
        break;
    }
  }

  const scheduled = taken + missed;
  return {
    taken,
    missed,
    skipped,
    pending,
    scheduled,
    percent: scheduled === 0 ? null : Math.round((taken / scheduled) * 100),
  };
}

/** Formats an adherence percentage for display. */
export function formatAdherencePercent(summary: AdherenceSummary): string {
  if (summary.percent === null) return 'No doses yet';
  return `${summary.percent}%`;
}

/**
 * Counts the current streak: consecutive local days with at least one scheduled
 * dose and zero missed doses. Today does not break the streak while doses are
 * still pending. Skipped-only days are neither counted nor breaking.
 */
export function computeStreak(
  logs: readonly DoseLog[],
  now: Date,
  timeZone: string,
  maxDays: number = 366,
): number {
  const byDay = new Map<string, { taken: number; missed: number; skipped: number }>();
  for (const log of logs) {
    if (!isLiveLog(log) || !log.scheduledFor) continue;
    if (log.status === 'pending' || log.status === 'snoozed') continue;
    const key = toDateKeyInTimeZone(new Date(log.scheduledFor), timeZone);
    const bucket = byDay.get(key) ?? { taken: 0, missed: 0, skipped: 0 };
    if (log.status === 'taken') bucket.taken += 1;
    else if (log.status === 'missed') bucket.missed += 1;
    else if (log.status === 'skipped') bucket.skipped += 1;
    byDay.set(key, bucket);
  }

  const todayKey = toDateKeyInTimeZone(now, timeZone);
  let streak = 0;
  for (let i = 0; i < maxDays; i += 1) {
    const key = addDaysToDateKey(todayKey, -i);
    const bucket = byDay.get(key);
    if (!bucket || (bucket.taken === 0 && bucket.missed === 0 && bucket.skipped === 0)) {
      // No scheduled doses that day (for example before the first medication or
      // a gap between treatments): look further back.
      continue;
    }
    if (bucket.missed > 0) break;
    if (bucket.taken === 0) {
      // Only skipped doses that day, or today before anything was logged.
      continue;
    }
    streak += 1;
  }
  return streak;
}

/** Groups logs into local-date buckets in a time zone, newest day first. */
export function groupLogsByDay(
  logs: readonly DoseLog[],
  timeZone: string,
): { dateKey: string; logs: DoseLog[] }[] {
  const groups = new Map<string, DoseLog[]>();
  for (const log of logs) {
    if (!isLiveLog(log)) continue;
    const instant = log.scheduledFor ? new Date(log.scheduledFor) : log.loggedAt ? new Date(log.loggedAt) : null;
    if (!instant || Number.isNaN(instant.getTime())) continue;
    const key = toDateKeyInTimeZone(instant, timeZone);
    const list = groups.get(key) ?? [];
    list.push(log);
    groups.set(key, list);
  }
  const out = Array.from(groups.entries()).map(([dateKey, list]) => ({
    dateKey,
    logs: list.sort(compareLogsByTime),
  }));
  out.sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
  return out;
}

/** Chronological order by scheduled time, then logged time, then id. */
export function compareLogsByTime(a: DoseLog, b: DoseLog): number {
  const ta = a.scheduledFor ?? a.loggedAt ?? '';
  const tb = b.scheduledFor ?? b.loggedAt ?? '';
  if (ta !== tb) return ta < tb ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return 0;
}

/** Counts missed doses in a set of logs. */
export function countMissed(logs: readonly DoseLog[]): number {
  let count = 0;
  for (const log of logs) {
    if (isLiveLog(log) && log.status === 'missed') count += 1;
  }
  return count;
}

/** Recent misses, newest first. */
export function recentMisses(logs: readonly DoseLog[], limit: number = 5): DoseLog[] {
  return logs
    .filter((l) => isLiveLog(l) && l.status === 'missed' && !!l.scheduledFor)
    .sort((a, b) => compareLogsByTime(b, a))
    .slice(0, limit);
}

/** Returns the scheduledFor key used for idempotent pending-slot matching. */
export function slotKey(medicationId: string, scheduledFor: IsoDateTime): string {
  return `${medicationId}|${scheduledFor}`;
}

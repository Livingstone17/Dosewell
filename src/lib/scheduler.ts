/**
 * Pure dose scheduler. No React, Expo, or React Native imports.
 *
 * Wall-clock schedule times ("HH:mm") are interpreted in the user's tracked
 * IANA time zone at scheduling time, then turned into concrete Date instants.
 * Each notification is a one-off DATE trigger, so DST shifts and travel do not
 * move an already-scheduled reminder; rescheduling rebuilds it from wall clock.
 *
 * Deterministic notification identifiers (`dose|<medId>|<ISO>|<n>`) let edits,
 * pauses, and deletes cancel exactly the right notifications with no duplicates.
 *
 * Example assertions (all with timeZone = "America/New_York"):
 *
 * 1. DST: a fixedDaily 09:00 medication on 2026-03-08 (US spring forward)
 *    yields 2026-03-07T14:00:00.000Z and 2026-03-08T13:00:00.000Z, so the
 *    local clock stays 09:00 on both days. `from = 2026-03-07T00:00:00Z`,
 *    `to = 2026-03-08T23:59:59Z` returns exactly those two instants.
 *
 * 2. Weekdays: a weekdays schedule with days [1, 3] (Mon, Wed) and times
 *    ["08:00"] over Mon 2026-03-02 .. Sun 2026-03-08 in "UTC" returns
 *    2026-03-02T08:00:00.000Z and 2026-03-04T08:00:00.000Z only.
 *
 * 3. Interval: an interval schedule with everyHours = 8 and firstDoseTime
 *    "07:00", startDate "2026-03-02", in "UTC", over 2026-03-02T00:00Z ..
 *    2026-03-03T23:59Z returns 07:00, 15:00, 23:00 on Mar 2 and 07:00, 15:00,
 *    23:00 on Mar 3 (six instants, 8 hours apart).
 *
 * 4. Rolling window: buildNotificationPlan caps the total number of scheduled
 *    notifications (primary + repeat) at MAX_PENDING_NOTIFICATIONS (60), which
 *    stays below the iOS limit of 64 pending local notifications.
 */

import {
  MAX_PENDING_NOTIFICATIONS,
  MAX_REPEATS_LIMIT,
  NOTIFICATION_HORIZON_DAYS,
  WEEKDAY_SHORT_LABELS,
} from '@/constants/defaults';
import {
  CHANNEL_DOSE_REMINDERS,
  NOTIFICATION_CATEGORY_DOSE,
  doseNotificationId,
} from '@/constants/notification-categories';
import type {
  DoseOccurrence,
  DoseSlot,
  IsoDateTime,
  LocalDate,
  LocalTime,
  Medication,
  MedicationForm,
  Schedule,
  Settings,
  UUID,
} from '@/types';

import {
  DAY_MS,
  addDaysToDateKey,
  addMinutesToTime,
  isInstantInQuietHours,
  resolveWallClock,
  toDateKeyInTimeZone,
  toTimeInTimeZone,
  weekdayOfDateKey,
} from './local-time';

export type { DoseSlot } from '@/types';

/**
 * All dose instants for one medication within [from, to] (inclusive), sorted.
 * Returns an empty array for paused, soft-deleted, as-needed, or out-of-range
 * medications.
 */
export function computeDoseOccurrences(
  medication: Medication,
  from: Date,
  to: Date,
  timeZone: string,
): Date[] {
  if (medication.deletedAt) return [];
  if (medication.paused) return [];
  if (from.getTime() > to.getTime()) return [];
  const schedule = medication.schedule;
  if (schedule.type === 'asNeeded') return [];

  const startKey = medication.startDate;
  const endKey = medication.endDate ?? null;
  const fromKey = toDateKeyInTimeZone(from, timeZone);
  const toKey = toDateKeyInTimeZone(to, timeZone);

  const inMedicationRange = (dateKey: LocalDate): boolean => {
    if (dateKey < startKey) return false;
    if (endKey && dateKey > endKey) return false;
    return true;
  };

  const result: Date[] = [];
  const fromMs = from.getTime();
  const toMs = to.getTime();

  if (schedule.type === 'interval') {
    const hours = Math.floor(schedule.everyHours);
    if (!Number.isFinite(hours) || hours < 1) return [];
    const stepMs = hours * 3_600_000;
    const anchor = resolveWallClock(startKey, schedule.firstDoseTime, timeZone).getTime();
    if (anchor > toMs) return [];
    const k = Math.max(0, Math.ceil((fromMs - anchor) / stepMs));
    for (let i = k; ; i += 1) {
      const ts = anchor + i * stepMs;
      if (ts > toMs) break;
      const date = new Date(ts);
      if (inMedicationRange(toDateKeyInTimeZone(date, timeZone))) result.push(date);
    }
    return result;
  }

  const times = [...schedule.times].filter((t) => /^\d{2}:\d{2}$/.test(t)).sort();
  if (times.length === 0) return [];

  const days = schedule.type === 'weekdays' ? new Set(schedule.days) : null;

  let dateKey = fromKey;
  // Guard against malformed ranges producing an endless loop.
  let safety = 0;
  while (dateKey <= toKey && safety < 4000) {
    safety += 1;
    if (inMedicationRange(dateKey)) {
      const weekdayOk = days === null || days.has(weekdayOfDateKey(dateKey));
      if (weekdayOk) {
        for (const time of times) {
          const instant = resolveWallClock(dateKey, time, timeZone);
          const ts = instant.getTime();
          if (ts >= fromMs && ts <= toMs) result.push(instant);
        }
      }
    }
    dateKey = addDaysToDateKey(dateKey, 1);
  }

  result.sort((a, b) => a.getTime() - b.getTime());
  return dedupeDates(result);
}

function dedupeDates(dates: Date[]): Date[] {
  const out: Date[] = [];
  let last = Number.NaN;
  for (const d of dates) {
    const t = d.getTime();
    if (t !== last) {
      out.push(d);
      last = t;
    }
  }
  return out;
}

/** Sorted occurrences across many medications, with deterministic tie order. */
export function computeAllOccurrences(
  medications: readonly Medication[],
  from: Date,
  to: Date,
  timeZone: string,
): DoseSlot[] {
  const slots: DoseSlot[] = [];
  for (const med of medications) {
    for (const date of computeDoseOccurrences(med, from, to, timeZone)) {
      slots.push({ medicationId: med.id, scheduledFor: date.toISOString() });
    }
  }
  slots.sort((a, b) => {
    if (a.scheduledFor !== b.scheduledFor) return a.scheduledFor < b.scheduledFor ? -1 : 1;
    return a.medicationId < b.medicationId ? -1 : a.medicationId > b.medicationId ? 1 : 0;
  });
  return slots;
}

/**
 * Occurrences in absolute range plus the medication, used to materialize
 * pending dose logs and to build Today lists.
 */
export function computeOccurrencesWithMedication(
  medications: readonly Medication[],
  from: Date,
  to: Date,
  timeZone: string,
): { medication: Medication; scheduledFor: IsoDateTime }[] {
  const out: { medication: Medication; scheduledFor: IsoDateTime }[] = [];
  for (const med of medications) {
    for (const date of computeDoseOccurrences(med, from, to, timeZone)) {
      out.push({ medication: med, scheduledFor: date.toISOString() });
    }
  }
  out.sort((a, b) => {
    if (a.scheduledFor !== b.scheduledFor) return a.scheduledFor < b.scheduledFor ? -1 : 1;
    return a.medication.id < b.medication.id ? -1 : a.medication.id > b.medication.id ? 1 : 0;
  });
  return out;
}

/** Occurrences from `now` through the end of today (local date in `timeZone`). */
export function computeOccurrencesForDay(
  medications: readonly Medication[],
  dateKey: LocalDate,
  timeZone: string,
  now?: Date,
): DoseOccurrence[] {
  const dayStart = resolveWallClock(dateKey, '00:00', timeZone);
  const dayEnd = new Date(resolveWallClock(addDaysToDateKey(dateKey, 1), '00:00', timeZone).getTime() - 1);
  const from = now && now.getTime() > dayStart.getTime() ? now : dayStart;
  const out: DoseOccurrence[] = [];
  for (const med of medications) {
    for (const date of computeDoseOccurrences(med, from, dayEnd, timeZone)) {
      const iso = date.toISOString();
      out.push({
        medicationId: med.id,
        scheduledFor: iso,
        dateKey,
        time: toTimeInTimeZone(date, timeZone),
      });
    }
  }
  out.sort((a, b) => {
    if (a.scheduledFor !== b.scheduledFor) return a.scheduledFor < b.scheduledFor ? -1 : 1;
    return a.medicationId < b.medicationId ? -1 : a.medicationId > b.medicationId ? 1 : 0;
  });
  return out;
}

export interface NotificationPlanItem {
  /** Deterministic identifier: `dose|<medId>|<ISO>|<n>`. */
  notificationId: string;
  medicationId: UUID;
  /** Scheduled occurrence this reminder belongs to (ISO string). */
  scheduledFor: IsoDateTime;
  /** Exact time this notification should fire. */
  fireAt: IsoDateTime;
  /** 0 = primary reminder, 1..maxRepeats = follow-up reminders. */
  repeatIndex: number;
  title: string;
  body: string;
  /** True inside opted-in quiet hours: deliver without sound. */
  silent: boolean;
  categoryId: string;
  channelId: string;
}

export interface NotificationPlan {
  items: NotificationPlanItem[];
  /** Doses that could not be scheduled because the 60-notification budget ran out. */
  unscheduledDoses: number;
}

/** Text for a reminder. Privacy mode never includes the medication name. */
export function buildReminderText(
  medication: Pick<Medication, 'name' | 'strength'>,
  hideMedName: boolean,
): { title: string; body: string } {
  if (hideMedName) {
    return { title: 'Dosewell', body: 'Time for your medication' };
  }
  const strength = medication.strength.trim();
  const label = strength ? `${medication.name.trim()} ${strength}` : medication.name.trim();
  return { title: 'Medication reminder', body: `Time for ${label}` };
}

/**
 * Builds the complete local-notification plan for the next NOTIFICATION_HORIZON_DAYS.
 *
 * - All medications are merged and sorted by time.
 * - Repeats are added at repeatIntervalMinutes up to maxRepeats.
 * - The total number of notifications is capped at MAX_PENDING_NOTIFICATIONS.
 * - When quiet hours are enabled with the explicit `suppressDoseReminders`
 *   opt-in, reminders that fall inside quiet hours are marked silent (no sound)
 *   instead of being dropped, so the dose still appears on the lock screen.
 */
export function buildNotificationPlan(
  medications: readonly Medication[],
  now: Date,
  settings: Pick<
    Settings,
    'hideMedNameOnLockScreen' | 'maxRepeats' | 'repeatIntervalMinutes' | 'quietHours'
  >,
  timeZone: string,
): NotificationPlan {
  const horizonEnd = new Date(now.getTime() + NOTIFICATION_HORIZON_DAYS * DAY_MS);
  // One second of slack so a dose exactly at `now` is not scheduled in the past.
  const from = new Date(now.getTime() + 1000);

  const occurrences = computeOccurrencesWithMedication(medications, from, horizonEnd, timeZone);
  const repeatIntervalMs = Math.max(1, settings.repeatIntervalMinutes) * 60_000;
  const maxRepeats = Math.max(0, Math.min(MAX_REPEATS_LIMIT, settings.maxRepeats));

  const items: NotificationPlanItem[] = [];
  let unscheduledDoses = 0;

  for (const occ of occurrences) {
    const slotItems: NotificationPlanItem[] = [];
    const text = buildReminderText(occ.medication, settings.hideMedNameOnLockScreen);
    const scheduledMs = new Date(occ.scheduledFor).getTime();

    for (let n = 0; n <= maxRepeats; n += 1) {
      const fireMs = scheduledMs + n * repeatIntervalMs;
      if (fireMs <= now.getTime()) continue;
      if (fireMs > horizonEnd.getTime()) continue;
      const fireAt = new Date(fireMs);
      const silent =
        settings.quietHours.enabled &&
        settings.quietHours.suppressDoseReminders &&
        isInstantInQuietHours(fireAt, timeZone, settings.quietHours.start, settings.quietHours.end);
      slotItems.push({
        notificationId: doseNotificationId(occ.medication.id, occ.scheduledFor, n),
        medicationId: occ.medication.id,
        scheduledFor: occ.scheduledFor,
        fireAt: fireAt.toISOString(),
        repeatIndex: n,
        title: text.title,
        body: text.body,
        silent,
        categoryId: NOTIFICATION_CATEGORY_DOSE,
        channelId: CHANNEL_DOSE_REMINDERS,
      });
    }

    if (slotItems.length === 0) continue;
    if (items.length + slotItems.length > MAX_PENDING_NOTIFICATIONS) {
      unscheduledDoses += 1;
      continue;
    }
    items.push(...slotItems);
    if (items.length >= MAX_PENDING_NOTIFICATIONS) {
      // Count the remaining occurrences so callers can show a hint if needed.
      const remaining = occurrences.length - occurrences.indexOf(occ) - 1;
      unscheduledDoses += remaining;
      break;
    }
  }

  items.sort((a, b) => {
    if (a.fireAt !== b.fireAt) return a.fireAt < b.fireAt ? -1 : 1;
    return a.notificationId < b.notificationId ? -1 : a.notificationId > b.notificationId ? 1 : 0;
  });

  return { items, unscheduledDoses };
}

/**
 * Upcoming pending dose slots for sync, from `from` through the next
 * SLOT_HORIZON_DAYS days. The server never re-implements scheduling logic.
 */
export function buildDoseSlots(
  medications: readonly Medication[],
  from: Date,
  timeZone: string,
  horizonDays: number,
): DoseSlot[] {
  const to = new Date(from.getTime() + horizonDays * DAY_MS);
  return computeAllOccurrences(medications, from, to, timeZone);
}

/** Human-readable schedule summary, e.g. "Every day at 08:00, 20:00". */
export function describeSchedule(schedule: Schedule): string {
  switch (schedule.type) {
    case 'fixedDaily': {
      const times = sortedTimes(schedule.times);
      if (times.length === 0) return 'Every day, no time set';
      return `Every day at ${times.join(', ')}`;
    }
    case 'weekdays': {
      const times = sortedTimes(schedule.times);
      const days = [...schedule.days].sort().map((d) => WEEKDAY_SHORT_LABELS[d] ?? '?');
      const dayText = days.length === 7 ? 'Every day' : days.length > 0 ? days.join(', ') : 'No days set';
      if (times.length === 0) return `${dayText}, no time set`;
      return `${dayText} at ${times.join(', ')}`;
    }
    case 'interval':
      return `Every ${schedule.everyHours} hour${schedule.everyHours === 1 ? '' : 's'}, first at ${schedule.firstDoseTime}`;
    case 'asNeeded':
      return 'Only when needed';
    default:
      return 'Unknown schedule';
  }
}

function sortedTimes(times: readonly LocalTime[]): LocalTime[] {
  return [...times].filter((t) => /^\d{2}:\d{2}$/.test(t)).sort();
}

/** End of the next reminder window for a medication, used for UI hints. */
export function nextDoseAfter(
  medication: Medication,
  now: Date,
  timeZone: string,
): IsoDateTime | null {
  const horizon = new Date(now.getTime() + 366 * DAY_MS);
  const from = new Date(now.getTime() + 1000);
  const dates = computeDoseOccurrences(medication, from, horizon, timeZone);
  return dates.length > 0 ? dates[0].toISOString() : null;
}

/** Midnight-to-midnight local range for a date key, as Date objects. */
export function dayRange(dateKey: LocalDate, timeZone: string): { start: Date; end: Date } {
  const start = resolveWallClock(dateKey, '00:00', timeZone);
  const end = new Date(
    resolveWallClock(addDaysToDateKey(dateKey, 1), '00:00', timeZone).getTime() - 1,
  );
  return { start, end };
}

export function formLabel(form: MedicationForm): string {
  // Kept local to avoid a circular import with constants/defaults.
  const labels: Record<MedicationForm, string> = {
    tablet: 'Tablet',
    capsule: 'Capsule',
    liquid: 'Liquid',
    injection: 'Injection',
    inhaler: 'Inhaler',
    topical: 'Cream or gel',
    other: 'Other',
  };
  return labels[form];
}

/** Adds minutes to a local wall-clock time (re-exported for schedule editing UI). */
export { addMinutesToTime };

/**
 * Pure local-time helpers built on Intl. No React Native or Expo imports, so
 * the scheduler can use them in unit tests.
 *
 * A "date key" is a local calendar date in "YYYY-MM-DD" form.
 * A "time" is a local wall-clock time in 24-hour "HH:mm" form.
 */

import type { LocalDate, LocalTime } from '@/types';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidTime(value: string): value is LocalTime {
  return TIME_PATTERN.test(value);
}

export function isValidDateKey(value: string): value is LocalDate {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Parses "HH:mm". Returns null for invalid input. */
export function parseTime(time: string): { hours: number; minutes: number } | null {
  const match = TIME_PATTERN.exec(time);
  if (!match) return null;
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

/** Formats hours and minutes as "HH:mm". */
export function formatTime(hours: number, minutes: number): LocalTime {
  const h = Math.min(23, Math.max(0, Math.floor(hours)));
  const m = Math.min(59, Math.max(0, Math.floor(minutes)));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

const weekdayFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getWeekdayFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = weekdayFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' });
    weekdayFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Returns the wall-clock parts of an instant in an IANA time zone. */
export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getPartsFormatter(timeZone).formatToParts(date);
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        hour = Number(part.value) % 24;
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }
  const weekday = WEEKDAY_INDEX[getWeekdayFormatter(timeZone).format(date)] ?? 0;
  return { year, month, day, hour, minute, second, weekday };
}

/** Local calendar date key ("YYYY-MM-DD") of an instant in an IANA time zone. */
export function toDateKeyInTimeZone(date: Date, timeZone: string): LocalDate {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Local wall-clock time ("HH:mm") of an instant in an IANA time zone. */
export function toTimeInTimeZone(date: Date, timeZone: string): LocalTime {
  const p = getZonedParts(date, timeZone);
  return formatTime(p.hour, p.minute);
}

/** Local date key of an instant in the device's current zone. */
export function toDeviceDateKey(date: Date): LocalDate {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

/** Local wall-clock time of an instant in the device's current zone. */
export function toDeviceTime(date: Date): LocalTime {
  return formatTime(date.getHours(), date.getMinutes());
}

/** Adds whole days to a date key, independent of time zones and DST. */
export function addDaysToDateKey(dateKey: LocalDate, days: number): LocalDate {
  const match = DATE_PATTERN.exec(dateKey);
  if (!match) throw new Error('Invalid date key');
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days);
  const d = new Date(utc);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`;
}

/** Days between two date keys (b - a). */
export function diffDateKeys(a: LocalDate, b: LocalDate): number {
  const ma = DATE_PATTERN.exec(a);
  const mb = DATE_PATTERN.exec(b);
  if (!ma || !mb) throw new Error('Invalid date key');
  const ua = Date.UTC(Number(ma[1]), Number(ma[2]) - 1, Number(ma[3]));
  const ub = Date.UTC(Number(mb[1]), Number(mb[2]) - 1, Number(mb[3]));
  return Math.round((ub - ua) / 86_400_000);
}

/** Day of week (0 = Sunday) for a date key. */
export function weekdayOfDateKey(dateKey: LocalDate): number {
  const match = DATE_PATTERN.exec(dateKey);
  if (!match) throw new Error('Invalid date key');
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
}

/**
 * Offset of a time zone at an instant, in milliseconds east of UTC.
 * For example, Europe/Berlin in winter returns +3_600_000.
 */
export function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const p = getZonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  // Drop sub-second precision from the instant so the difference is exact.
  const instantSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtc - instantSeconds;
}

/**
 * Converts a wall-clock date and time in an IANA time zone to an absolute Date.
 *
 * Two iterations settle the offset near DST transitions. During a spring-forward
 * gap (a time that does not exist, such as 02:30), the result lands one hour
 * later, which matches how phone alarm clocks behave. During a fall-back overlap
 * it picks the first occurrence.
 */
export function zonedDateTimeToDate(
  dateKey: LocalDate,
  time: LocalTime,
  timeZone: string,
): Date {
  const dm = DATE_PATTERN.exec(dateKey);
  const tm = TIME_PATTERN.exec(time);
  if (!dm || !tm) throw new Error('Invalid date key or time');
  const wallAsUtc = Date.UTC(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
  );
  let ts = wallAsUtc - getTimeZoneOffsetMs(new Date(wallAsUtc), timeZone);
  ts = wallAsUtc - getTimeZoneOffsetMs(new Date(ts), timeZone);
  ts = wallAsUtc - getTimeZoneOffsetMs(new Date(ts), timeZone);
  return new Date(ts);
}

/** Absolute Date for a wall-clock time on a local date in a time zone. */
export function resolveWallClock(dateKey: LocalDate, time: LocalTime, timeZone: string): Date {
  return zonedDateTimeToDate(dateKey, time, timeZone);
}

/**
 * Adds minutes to a "HH:mm" wall-clock time and wraps around midnight.
 */
export function addMinutesToTime(time: LocalTime, minutes: number): LocalTime {
  const parsed = parseTime(time);
  if (!parsed) return time;
  const total = (((parsed.hours * 60 + parsed.minutes + minutes) % 1440) + 1440) % 1440;
  return formatTime(Math.floor(total / 60), total % 60);
}

/** True when `time` falls inside [start, end) handling ranges that cross midnight. */
export function isTimeInRange(time: LocalTime, start: LocalTime, end: LocalTime): boolean {
  if (start === end) return false;
  const t = toMinutes(time);
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s < e) return t >= s && t < e;
  return t >= s || t < e;
}

function toMinutes(time: LocalTime): number {
  const parsed = parseTime(time);
  if (!parsed) return 0;
  return parsed.hours * 60 + parsed.minutes;
}

/** True when an instant falls inside quiet hours in a given time zone. */
export function isInstantInQuietHours(
  instant: Date,
  timeZone: string,
  start: LocalTime,
  end: LocalTime,
): boolean {
  const p = getZonedParts(instant, timeZone);
  return isTimeInRange(formatTime(p.hour, p.minute), start, end);
}

const DAY_MS = 86_400_000;

export { DAY_MS };

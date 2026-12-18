/**
 * Time zone helpers that read the device zone through expo-localization.
 * Pure zone math lives in src/lib/local-time.ts so the scheduler stays pure.
 */

import { getCalendars } from 'expo-localization';

import { getTimeZoneOffsetMs } from './local-time';

/** Returns the device's current IANA time zone, with safe fallbacks. */
export function getDeviceTimeZone(): string {
  try {
    const zone = getCalendars()[0]?.timeZone;
    if (zone) return zone;
  } catch {
    // expo-localization can throw on web or unusual runtimes; fall through.
  }
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved) return resolved;
  } catch {
    // ignore
  }
  return 'UTC';
}

/** "Europe/Berlin" -> "Europe/Berlin (UTC+01:00)" at the given instant. */
export function describeTimeZone(timeZone: string, at: Date = new Date()): string {
  if (!timeZone) return 'Not set';
  try {
    const offsetMinutes = Math.round(getTimeZoneOffsetMs(at, timeZone) / 60_000);
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const hours = String(Math.floor(abs / 60)).padStart(2, '0');
    const minutes = String(abs % 60).padStart(2, '0');
    return `${timeZone.replace(/_/g, ' ')} (UTC${sign}${hours}:${minutes})`;
  } catch {
    return timeZone;
  }
}

/** Short city-like label: "Europe/Berlin" -> "Berlin". */
export function shortTimeZoneLabel(timeZone: string): string {
  if (!timeZone) return 'Unknown';
  const parts = timeZone.split('/');
  return (parts[parts.length - 1] ?? timeZone).replace(/_/g, ' ');
}

/**
 * True when the device zone differs from the tracked zone and the user should
 * be asked whether to keep home times or switch to the new place.
 */
export function hasTimeZoneChanged(trackedTimeZone: string, deviceTimeZone: string): boolean {
  if (!trackedTimeZone) return false;
  return trackedTimeZone !== deviceTimeZone;
}

/** Validates that a string is an IANA time zone name usable by Intl. */
export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/** True when the device zone is a valid IANA name and differs from tracked. */
export function detectTimeZoneChange(
  trackedTimeZone: string,
  deviceTimeZone: string = getDeviceTimeZone(),
): { changed: boolean; deviceTimeZone: string } {
  return {
    changed: isValidTimeZone(deviceTimeZone) && hasTimeZoneChanged(trackedTimeZone, deviceTimeZone),
    deviceTimeZone,
  };
}

/**
 * Notification identifiers shared by the scheduler, the notification layer, and
 * the onboarding self-test. All IDs use only letters, digits and underscores
 * because iOS rejects ':' and '-' inside category identifiers.
 */

export const CHANNEL_DOSE_REMINDERS = 'dose-reminders';
export const CHANNEL_SUPPLY = 'supply-alerts';
export const CHANNEL_CARE = 'care-updates';
export const CHANNEL_SELF_TEST = 'self-test';

export const NOTIFICATION_CATEGORY_DOSE = 'dose_reminder';
export const NOTIFICATION_CATEGORY_SELF_TEST = 'self_test';

export const ACTION_TAKEN = 'taken';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_SKIP = 'skip';

/** Category used by default when a medication has no custom setting. */
export const DEFAULT_DOSE_CATEGORY = NOTIFICATION_CATEGORY_DOSE;

/** Prefix for deterministic scheduled notification identifiers. */
export const DOSE_NOTIFICATION_PREFIX = 'dose';

/** Identifier for the one-off self-test notification. */
export const SELF_TEST_NOTIFICATION_ID = 'dosewell-self-test';

/** Identifier for the low-supply notification for a medication. */
export function lowSupplyNotificationId(medicationId: string): string {
  return `supply|${medicationId}`;
}

/**
 * Deterministic identifier for a scheduled dose reminder.
 * Format: `dose|<medId>|<ISO>|<repeatIndex>`.
 * Edits and deletes cancel exactly the right notifications.
 */
export function doseNotificationId(
  medicationId: string,
  scheduledForIso: string,
  repeatIndex: number,
): string {
  return `${DOSE_NOTIFICATION_PREFIX}|${medicationId}|${scheduledForIso}|${repeatIndex}`;
}

/** Data payload keys. */
export const DATA_KIND = 'kind';
export const DATA_MEDICATION_ID = 'medicationId';
export const DATA_SCHEDULED_FOR = 'scheduledFor';
export const DATA_REPEAT_INDEX = 'repeatIndex';

/** Notification text. Never include the medication name when privacy mode is on. */
export const NOTIFY_TITLE_MEDICATION = 'Medication reminder';
export const NOTIFY_BODY_HIDDEN = 'Time for your medication';

/** Self-test notification text. */
export const SELF_TEST_TITLE = 'Dosewell test reminder';
export const SELF_TEST_BODY = 'Your reminders are working. Tap to return to Dosewell.';

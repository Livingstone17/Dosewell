import type { ColorTag, MedicationForm, Settings } from '@/types';

/** Bumped when the persisted shape changes in a way that needs migration. */
export const PERSIST_VERSION = 1;

/** iOS keeps at most 64 pending local notifications per app. Stay below it. */
export const MAX_PENDING_NOTIFICATIONS = 60;

/** How many days ahead the scheduler plans notifications. */
export const NOTIFICATION_HORIZON_DAYS = 7;

/** How many days ahead pending dose slots are materialized for sync. */
export const SLOT_HORIZON_DAYS = 7;

/** Upcoming doses within this many minutes show as "due now" on Today. */
export const DUE_SOON_MINUTES = 15;

export const MIN_SNOOZE_MINUTES = 1;
export const MAX_SNOOZE_MINUTES = 240;
export const MIN_REPEAT_INTERVAL_MINUTES = 1;
export const MAX_REPEAT_INTERVAL_MINUTES = 60;
export const MAX_REPEATS_LIMIT = 5;
export const MIN_GRACE_MINUTES = 5;
export const MAX_GRACE_MINUTES = 480;

/** Keep in sync with src/theme/text-scale.ts. */
export const DEFAULT_TEXT_SCALE = 1;

export const DEFAULT_SETTINGS: Settings = {
  onboardingDone: false,
  disclaimerAcceptedAt: null,
  snoozeMinutes: 10,
  repeatIntervalMinutes: 5,
  maxRepeats: 3,
  graceMinutes: 60,
  hideMedNameOnLockScreen: false,
  quietHours: {
    enabled: false,
    start: '22:00',
    end: '07:00',
    suppressDoseReminders: false,
  },
  textScale: DEFAULT_TEXT_SCALE,
  highContrast: false,
  theme: 'system',
  appLockEnabled: false,
  homeTimeZone: '',
  trackedTimeZone: '',
};

export interface FormOption {
  value: MedicationForm;
  label: string;
}

export const MEDICATION_FORMS: readonly FormOption[] = [
  { value: 'tablet', label: 'Tablet' },
  { value: 'capsule', label: 'Capsule' },
  { value: 'liquid', label: 'Liquid' },
  { value: 'injection', label: 'Injection' },
  { value: 'inhaler', label: 'Inhaler' },
  { value: 'topical', label: 'Cream or gel' },
  { value: 'other', label: 'Other' },
];

export const FORM_LABELS: Record<MedicationForm, string> = {
  tablet: 'Tablet',
  capsule: 'Capsule',
  liquid: 'Liquid',
  injection: 'Injection',
  inhaler: 'Inhaler',
  topical: 'Cream or gel',
  other: 'Other',
};

export interface ColorTagOption {
  value: ColorTag;
  label: string;
  /** Used as a small marker next to the name. Colour is never the only cue. */
  hex: string;
}

export const COLOR_TAGS: readonly ColorTagOption[] = [
  { value: 'teal', label: 'Teal', hex: '#0E8A7D' },
  { value: 'blue', label: 'Blue', hex: '#2563EB' },
  { value: 'green', label: 'Green', hex: '#2E8B57' },
  { value: 'amber', label: 'Amber', hex: '#B7791F' },
  { value: 'orange', label: 'Orange', hex: '#C05621' },
  { value: 'red', label: 'Red', hex: '#B91C1C' },
  { value: 'purple', label: 'Purple', hex: '#6D28D9' },
  { value: 'pink', label: 'Pink', hex: '#BE185D' },
  { value: 'slate', label: 'Slate', hex: '#475569' },
];

export const COLOR_TAG_HEX: Record<ColorTag, string> = COLOR_TAGS.reduce(
  (acc, tag) => {
    acc[tag.value] = tag.hex;
    return acc;
  },
  {} as Record<ColorTag, string>
);

export const WEEKDAY_LABELS: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const WEEKDAY_SHORT_LABELS: readonly string[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Order used by the weekday picker (Monday first). */
export const WEEKDAY_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

/** Limits for the schedule builder. */
export const MAX_TIMES_PER_DAY = 12;
export const MIN_INTERVAL_HOURS = 1;
export const MAX_INTERVAL_HOURS = 48;

/** Supply limits. */
export const MAX_SUPPLY_COUNT = 9999;

/** Days of history used for the "monthly" adherence figure. */
export const ADHERENCE_MONTH_DAYS = 30;

/** Days of history used for the "weekly" adherence figure. */
export const ADHERENCE_WEEK_DAYS = 7;

/** How long the app must stay in the background before the lock screen appears. */
export const APP_LOCK_BACKGROUND_MS = 30_000;

/** Length limits for free-text fields. */
export const MAX_MED_NAME_LENGTH = 80;
export const MAX_STRENGTH_LENGTH = 40;
export const MAX_NOTES_LENGTH = 500;
export const MAX_LOG_NOTE_LENGTH = 200;

export const DISCLAIMER_TEXT =
  'Dosewell is a reminder and tracking tool. It does not give medical advice, diagnosis, or drug-interaction guidance. Always follow the instructions from your doctor or pharmacist.';

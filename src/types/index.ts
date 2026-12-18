/**
 * Shared domain types for Dosewell.
 *
 * All dates and times:
 * - `startDate` / `endDate` are local calendar dates: "YYYY-MM-DD".
 * - `*At` fields are absolute instants: ISO 8601 UTC strings.
 * - Schedule `times` and `firstDoseTime` are local wall-clock "HH:mm".
 */

export type UUID = string;

/** Local wall-clock time in 24-hour "HH:mm" format. */
export type LocalTime = string;

/** Local calendar date in "YYYY-MM-DD" format. */
export type LocalDate = string;

/** Absolute instant in ISO 8601 format. */
export type IsoDateTime = string;

// ---------------------------------------------------------------------------
// Medications
// ---------------------------------------------------------------------------

export type MedicationForm =
  | 'tablet'
  | 'capsule'
  | 'liquid'
  | 'injection'
  | 'inhaler'
  | 'topical'
  | 'other';

export type ColorTag =
  | 'teal'
  | 'blue'
  | 'green'
  | 'amber'
  | 'orange'
  | 'red'
  | 'purple'
  | 'pink'
  | 'slate';

/** Days use JavaScript convention: 0 = Sunday ... 6 = Saturday. */
export interface FixedDailySchedule {
  type: 'fixedDaily';
  times: LocalTime[];
}

export interface WeekdaySchedule {
  type: 'weekdays';
  days: number[];
  times: LocalTime[];
}

export interface IntervalSchedule {
  type: 'interval';
  /** Whole hours between doses, 1..48. */
  everyHours: number;
  /** Local wall-clock time of the first dose on the start date. */
  firstDoseTime: LocalTime;
}

export interface AsNeededSchedule {
  type: 'asNeeded';
}

export type Schedule = FixedDailySchedule | WeekdaySchedule | IntervalSchedule | AsNeededSchedule;

export type ScheduleType = Schedule['type'];

/** Values a schedule type accepts; kept here so the UI and validation agree. */
export const SCHEDULE_TYPES: readonly ScheduleType[] = [
  'fixedDaily',
  'weekdays',
  'interval',
  'asNeeded',
] as const;

export interface Supply {
  /** Units left. Never negative. */
  remaining: number;
  /** Notify once when `remaining` drops to or below this value. */
  lowThreshold: number;
}

export interface Medication {
  id: UUID;
  name: string;
  /** Free text such as "500 mg". May be empty. */
  strength: string;
  form: MedicationForm;
  notes: string;
  colorTag: ColorTag;
  schedule: Schedule;
  /** Local calendar date "YYYY-MM-DD". */
  startDate: LocalDate;
  /** Inclusive local calendar date. Omitted or undefined means no end date. */
  endDate?: LocalDate;
  paused: boolean;
  supply?: Supply;
  /** When true, upcoming dose slots are uploaded and shared with active caregivers. */
  sharedWithCaregivers: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  /** Soft delete marker for sync. Deleted medications are hidden from the UI. */
  deletedAt?: IsoDateTime | null;
}

export type NewMedicationInput = Omit<
  Medication,
  'id' | 'createdAt' | 'updatedAt' | 'deletedAt'
>;

export type MedicationUpdate = Partial<Omit<Medication, 'id' | 'createdAt'>>;

// ---------------------------------------------------------------------------
// Dose logs
// ---------------------------------------------------------------------------

export type DoseStatus = 'pending' | 'taken' | 'missed' | 'skipped' | 'snoozed';

export interface DoseLog {
  id: UUID;
  medicationId: UUID;
  /** The scheduled occurrence (ISO instant). Null for as-needed / unscheduled logs. */
  scheduledFor: IsoDateTime | null;
  /** When the user logged the dose. Absent for pending and missed doses. */
  loggedAt?: IsoDateTime;
  status: DoseStatus;
  note?: string;
  /** Set when status is "snoozed"; the reminder is re-armed for this instant. */
  snoozedUntil?: IsoDateTime | null;
  updatedAt: IsoDateTime;
  /** Soft delete marker for sync. */
  deletedAt?: IsoDateTime | null;
}

/** A scheduled dose slot: medication plus its concrete scheduled instant. */
export interface DoseSlot {
  medicationId: UUID;
  scheduledFor: IsoDateTime;
}

/** A scheduled occurrence for one medication. */
export interface DoseOccurrence {
  medicationId: UUID;
  scheduledFor: IsoDateTime;
  /** Local calendar date in the tracked time zone. */
  dateKey: LocalDate;
  /** Local wall-clock time in the tracked time zone. */
  time: LocalTime;
}

/** What the Today and History screens show for one scheduled dose. */
export type DoseDisplayState =
  | 'upcoming'
  | 'due'
  | 'taken'
  | 'missed'
  | 'skipped'
  | 'snoozed';

export interface DoseWithMedication {
  log: DoseLog;
  medication: Medication;
  state: DoseDisplayState;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type ThemePreference = 'system' | 'light' | 'dark';

export interface QuietHours {
  enabled: boolean;
  /** Local wall-clock start "HH:mm". May cross midnight. */
  start: LocalTime;
  /** Local wall-clock end "HH:mm". */
  end: LocalTime;
  /**
   * Explicit opt-in: when true, dose reminders that fall inside quiet hours are
   * delivered silently instead of with sound. Default false.
   */
  suppressDoseReminders: boolean;
}

export interface Settings {
  onboardingDone: boolean;
  disclaimerAcceptedAt: IsoDateTime | null;
  snoozeMinutes: number;
  repeatIntervalMinutes: number;
  maxRepeats: number;
  graceMinutes: number;
  hideMedNameOnLockScreen: boolean;
  quietHours: QuietHours;
  /** In-app multiplier for text, 1 = default. */
  textScale: number;
  highContrast: boolean;
  theme: ThemePreference;
  appLockEnabled: boolean;
  /** IANA time zone name, e.g. "Europe/Berlin". Empty until initialized. */
  homeTimeZone: string;
  /** IANA time zone in which wall-clock schedule times are interpreted. */
  trackedTimeZone: string;
}

// ---------------------------------------------------------------------------
// Caregiver sharing
// ---------------------------------------------------------------------------

export type CaregiverLinkStatus = 'pending' | 'active' | 'revoked';
export type CaregiverScope = 'all' | 'selected';

export interface CaregiverLink {
  id: UUID;
  patientId: UUID;
  caregiverId: UUID | null;
  status: CaregiverLinkStatus;
  scope: CaregiverScope;
  /** Shared medication ids when scope is "selected". Empty means none shared. */
  medicationIds: UUID[];
  /** Short invite code while the link is pending. Null after it is claimed. */
  inviteCode?: string | null;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  deletedAt?: IsoDateTime | null;
}

/** Patient-side view of someone who cares for them, plus pending invites. */
export interface CaregiverContact {
  linkId: UUID;
  caregiverId: UUID | null;
  caregiverName: string;
  caregiverEmail: string | null;
  status: CaregiverLinkStatus;
  scope: CaregiverScope;
  medicationIds: UUID[];
  inviteCode: string | null;
  createdAt: IsoDateTime;
}

/** Caregiver-side view of a person they care for. */
export interface CaredForPatient {
  linkId: UUID;
  patientId: UUID;
  displayName: string;
  scope: CaregiverScope;
  medicationIds: UUID[];
  createdAt: IsoDateTime;
}

export interface CaregiverDoseView {
  logId: UUID;
  medicationId: UUID;
  medicationName: string;
  strength: string;
  scheduledFor: IsoDateTime | null;
  loggedAt?: IsoDateTime;
  status: DoseStatus;
  note?: string;
}

export interface CaregiverPatientDashboard {
  patientId: UUID;
  displayName: string;
  scope: CaregiverScope;
  medications: Medication[];
  doses: CaregiverDoseView[];
  /** Populated after computing local adherence from the fetched doses. */
  fetchedAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Account and sync
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: UUID;
  email: string;
}

export type SyncEntity = 'medication' | 'doseLog' | 'settings';
export type SyncOperationType = 'upsert' | 'delete';

export interface OutboxItem {
  id: UUID;
  entity: SyncEntity;
  entityId: string;
  operation: SyncOperationType;
  /** Entity updatedAt this item represents. Used for last-write-wins. */
  updatedAt: IsoDateTime;
  createdAt: IsoDateTime;
  attempts: number;
}

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

/** Data attached to a local dose notification. Never includes the med name. */
export interface DoseNotificationData {
  kind: 'dose';
  medicationId: UUID;
  scheduledFor: IsoDateTime;
  repeatIndex: number;
}

export interface TestNotificationData {
  kind: 'self-test';
  sentAt: IsoDateTime;
}

export type NotificationData = DoseNotificationData | TestNotificationData;

export type NotificationActionId = 'taken' | 'snooze' | 'skip';

export type ReminderKind = 'reminder' | 'consistency' | 'followup';

export interface ReminderPrefs {
  enabled: boolean;
  timeConfigured?: boolean;
  workoutReminderEnabled?: boolean;
  consistencyReminderEnabled?: boolean;
  followUpReminderEnabled?: boolean;
  hour: number;
  minute: number;
}

export interface PlannedReminder {
  id: string;
  kind: ReminderKind;
  at: Date;
}

export const REMINDER_ID_PREFIX = 'fitsense.workout.';

export const REMINDER_MESSAGES: Record<ReminderKind, { title: string; body: string }> = {
  reminder: {
    title: 'Workout Reminder',
    body: 'Your workout is scheduled for today. Time to get moving!',
  },
  consistency: {
    title: 'Workout Consistency',
    body: 'Stay consistent with your fitness goals. Your progress starts with showing up!',
  },
  followup: {
    title: 'Workout Follow-up',
    body: "You haven't completed your scheduled workout yet. Ready to continue?",
  },
};

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  enabled: false,
  timeConfigured: false,
  workoutReminderEnabled: true,
  consistencyReminderEnabled: true,
  followUpReminderEnabled: true,
  hour: 18,
  minute: 0,
};

/** Minutes after the reminder time before an unfinished workout triggers the follow-up. */
export const FOLLOW_UP_DELAY_MINUTES = 120;

/** How many days ahead notifications are scheduled. Rebuilt on every sync. */
export const SCHEDULE_WINDOW_DAYS = 21;

const MIN_LEAD_MS = 2_000;

export const normalizeDay = (name: string): string => (name || '').trim().slice(0, 3).toLowerCase();

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const localDateKey = (d: Date): string => {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const atTime = (day: Date, hour: number, minute: number): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);

const addDays = (day: Date, days: number): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + days, 0, 0, 0, 0);

/** Index within a Monday-first week: Monday = 0 ... Sunday = 6. */
const mondayIndex = (d: Date): number => (d.getDay() + 6) % 7;

export interface BuildPlanInput {
  now: Date;
  trainingDays: string[];
  prefs: ReminderPrefs;
  /** True when a workout session was already logged today. */
  completedToday: boolean;
  windowDays?: number;
}

/**
 * Pure scheduler. Produces the exact set of notifications that should be pending.
 * - Reminder: training days only, at the user's reminder time, never on rest days.
 * - Follow-up: same day, FOLLOW_UP_DELAY_MINUTES later, skipped once today's workout is logged.
 * - Consistency: at most one per calendar week (Monday to Sunday), on the rest day closest to mid-week.
 * Identifiers are deterministic (kind + date), so rescheduling can never produce duplicates.
 */
export const buildReminderPlan = ({
  now,
  trainingDays,
  prefs,
  completedToday,
  windowDays = SCHEDULE_WINDOW_DAYS,
}: BuildPlanInput): PlannedReminder[] => {
  const allowReminder = prefs.workoutReminderEnabled !== false;
  const allowFollowUp = prefs.followUpReminderEnabled !== false;
  const allowConsistency = prefs.consistencyReminderEnabled !== false;

  if (!prefs.enabled || prefs.timeConfigured !== true || (!allowReminder && !allowFollowUp && !allowConsistency)) {
    return [];
  }

  const trainingSet = new Set(trainingDays.map(normalizeDay).filter(Boolean));
  if (trainingSet.size === 0) return [];

  const isTrainingDay = (d: Date) => trainingSet.has(DAY_KEYS[d.getDay()]);
  const today = addDays(now, 0);
  const nowMs = now.getTime();
  const planned: PlannedReminder[] = [];

  for (let offset = 0; offset < windowDays; offset++) {
    const day = addDays(today, offset);
    if (!isTrainingDay(day)) continue;
    if (offset === 0 && completedToday) continue;

    const key = localDateKey(day);
    const reminderAt = atTime(day, prefs.hour, prefs.minute);

    if (allowReminder && reminderAt.getTime() > nowMs + MIN_LEAD_MS) {
      planned.push({ id: `${REMINDER_ID_PREFIX}reminder.${key}`, kind: 'reminder', at: reminderAt });
    }

    const followUpAt = new Date(reminderAt.getTime() + FOLLOW_UP_DELAY_MINUTES * 60_000);
    if (allowFollowUp && localDateKey(followUpAt) === key && followUpAt.getTime() > nowMs + MIN_LEAD_MS) {
      planned.push({ id: `${REMINDER_ID_PREFIX}followup.${key}`, kind: 'followup', at: followUpAt });
    }
  }

  // One consistency nudge per Monday-first week, chosen independently of "now" so
  // re-syncing mid-week never moves or repeats it.
  if (allowConsistency) {
    const windowEnd = addDays(today, windowDays);
    const seenWeeks = new Set<string>();
    for (let offset = 0; offset < windowDays; offset++) {
      const day = addDays(today, offset);
      const weekStart = addDays(day, -mondayIndex(day));
      const weekKey = localDateKey(weekStart);
      if (seenWeeks.has(weekKey)) continue;
      seenWeeks.add(weekKey);

      let pick: Date | null = null;
      let pickDistance = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 7; i++) {
        const candidate = addDays(weekStart, i);
        if (isTrainingDay(candidate)) continue;
        const distance = Math.abs(i - 3);
        if (distance < pickDistance) {
          pick = candidate;
          pickDistance = distance;
        }
      }
      if (!pick) continue;

      const at = atTime(pick, prefs.hour, prefs.minute);
      const inWindow = pick.getTime() >= today.getTime() && pick.getTime() < windowEnd.getTime();
      if (inWindow && at.getTime() > nowMs + MIN_LEAD_MS) {
        planned.push({
          id: `${REMINDER_ID_PREFIX}consistency.${localDateKey(pick)}`,
          kind: 'consistency',
          at,
        });
      }
    }
  }

  return planned.sort((a, b) => a.at.getTime() - b.at.getTime());
};

export const formatReminderTime = (hour: number, minute: number): string => {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
};

export type SnoozePresetOption = '30m' | '1h' | 'tonight';

const TONIGHT_CANDIDATES: { hour: number; minute: number }[] = [
  { hour: 19, minute: 0 },
  { hour: 20, minute: 30 },
  { hour: 21, minute: 30 },
];

export const validateSameDaySnoozeDate = (
  target: Date,
  now: Date = new Date()
): { date?: Date; error?: string } => {
  if (localDateKey(target) !== localDateKey(now)) {
    return { error: 'Not enough time left today. Choose an earlier time today.' };
  }
  if (target.getTime() <= now.getTime() + MIN_LEAD_MS) {
    return { error: 'That time has already passed today. Choose a later time.' };
  }
  return { date: target };
};

export const resolveTonightSnoozeDate = (
  now: Date = new Date()
): { date?: Date; error?: string } => {
  for (const slot of TONIGHT_CANDIDATES) {
    const candidate = atTime(now, slot.hour, slot.minute);
    if (candidate.getTime() > now.getTime() + MIN_LEAD_MS) {
      return { date: candidate };
    }
  }
  return { error: 'Tonight options have passed. Use Choose Time for a later time tonight.' };
};

export const resolveSnoozeOptionDate = (
  option: SnoozePresetOption,
  now: Date = new Date()
): { date?: Date; error?: string } => {
  if (option === '30m') {
    return validateSameDaySnoozeDate(new Date(now.getTime() + 30 * 60_000), now);
  }
  if (option === '1h') {
    return validateSameDaySnoozeDate(new Date(now.getTime() + 60 * 60_000), now);
  }
  return resolveTonightSnoozeDate(now);
};


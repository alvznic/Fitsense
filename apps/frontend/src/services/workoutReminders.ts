import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { DeviceEventEmitter, Platform } from 'react-native';
import { api } from './api';
import { getAuthToken } from './auth';
import {
  DEFAULT_REMINDER_PREFS,
  REMINDER_ID_PREFIX,
  REMINDER_MESSAGES,
  ReminderKind,
  ReminderPrefs,
  buildReminderPlan,
  localDateKey,
} from './workoutReminderPlan';

export { REMINDER_MESSAGES, formatReminderTime } from './workoutReminderPlan';
export type { ReminderKind, ReminderPrefs } from './workoutReminderPlan';

const PREFS_STORAGE_KEY = '@fitsense_workout_reminder_prefs_v1';
const TRAINING_DAYS_CACHE_KEY = '@fitsense_cached_training_days_v1';
// Fresh channel ID so Android does not reuse any channel cached with broken sound settings.
const CHANNEL_ID = 'workout-reminders-high';
const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Serializes sync/cancel operations so overlapping triggers can never double-schedule. */
let syncChain: Promise<unknown> = Promise.resolve();

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

export interface ReminderSyncResult {
  scheduled: number;
  nextScheduledAt?: Date | null;
  permission: ReminderPermission;
  skipped?: 'disabled' | 'unconfigured' | 'signed-out' | 'no-schedule' | 'profile-unavailable' | 'unsupported';
  error?: string;
}

if (isSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export const getReminderPrefs = async (): Promise<ReminderPrefs> => {
  try {
    const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_PREFS };
    const parsed = JSON.parse(raw);
    const workoutReminderEnabled = parsed?.workoutReminderEnabled !== false;
    const consistencyReminderEnabled = parsed?.consistencyReminderEnabled !== false;
    const followUpReminderEnabled = parsed?.followUpReminderEnabled !== false;
    return {
      enabled: parsed?.enabled === true,
      timeConfigured: parsed?.timeConfigured === true,
      workoutReminderEnabled,
      consistencyReminderEnabled,
      followUpReminderEnabled,
      hour: Number.isInteger(parsed?.hour) && parsed.hour >= 0 && parsed.hour <= 23 ? parsed.hour : DEFAULT_REMINDER_PREFS.hour,
      minute: Number.isInteger(parsed?.minute) && parsed.minute >= 0 && parsed.minute <= 59 ? parsed.minute : DEFAULT_REMINDER_PREFS.minute,
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFS };
  }
};

const savePrefs = async (prefs: ReminderPrefs): Promise<void> => {
  await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  DeviceEventEmitter.emit('REMINDERS_UPDATED');
};

const ensureChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Workout reminders',
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: true,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#E61E4D',
  });
};

export const getReminderPermission = async (): Promise<ReminderPermission> => {
  if (!isSupported) return 'denied';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  return current.canAskAgain ? 'undetermined' : 'denied';
};

const requestReminderPermission = async (): Promise<ReminderPermission> => {
  if (!isSupported) return 'denied';
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'denied';
  const next = await Notifications.requestPermissionsAsync();
  return next.granted ? 'granted' : 'denied';
};

const cancelPending = async (): Promise<void> => {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => n.identifier.startsWith(REMINDER_ID_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
};

/**
 * Logout cleanup: cancels every pending FitSense workout notification and forgets the
 * reminder preferences so the next account on this device starts from a clean state.
 */
export const clearWorkoutRemindersOnLogout = async (): Promise<void> => {
  if (!isSupported) return;
  const next = syncChain
    .catch(() => undefined)
    .then(async () => {
      await cancelPending();
      await AsyncStorage.multiRemove([PREFS_STORAGE_KEY, TRAINING_DAYS_CACHE_KEY]);
      DeviceEventEmitter.emit('REMINDERS_UPDATED');
    })
    .catch((e) => console.warn('[Reminders] Failed to clear reminders on logout:', e));
  syncChain = next;
  await next;
};

const readCachedTrainingDays = async (): Promise<string[] | null> => {
  try {
    const raw = await AsyncStorage.getItem(TRAINING_DAYS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
};

const loadTrainingDays = async (): Promise<string[] | null> => {
  let profileDays: string[] | null = null;
  try {
    const profileRes = await api.get('/auth/profile');
    const raw = profileRes.data?.availableDays || profileRes.data?.trainingDays;
    profileDays = Array.isArray(raw) ? raw : [];
  } catch {
    return readCachedTrainingDays();
  }
  if (profileDays.length > 0) {
    await AsyncStorage.setItem(TRAINING_DAYS_CACHE_KEY, JSON.stringify(profileDays)).catch(() => undefined);
    return profileDays;
  }

  // Same fallback the dashboard uses when the profile has no explicit training days.
  try {
    const plansRes = await api.get('/workouts');
    const plans = Array.isArray(plansRes.data) ? plansRes.data : [];
    const fallbackDays = plans.map((p: any) => p?.day).filter((d: any) => typeof d === 'string' && d.length > 0);
    if (fallbackDays.length > 0) {
      await AsyncStorage.setItem(TRAINING_DAYS_CACHE_KEY, JSON.stringify(fallbackDays)).catch(() => undefined);
    }
    return fallbackDays;
  } catch {
    return (await readCachedTrainingDays()) ?? [];
  }
};

const hasLoggedSessionToday = async (now: Date): Promise<boolean> => {
  try {
    const todayKey = localDateKey(now);
    const res = await api.get('/workouts/sessions');
    const sessions = Array.isArray(res.data) ? res.data : [];
    return sessions.some((s: any) => s?.completedAt && localDateKey(new Date(s.completedAt)) === todayKey);
  } catch {
    return false;
  }
};

const runSync = async (): Promise<ReminderSyncResult> => {
  if (!isSupported) return { scheduled: 0, permission: 'denied', skipped: 'unsupported' };

  const prefs = await getReminderPrefs();
  if (!prefs.enabled) {
    await cancelPending();
    return { scheduled: 0, permission: await getReminderPermission(), skipped: 'disabled' };
  }
  if (prefs.timeConfigured !== true) {
    await cancelPending();
    return { scheduled: 0, permission: await getReminderPermission(), skipped: 'unconfigured' };
  }

  const token = await getAuthToken();
  if (!token) {
    await cancelPending();
    return { scheduled: 0, permission: await getReminderPermission(), skipped: 'signed-out' };
  }

  const permission = await getReminderPermission();
  if (permission !== 'granted') {
    await cancelPending();
    return { scheduled: 0, permission };
  }

  const trainingDays = await loadTrainingDays();
  if (trainingDays === null) {
    // Offline or backend unavailable with no cached schedule: keep whatever is already scheduled.
    return { scheduled: 0, permission, skipped: 'profile-unavailable' };
  }

  const now = new Date();
  const completedToday = await hasLoggedSessionToday(now);

  const plan = buildReminderPlan({ now, trainingDays, prefs, completedToday });

  await ensureChannel();
  await cancelPending();

  for (const item of plan) {
    const message = REMINDER_MESSAGES[item.kind];
    await Notifications.scheduleNotificationAsync({
      identifier: item.id,
      content: {
        title: message.title,
        body: message.body,
        ...(Platform.OS === 'ios' ? { sound: true } : {}),
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { type: item.kind, route: 'workouts' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.at,
        channelId: CHANNEL_ID,
      },
    });
  }

  const nextWorkoutReminder = plan.find((item) => item.kind === 'reminder');
  return {
    scheduled: plan.length,
    nextScheduledAt: (nextWorkoutReminder ?? plan[0])?.at ?? null,
    permission,
    skipped: plan.length === 0 && trainingDays.length === 0 ? 'no-schedule' : undefined,
  };
};

/**
 * Rebuilds the pending notifications from the user's training days and logged sessions.
 * Calls are serialized so overlapping triggers (app resume, session saved, settings change)
 * can never interleave and double-schedule.
 */
export const syncWorkoutReminders = (): Promise<ReminderSyncResult> => {
  const next = syncChain.then(runSync, runSync).catch((e) => {
    const message = e instanceof Error ? e.message : 'Failed to schedule workout notifications.';
    console.warn('[Reminders] Sync failed:', e);
    return { scheduled: 0, permission: 'undetermined' as ReminderPermission, error: message };
  });
  syncChain = next;
  return next;
};

/** Turns reminders on: asks for notification permission first, then schedules. */
export const enableWorkoutReminders = async (): Promise<ReminderSyncResult> => {
  const permission = await requestReminderPermission();
  if (permission !== 'granted') {
    return { scheduled: 0, permission };
  }
  const prefs = await getReminderPrefs();
  const noneActive =
    prefs.workoutReminderEnabled === false &&
    prefs.consistencyReminderEnabled === false &&
    prefs.followUpReminderEnabled === false;
  await savePrefs({
    ...prefs,
    enabled: true,
    workoutReminderEnabled: noneActive ? true : prefs.workoutReminderEnabled !== false,
    consistencyReminderEnabled: noneActive ? true : prefs.consistencyReminderEnabled !== false,
    followUpReminderEnabled: noneActive ? true : prefs.followUpReminderEnabled !== false,
  });
  return syncWorkoutReminders();
};

export const disableWorkoutReminders = async (): Promise<void> => {
  const prefs = await getReminderPrefs();
  await savePrefs({ ...prefs, enabled: false });
  await syncWorkoutReminders();
};

export const updateReminderTypeToggle = async (
  kind: ReminderKind,
  nextValue: boolean
): Promise<ReminderSyncResult> => {
  const prefs = await getReminderPrefs();
  if (nextValue) {
    const permission = await requestReminderPermission();
    if (permission !== 'granted') {
      return { scheduled: 0, permission };
    }
  }
  const nextPrefs: ReminderPrefs = {
    ...prefs,
    workoutReminderEnabled: kind === 'reminder' ? nextValue : prefs.workoutReminderEnabled !== false,
    consistencyReminderEnabled:
      kind === 'consistency' ? nextValue : prefs.consistencyReminderEnabled !== false,
    followUpReminderEnabled: kind === 'followup' ? nextValue : prefs.followUpReminderEnabled !== false,
  };
  const anyEnabled = Boolean(
    nextPrefs.workoutReminderEnabled ||
      nextPrefs.consistencyReminderEnabled ||
      nextPrefs.followUpReminderEnabled
  );
  nextPrefs.enabled = nextValue ? true : prefs.enabled && anyEnabled;
  await savePrefs(nextPrefs);
  return syncWorkoutReminders();
};

export const updateReminderTime = async (hour: number, minute: number): Promise<ReminderSyncResult> => {
  const permission = await requestReminderPermission();
  const prefs = await getReminderPrefs();
  if (permission !== 'granted') {
    await savePrefs({ ...prefs, hour, minute, timeConfigured: true });
    return { scheduled: 0, nextScheduledAt: null, permission };
  }
  const noneActive =
    prefs.workoutReminderEnabled === false &&
    prefs.consistencyReminderEnabled === false &&
    prefs.followUpReminderEnabled === false;
  await savePrefs({
    ...prefs,
    enabled: true,
    timeConfigured: true,
    workoutReminderEnabled: noneActive ? true : prefs.workoutReminderEnabled !== false,
    consistencyReminderEnabled: noneActive ? true : prefs.consistencyReminderEnabled !== false,
    followUpReminderEnabled: noneActive ? true : prefs.followUpReminderEnabled !== false,
    hour,
    minute,
  });
  return syncWorkoutReminders();
};

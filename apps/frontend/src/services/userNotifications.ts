import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import { api } from './api';
import { getAuthToken, getUser } from './auth';

export type UserNotificationCategory =
  | 'workout_plan'
  | 'performance_report'
  | 'achievement'
  | 'subscription'
  | 'account'
  | 'announcement';

export interface UserNotificationItem {
  id: string;
  category: UserNotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  route: string;
  read: boolean;
}

interface PersistedInboxState {
  readIds: string[];
  deletedIds: string[];
}

const STORAGE_PREFIX = '@fitsense_user_inbox_v1_';

async function resolveUserScope(profileId?: number | string | null): Promise<string> {
  if (profileId !== undefined && profileId !== null && String(profileId).length > 0) {
    return `customer_${profileId}`;
  }
  const user = await getUser();
  if (user?.id || user?.userId || user?.email) {
    return `user_${user.id || user.userId || user.email}`;
  }
  return 'default';
}

async function loadInboxState(scope: string): Promise<PersistedInboxState> {
  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_PREFIX}${scope}`);
    if (!raw) return { readIds: [], deletedIds: [] };
    const parsed = JSON.parse(raw);
    return {
      readIds: Array.isArray(parsed?.readIds) ? parsed.readIds : [],
      deletedIds: Array.isArray(parsed?.deletedIds) ? parsed.deletedIds : [],
    };
  } catch {
    return { readIds: [], deletedIds: [] };
  }
}

async function saveInboxState(scope: string, state: PersistedInboxState): Promise<void> {
  await AsyncStorage.setItem(`${STORAGE_PREFIX}${scope}`, JSON.stringify(state));
}

function buildFromClientEndpoints(
  profile: any,
  plans: any[],
  sessions: any[],
  subscription: any,
  latestScan: any
): Omit<UserNotificationItem, 'read'>[] {
  if (!profile || (!profile.id && !profile.userid && !profile.firstName)) {
    return [];
  }

  const cid = profile.id || profile.userid || 'me';
  const items: Omit<UserNotificationItem, 'read'>[] = [];

  // 1. Workout Plan Updates
  if (Array.isArray(plans) && plans.length > 0) {
    const sortedPlans = [...plans].sort(
      (a, b) =>
        new Date(b?.updatedAt || b?.createdAt || 0).getTime() -
        new Date(a?.updatedAt || a?.createdAt || 0).getTime()
    );
    const latestPlan = sortedPlans[0];
    const totalExercises = plans.reduce(
      (sum, p) => sum + (Array.isArray(p?.exercises) ? p.exercises.length : 0),
      0
    );
    const programTitle =
      profile.currentProgramName || latestPlan?.programName || latestPlan?.name || 'Training Split';
    const planUpdatedIso = new Date(
      latestPlan?.updatedAt || latestPlan?.createdAt || profile.updatedAt || Date.now()
    ).toISOString();

    items.push({
      id: `plan-update-${cid}-${latestPlan?.id || plans.length}-${planUpdatedIso.slice(0, 10)}`,
      category: 'workout_plan',
      title: `Workout Plan Updated: ${programTitle}`,
      message: `Your ${plans.length}-day training split with ${totalExercises} prescribed exercises is ready in your Workouts tab.`,
      createdAt: planUpdatedIso,
      route: '/(customers)/(tabs)/workouts',
    });
  }

  // 2. Completed Workout Performance Reports (up to 5 most recent sessions)
  const validSessions = Array.isArray(sessions) ? sessions : [];
  const recentSessions = validSessions.slice(0, 5);
  for (const s of recentSessions) {
    const setsCount = Array.isArray(s?.exercises) ? s.exercises.length : 0;
    const completedIso = new Date(s?.completedAt || s?.createdAt || Date.now()).toISOString();
    items.push({
      id: `performance-report-${cid}-${s?.id || completedIso}`,
      category: 'performance_report',
      title: `Performance Report: ${s?.name || 'Workout Session'}`,
      message: `Completed ${setsCount} ${setsCount === 1 ? 'set' : 'sets'} with ${s?.averageAccuracy ?? 0}% form accuracy and ${s?.energyKcal ?? 0} kcal burned. Tap to view your report.`,
      createdAt: completedIso,
      route: '/(customers)/(tabs)/history',
    });
  }

  // 3. Fitness Progress Achievements
  if (validSessions.length >= 1) {
    const firstSession = validSessions[validSessions.length - 1];
    items.push({
      id: `achievement-first-workout-${cid}-${firstSession?.id || '1'}`,
      category: 'achievement',
      title: 'Achievement Unlocked: First AI Workout',
      message: `You logged your first AI-tracked workout (${firstSession?.name || 'Workout'}). Keep building momentum.`,
      createdAt: new Date(
        firstSession?.completedAt || firstSession?.createdAt || Date.now()
      ).toISOString(),
      route: '/(customers)/(tabs)/history',
    });
  }

  const highAccuracySession = validSessions.find((s) => (s?.averageAccuracy || 0) >= 90);
  if (highAccuracySession) {
    items.push({
      id: `achievement-precision-${cid}-${highAccuracySession.id}`,
      category: 'achievement',
      title: `Form Precision Milestone: ${highAccuracySession.averageAccuracy}%`,
      message: `Reached ${highAccuracySession.averageAccuracy}% camera form accuracy during ${highAccuracySession.name || 'your workout'}.`,
      createdAt: new Date(
        highAccuracySession.completedAt || highAccuracySession.createdAt || Date.now()
      ).toISOString(),
      route: '/(customers)/(tabs)/history',
    });
  }

  if (validSessions.length >= 3) {
    const totalKcal = validSessions.reduce((sum, s) => sum + (Number(s?.energyKcal) || 0), 0);
    const latestSession = validSessions[0];
    items.push({
      id: `achievement-sessions-${cid}-${validSessions.length}`,
      category: 'achievement',
      title: `Consistency Milestone: ${validSessions.length} Workouts Logged`,
      message: `You have completed ${validSessions.length} workouts totaling ${totalKcal.toLocaleString()} kcal burned.`,
      createdAt: new Date(
        latestSession?.completedAt || latestSession?.createdAt || Date.now()
      ).toISOString(),
      route: '/(customers)/(tabs)/history',
    });
  }

  if (latestScan && (latestScan.id || latestScan.postureScore || latestScan.posture?.score)) {
    const score = latestScan.postureScore ?? latestScan.posture?.score ?? 85;
    const soma =
      profile.somatotype ||
      latestScan.muscleMetrics?.somatotype ||
      latestScan.muscle_metrics?.somatotype ||
      'Baseline';
    items.push({
      id: `achievement-scan-${cid}-${latestScan.id || 'latest'}`,
      category: 'achievement',
      title: `Biometric Scan Completed: ${score}/100`,
      message: `Your posture and somatotype scan (${soma}) has been recorded.`,
      createdAt: new Date(
        latestScan.scannedAt || latestScan.createdAt || profile.updatedAt || Date.now()
      ).toISOString(),
      route: '/(customers)/(tabs)/scan',
    });
  }

  // 4. Subscription Updates and Expiration Notices
  const tier = String(
    subscription?.subscriptionTier || profile?.subscriptionTier || 'FREE_TRIAL'
  ).toUpperCase();
  const status = String(
    subscription?.subscriptionStatus || profile?.subscriptionStatus || 'TRIALING'
  ).toUpperCase();
  const isPaid = tier === 'MONTHLY' || tier === 'YEARLY';
  const endDateRaw = isPaid
    ? subscription?.subscriptionEndDate || profile?.subscriptionEndDate
    : subscription?.trialEndDate || profile?.trialEndDate;
  const startDateRaw =
    (isPaid
      ? subscription?.subscriptionStartDate || profile?.subscriptionStartDate
      : subscription?.trialStartDate || profile?.trialStartDate) ||
    profile?.createdAt ||
    new Date().toISOString();

  const daysLeft =
    typeof subscription?.daysRemaining === 'number'
      ? subscription.daysRemaining
      : endDateRaw
      ? Math.max(
          0,
          Math.ceil((new Date(endDateRaw).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        )
      : isPaid
      ? 30
      : 14;

  if (status === 'EXPIRED' || (endDateRaw && daysLeft <= 0)) {
    items.push({
      id: `subscription-expired-${cid}-${tier}`,
      category: 'subscription',
      title: isPaid ? 'Membership Expired' : 'Free Trial Ended',
      message: isPaid
        ? 'Your FitSense Pro subscription has expired. Renew your plan to keep full access.'
        : 'Your 14-day free trial has ended. Upgrade to FitSense Pro to continue your AI training plan.',
      createdAt: new Date(endDateRaw || profile.updatedAt || Date.now()).toISOString(),
      route: '/(customers)/membership',
    });
  } else if (daysLeft <= 3) {
    items.push({
      id: `subscription-expiring-${cid}-${tier}-${daysLeft}`,
      category: 'subscription',
      title: isPaid
        ? 'Membership Renewing Soon'
        : `Free Trial Ending in ${daysLeft} ${daysLeft === 1 ? 'Day' : 'Days'}`,
      message: isPaid
        ? `Your ${tier === 'YEARLY' ? 'Pro Yearly' : 'Pro Monthly'} cycle has ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} remaining.`
        : `You have ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left in your 14-day free trial. View membership options anytime.`,
      createdAt: new Date(profile.updatedAt || Date.now()).toISOString(),
      route: '/(customers)/membership',
    });
  } else {
    items.push({
      id: `subscription-status-${cid}-${tier}-${status}`,
      category: 'subscription',
      title: isPaid
        ? `FitSense Pro ${tier === 'YEARLY' ? 'Yearly' : 'Monthly'} Active`
        : '14-Day Free Trial Active',
      message: isPaid
        ? `Your FitSense Pro membership is active with ${daysLeft} days remaining in your current cycle.`
        : `Your 14-day FitSense Pro trial is active (${daysLeft} days remaining).`,
      createdAt: new Date(startDateRaw).toISOString(),
      route: '/(customers)/membership',
    });
  }

  // 5. Account-Related Updates
  const daysList: string[] = Array.isArray(profile.availableDays) ? profile.availableDays : [];
  items.push({
    id: `account-profile-${cid}-${daysList.join('-')}`,
    category: 'account',
    title: `Account Profile: ${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
    message:
      daysList.length > 0
        ? `Training schedule configured for ${daysList.join(', ')}${profile.goal ? ` with goal: ${profile.goal}` : ''}.`
        : 'Complete your training days and fitness goal in Profile Settings to personalize your plan.',
    createdAt: new Date(profile.updatedAt || profile.createdAt || Date.now()).toISOString(),
    route: '/(customers)/(tabs)/profile',
  });

  // 6. Important FitSense Announcement
  items.push({
    id: `announcement-ai-vision-${cid}`,
    category: 'announcement',
    title: 'FitSense AI Vision & Performance Charts',
    message:
      'Real-time camera form tracking and visual multi-week performance charts are active on your account.',
    createdAt: new Date(profile.createdAt || Date.now()).toISOString(),
    route: '/(customers)/(tabs)/history',
  });

  return items;
}

export async function fetchUserNotifications(): Promise<UserNotificationItem[]> {
  const token = await getAuthToken();
  if (!token) return [];

  let rawItems: Omit<UserNotificationItem, 'read'>[] = [];
  let scope = await resolveUserScope(null);

  try {
    const res = await api.get('/notifications');
    const backendList = res.data?.notifications;
    if (Array.isArray(backendList) && backendList.length > 0) {
      rawItems = backendList;
      const firstIdMatch = String(backendList[0]?.id || '').match(/-(\d+)-/);
      if (firstIdMatch?.[1]) {
        scope = await resolveUserScope(firstIdMatch[1]);
      }
    }
  } catch {
    // Fallback to synthesizing from the user's real backend endpoints if /notifications is not mounted yet
  }

  if (rawItems.length === 0) {
    try {
      const [profileRes, plansRes, sessionsRes, subRes, scanRes] = await Promise.all([
        api.get('/auth/profile').catch(() => ({ data: null })),
        api.get('/workouts').catch(() => ({ data: [] })),
        api.get('/workouts/sessions').catch(() => ({ data: [] })),
        api.get('/subscription/status').catch(() => ({ data: null })),
        api.get('/scans/latest').catch(() => ({ data: null })),
      ]);
      const profile = profileRes.data;
      scope = await resolveUserScope(profile?.id || profile?.userid);
      rawItems = buildFromClientEndpoints(
        profile,
        Array.isArray(plansRes.data) ? plansRes.data : [],
        Array.isArray(sessionsRes.data) ? sessionsRes.data : [],
        subRes.data,
        scanRes.data?.data || scanRes.data
      );
    } catch {
      return [];
    }
  }

  const state = await loadInboxState(scope);
  const readSet = new Set(state.readIds);
  const deletedSet = new Set(state.deletedIds);

  // Deduplicate by id and apply persisted read/deleted states
  const seen = new Set<string>();
  const finalItems: UserNotificationItem[] = [];
  for (const item of rawItems) {
    if (!item?.id || seen.has(item.id) || deletedSet.has(item.id)) continue;
    seen.add(item.id);
    finalItems.push({
      ...item,
      read: Boolean((item as any).read) || readSet.has(item.id),
    });
  }

  finalItems.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return finalItems;
}

async function resolveCurrentScope(): Promise<string> {
  try {
    const profileRes = await api.get('/auth/profile');
    return resolveUserScope(profileRes.data?.id || profileRes.data?.userid);
  } catch {
    return resolveUserScope(null);
  }
}

export async function markUserNotificationRead(id: string): Promise<void> {
  const scope = await resolveCurrentScope();
  const state = await loadInboxState(scope);
  if (!state.readIds.includes(id)) {
    state.readIds.push(id);
    await saveInboxState(scope, state);
  }
  await api.patch(`/notifications/${encodeURIComponent(id)}/read`).catch(() => {});
  DeviceEventEmitter.emit('USER_NOTIFICATIONS_UPDATED');
}

export async function markAllUserNotificationsRead(ids: string[]): Promise<void> {
  const scope = await resolveCurrentScope();
  const state = await loadInboxState(scope);
  const merged = Array.from(new Set([...state.readIds, ...ids]));
  await saveInboxState(scope, { ...state, readIds: merged });
  await api.post('/notifications/read-all').catch(() => {});
  DeviceEventEmitter.emit('USER_NOTIFICATIONS_UPDATED');
}

export async function deleteUserNotification(id: string): Promise<void> {
  const scope = await resolveCurrentScope();
  const state = await loadInboxState(scope);
  if (!state.deletedIds.includes(id)) {
    state.deletedIds.push(id);
  }
  state.readIds = state.readIds.filter((r) => r !== id);
  await saveInboxState(scope, state);
  await api.delete(`/notifications/${encodeURIComponent(id)}`).catch(() => {});
  DeviceEventEmitter.emit('USER_NOTIFICATIONS_UPDATED');
}

export function formatNotificationDateTime(iso: string): { dateLabel: string; timeLabel: string } {
  const d = new Date(iso);
  if (isNaN(d.getTime())) {
    return { dateLabel: 'Recent', timeLabel: '' };
  }
  const dateLabel = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeLabel = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return { dateLabel, timeLabel };
}


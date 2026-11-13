import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../../../services/api';
import { resolveExerciseWeight } from '../../../services/exerciseWeight';
import { estimateCompletedBurn, estimateCompletedDuration } from '../../../services/exerciseCalorie';
import {
  ViolationSummaryItem,
  aggregateViolationList,
  buildViolationDiagnostic,
  getViolationTotalCount,
  normalizeViolationList,
} from '../../../constants/formViolations';

export interface MuscleGroupVolume {
  group: 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core';
  sets: number;
  percentage: number;
  color: string;
}

const MUSCLE_GROUP_COLORS: Record<string, string> = {
  Chest: '#E11D48',
  Back: '#2563EB',
  Shoulders: '#D97706',
  Arms: '#7C3AED',
  Legs: '#059669',
  Core: '#0891B2',
};

export function getMuscleGroup(exerciseName: string): 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' {
  const norm = (exerciseName || '').toLowerCase();
  if (norm.includes('bench') || norm.includes('chest') || norm.includes('push-up') || norm.includes('pushup') || norm.includes('fly')) {
    return 'Chest';
  }
  if (norm.includes('pull-up') || norm.includes('pullup') || norm.includes('lat') || norm.includes('row') || norm.includes('deadlift')) {
    return 'Back';
  }
  if (norm.includes('shoulder') || norm.includes('lateral raise') || norm.includes('overhead press') || norm.includes('military') || norm.includes('delt')) {
    return 'Shoulders';
  }
  if (norm.includes('curl') || norm.includes('bicep') || norm.includes('tricep') || norm.includes('dip') || norm.includes('skull')) {
    return 'Arms';
  }
  if (norm.includes('squat') || norm.includes('lunge') || norm.includes('leg') || norm.includes('calf') || norm.includes('hamstring') || norm.includes('quad')) {
    return 'Legs';
  }
  if (norm.includes('plank') || norm.includes('crunch') || norm.includes('core') || norm.includes('ab') || norm.includes('climber') || norm.includes('twist')) {
    return 'Core';
  }
  return 'Arms';
}

export function parseExerciseWeightKg(weightStr: string = '', exerciseName: string = ''): number {
  const match = weightStr.match(/(\d+(?:\.\d+)?)\s*kg/i);
  if (match) {
    return parseFloat(match[1]);
  }
  const clean = (exerciseName || '').toLowerCase();
  if (clean.includes('squat')) return 40;
  if (clean.includes('push-up') || clean.includes('pushup')) return 30;
  if (clean.includes('pull-up') || clean.includes('pullup')) return 45;
  if (clean.includes('curl')) return 10;
  if (clean.includes('press')) return 12;
  if (clean.includes('raise')) return 6;
  if (clean.includes('lunge')) return 20;
  if (clean.includes('plank')) return 0;
  return 10;
}

export function findMatchingPrescribedExercise(
  prescribedList: any[],
  exerciseName: string,
  workoutExerciseId?: number | null
): any | null {
  if (!Array.isArray(prescribedList) || prescribedList.length === 0) return null;

  if (workoutExerciseId) {
    const byId = prescribedList.find((p) => p.id === workoutExerciseId);
    if (byId) return byId;
  }

  const cleanName = (exerciseName || '').trim().toLowerCase();
  if (!cleanName) return null;

  // 1. Exact match
  const exact = prescribedList.find(
    (p) => (p.name || p.exerciseName || '').trim().toLowerCase() === cleanName
  );
  if (exact) return exact;

  // 2. Normalized match (stripping equipment words/prefixes)
  const stripEquip = (str: string) =>
    str
      .toLowerCase()
      .replace(/\b(dumbbell|dumbbells|barbell|barbells|kettlebell|kettlebells|bodyweight|cable|machine|band|bands|weighted)\b/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();

  const cleanStripped = stripEquip(cleanName);
  if (cleanStripped.length >= 3) {
    const norm = prescribedList.find((p) => {
      const pStripped = stripEquip(p.name || p.exerciseName || '');
      return (
        pStripped === cleanStripped ||
        (pStripped.length >= 3 && cleanStripped.includes(pStripped)) ||
        (cleanStripped.length >= 3 && pStripped.includes(cleanStripped))
      );
    });
    if (norm) return norm;
  }

  return null;
}

const MOVEMENT_BIOMECHANICS_MAP: Record<string, { mastered: string; proficient: string; needsFocus: string }> = {
  'dumbbell lateral raises': {
    mastered: 'Good form! Keep it up! Zero movement violations detected by camera.',
    proficient: 'Keep your arms mostly straight and do not lift higher than your shoulders.',
    needsFocus: 'Stop swinging your body! Stand straight, keep arms mostly straight, and lift to shoulder level.',
  },
  'lateral raises': {
    mastered: 'Good form! Keep it up! Zero movement violations detected by camera.',
    proficient: 'Keep your arms mostly straight and do not lift higher than your shoulders.',
    needsFocus: 'Stop swinging your body! Stand straight, keep arms mostly straight, and lift to shoulder level.',
  },
  'dumbbell bicep curls': {
    mastered: 'Good form! Keep it up! Strict form and full extension maintained.',
    proficient: 'Keep your elbows pinned to your sides and curl all the way up.',
    needsFocus: 'Stop swinging your body! Keep elbows pinned to your sides and curl with strict form.',
  },
  'bicep curls': {
    mastered: 'Good form! Keep it up! Strict form and full extension maintained.',
    proficient: 'Keep your elbows pinned to your sides and curl all the way up.',
    needsFocus: 'Stop swinging your body! Keep elbows pinned to your sides and curl with strict form.',
  },
  'bodyweight squats': {
    mastered: 'Great form! Keep it up! Deep hip hinge and knee tracking maintained.',
    proficient: 'Keep your chest up and push your knees out throughout each rep.',
    needsFocus: 'Squat deeper to break parallel, push your knees out, and keep chest up.',
  },
  'squats': {
    mastered: 'Great form! Keep it up! Deep hip hinge and knee tracking maintained.',
    proficient: 'Keep your chest up and push your knees out throughout each rep.',
    needsFocus: 'Squat deeper to break parallel, push your knees out, and keep chest up.',
  },
  'dumbbell shoulder press': {
    mastered: 'Good form! Keep it up! Clean vertical path and shoulder stability maintained.',
    proficient: 'Good form. Press straight overhead and control the lowering phase.',
    needsFocus: 'Form breakdown detected. Stand straight, keep core braced, and press with control.',
  },
  'bodyweight push-ups': {
    mastered: 'Good form! Keep it up! Full range of motion and neutral spine maintained.',
    proficient: 'Good form. Keep core tight and avoid lower-back sagging at lockout.',
    needsFocus: 'Form breakdown detected. Maintain strict plank alignment and control your descent.',
  },
  'bodyweight calf raises': {
    mastered: 'Great calf raise! Full ankle plantarflexion and straight knee alignment maintained.',
    proficient: 'Rise higher onto your toes for a full contraction and pause at the top.',
    needsFocus: 'Keep your knees straight! Lift with your calves and avoid bouncing at the bottom.',
  },
  'calf raises': {
    mastered: 'Great calf raise! Full ankle plantarflexion and straight knee alignment maintained.',
    proficient: 'Rise higher onto your toes for a full contraction and pause at the top.',
    needsFocus: 'Keep your knees straight! Lift with your calves and avoid bouncing at the bottom.',
  },
  'dumbbell shrugs': {
    mastered: 'Great shrug! Symmetric upper trapezius elevation and straight arms maintained.',
    proficient: 'Shrug both shoulders up evenly toward your ears and pause at the top.',
    needsFocus: 'Keep your arms down and mostly straight, and avoid swinging your torso.',
  },
};

const DAY_ORDER: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

function formatShortMonthDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '0m';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

function getWeekBounds(d: Date): { startMonday: Date; endSunday: Date; weekKey: string; weekLabel: string } {
  const date = new Date(d);
  if (isNaN(date.getTime())) {
    const fallback = new Date();
    return getWeekBounds(fallback);
  }
  const day = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const year = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const dayNum = String(monday.getDate()).padStart(2, '0');
  const weekKey = `${year}-${m}-${dayNum}`;

  const formatShort = (dt: Date) => dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const weekLabel = `${formatShort(monday)} – ${formatShort(sunday)}`;

  return { startMonday: monday, endSunday: sunday, weekKey, weekLabel };
}

export interface MobileDayPerformance {
  day: string;
  dayIndex: number;
  planName: string;
  programName?: string;
  isScheduled: boolean;
  sessionsCount: number;
  lastCompletedDate: string;
  averageAccuracy: number;
  complianceRate: number;
  weekRange: string;
  totalDurationMins: number;
  totalDurationSecs?: number;
  totalEnergyKcal: number;
  exercisesDone: Array<{
    name: string;
    sets: number;
    reps: number;
    isTargetReached?: boolean;
    avgAccuracy: number;
    lastPerformedDate?: string;
    completedKcal?: number;
    totalPrescribedKcal?: number;
    completedDurationMinutes?: number;
    completedDurationSeconds?: number;
    totalPrescribedDurationMinutes?: number;
  }>;
  prescribedExercises: Array<{
    name: string;
    sets?: number;
    reps?: number | null;
    targetWeight?: string | null;
    executed: boolean;
    completedKcal?: number;
    totalPrescribedKcal?: number;
    completedDurationMinutes?: number;
    completedDurationSeconds?: number;
    totalPrescribedDurationMinutes?: number;
  }>;
  completedExercisesCount?: number;
  totalPrescribedExercisesCount?: number;
  completedSetsCount?: number;
  totalPrescribedSetsCount?: number;
  sessions: any[];
}

export interface MobileWeeklyCard {
  id: string;
  name: string;
  weekRange: string;
  status: 'Active' | 'Completed';
  totalDays: number;
  scheduledCount: number;
  activeSessionsCount: number;
  totalCompletedSets?: number;
  totalPrescribedSets?: number;
  averageAccuracy: number;
  totalDurationMins: number;
  totalEnergyKcal: number;
  totalSetsDone?: number;
  completedExercisesCount?: number;
  totalPrescribedExercisesCount?: number;
  muscleDistribution?: MuscleGroupVolume[];
  days: MobileDayPerformance[];
}

export default function HistoryScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [workoutPlans, setWorkoutPlans] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  // Tab mode: 'activity' (Workout Activity Feed) vs 'weekly' (All Performed Weeks & Day Breakdown)
  const [activeTab, setActiveTab] = useState<'activity' | 'weekly'>('activity');

  // Currently expanded weekly card ID (toggles open when clicked)
  const [expandedWeekId, setExpandedWeekId] = useState<string | null>(null);
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');

  // Activity Feed states
  const [selectedActivityDate, setSelectedActivityDate] = useState<string | null>(null);
  const [expandedWorkoutDate, setExpandedWorkoutDate] = useState<string | null>(null);
  const [selectedActivitySet, setSelectedActivitySet] = useState<{ cardKey: string; setNumber: number } | null>(null);

  // Dedicated scroll refs for smooth, un-conflicted tab switching
  const activityScrollRef = useRef<ScrollView>(null);
  const weeklyScrollRef = useRef<ScrollView>(null);

  const fetchData = async () => {
    try {
      const [sessionsRes, plansRes, profileRes] = await Promise.all([
        api.get('/workouts/sessions').catch((err) => {
          console.log('Error fetching sessions:', err);
          return { data: [] };
        }),
        api.get('/workouts').catch((err) => {
          console.log('Error fetching workout plans:', err);
          return { data: [] };
        }),
        api.get('/auth/profile').catch((err) => {
          console.log('Error fetching user profile:', err);
          return { data: null };
        }),
      ]);

      setSessions(sessionsRes.data || []);
      setWorkoutPlans(plansRes.data || []);
      if (profileRes.data) {
        setProfile(profileRes.data);
      }
    } catch (err) {
      console.log('Failed to fetch performance history', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, []);

  // Athlete information (Logged-in User Only)
  const athleteInfo = useMemo(() => {
    const firstName = profile?.firstName || '';
    const lastName = profile?.lastName || '';
    const athleteName = (firstName || lastName) ? `${firstName} ${lastName}`.trim() : (profile?.email?.split('@')[0] || 'Athlete');
    const fitnessLevel = profile?.fitnessLevel || 'Intermediate';
    const goal = profile?.goal || 'Strength & Conditioning';
    const programName =
      profile?.currentProgramName ||
      workoutPlans.find((p: any) => p.programName)?.programName ||
      workoutPlans[0]?.programName ||
      'Full-Body Strength & Conditioning Split';

    return {
      athleteName,
      fitnessLevel,
      goal,
      programName,
    };
  }, [profile, workoutPlans]);

  // Aggregated All Performed Weeks & Daily Workouts Breakdown
  const weeklyData = useMemo(() => {
    const programName = athleteInfo.programName;
    const currentWeekBounds = getWeekBounds(new Date());

    // 1. Group sessions into weekly buckets based on their actual completed dates
    const weekGroupsMap = new Map<
      string,
      {
        weekKey: string;
        startMonday: Date;
        endSunday: Date;
        weekLabel: string;
        sessions: any[];
      }
    >();

    // Always include current week
    weekGroupsMap.set(currentWeekBounds.weekKey, {
      weekKey: currentWeekBounds.weekKey,
      startMonday: currentWeekBounds.startMonday,
      endSunday: currentWeekBounds.endSunday,
      weekLabel: currentWeekBounds.weekLabel,
      sessions: [],
    });

    const exerciseMap = new Map<
      string,
      { totalSets: number; totalReps: number; accuracies: number[]; violationLists: (ViolationSummaryItem[] | null)[]; hasTelemetry: boolean }
    >();

    for (const s of sessions) {
      const sDate = s.completedAt ? new Date(s.completedAt) : (s.date ? new Date(s.date) : new Date());
      const bounds = getWeekBounds(sDate);

      if (!weekGroupsMap.has(bounds.weekKey)) {
        weekGroupsMap.set(bounds.weekKey, {
          weekKey: bounds.weekKey,
          startMonday: bounds.startMonday,
          endSunday: bounds.endSunday,
          weekLabel: bounds.weekLabel,
          sessions: [],
        });
      }

      weekGroupsMap.get(bounds.weekKey)!.sessions.push(s);

      // Cumulative exercise tracking across all weeks
      const exList = s.exercises && s.exercises.length > 0 ? s.exercises : [];
      if (exList.length > 0) {
        for (const ex of exList) {
          const exName = ex.exerciseName;
          const pex = findMatchingPrescribedExercise(workoutPlans.flatMap((p: any) => p.exercises || []), exName, ex.workoutExerciseId);
          const tReps = pex?.reps || 10;
          const minR = Math.max(1, Math.ceil(tReps * 0.8));
          if ((ex.repsCompleted || 0) < minR) {
            continue;
          }

          if (!exerciseMap.has(exName)) {
            exerciseMap.set(exName, {
              totalSets: 0,
              totalReps: 0,
              accuracies: [],
              violationLists: [],
              hasTelemetry: false,
            });
          }
          const gEx = exerciseMap.get(exName)!;
          gEx.totalSets += 1;
          gEx.totalReps += ex.repsCompleted || 10;
          gEx.accuracies.push(ex.accuracyScore || s.averageAccuracy || 85);
          const normalizedSetViolations = normalizeViolationList(ex.violations, exName);
          if (normalizedSetViolations !== null) {
            gEx.hasTelemetry = true;
            gEx.violationLists.push(normalizedSetViolations);
          }
        }
      }
    }

    // Sort weeks descending (most recent first)
    const sortedWeekGroups = Array.from(weekGroupsMap.values()).sort(
      (a, b) => b.startMonday.getTime() - a.startMonday.getTime()
    );

    // Retain current active week plus any historical weeks that have recorded sessions
    const activeWeekGroups = sortedWeekGroups.filter(
      (wGroup) => wGroup.weekKey === currentWeekBounds.weekKey || wGroup.sessions.length > 0
    );

    // 2. Build a MobileWeeklyCard for the active week
    const weeklyCards: MobileWeeklyCard[] = activeWeekGroups.map((wGroup) => {
      const daysMap = new Map<string, MobileDayPerformance>();

      // Pre-seed scheduled days from user's workout plans ONLY for the current active week
      const isCurrentWeek = wGroup.weekKey === currentWeekBounds.weekKey;
      if (isCurrentWeek && workoutPlans && workoutPlans.length > 0) {
        for (const p of workoutPlans) {
          const rawDay = p.day ? p.day.trim() : '';
          if (!rawDay) continue;
          const dayKey = rawDay.toLowerCase();
          const formattedDay = dayKey.charAt(0).toUpperCase() + dayKey.slice(1);

          const prescribedExercises = (p.exercises || []).map((e: any) => ({
            name: e.name || e.exerciseName,
            sets: e.sets || 3,
            reps: e.reps || 10,
            targetWeight: e.targetWeight || null,
            executed: false,
          }));

          daysMap.set(dayKey, {
            day: formattedDay,
            dayIndex: DAY_ORDER[dayKey] ?? 8,
            planName: p.name || `${formattedDay} Routine`,
            programName: p.programName || programName,
            isScheduled: true,
            sessionsCount: 0,
            completedSetsCount: 0,
            totalPrescribedSetsCount: 0,
            completedExercisesCount: 0,
            totalPrescribedExercisesCount: 0,
            lastCompletedDate: 'Awaiting session',
            averageAccuracy: 0,
            complianceRate: 0,
            weekRange: wGroup.weekLabel,
            totalDurationMins: 0,
            totalEnergyKcal: 0,
            exercisesDone: [],
            prescribedExercises,
            sessions: [],
          });
        }
      }

      // Populate sessions performed during THIS specific week
      for (const s of wGroup.sessions) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        let actualDay = '';
        if (s.completedAt) {
          const dayIdx = new Date(s.completedAt).getDay();
          actualDay = dayNames[dayIdx].toLowerCase();
        }

        let targetDayKey = '';

        // 1. If session has an explicit workoutPlanId, map to that plan's scheduled day
        if (s.workoutPlanId && workoutPlans && workoutPlans.length > 0) {
          const matchedPlan = workoutPlans.find((p) => p.id === s.workoutPlanId);
          if (matchedPlan && matchedPlan.day) {
            targetDayKey = matchedPlan.day.toLowerCase().trim();
          }
        }

        // 2. If no target day yet, check if any plan prescribes the exercise in this session
        if (!targetDayKey && workoutPlans && workoutPlans.length > 0 && s.exercises && s.exercises.length > 0) {
          const exNames = s.exercises.map((e: any) => (e.exerciseName || '').trim().toLowerCase());
          const planWithEx = workoutPlans.find((p) =>
            (p.exercises || []).some((e: any) => exNames.includes((e.name || '').trim().toLowerCase()))
          );
          if (planWithEx && planWithEx.day) {
            targetDayKey = planWithEx.day.toLowerCase().trim();
          }
        }

        // 3. If session has scheduledDay, use it
        if (!targetDayKey && s.scheduledDay) {
          targetDayKey = s.scheduledDay.toLowerCase().trim();
        }

        // 4. Fall back to the actual day of completion
        if (!targetDayKey && actualDay) {
          targetDayKey = actualDay;
        }

        if (!targetDayKey) {
          targetDayKey = 'wednesday';
        }

        const formattedDayName = targetDayKey.charAt(0).toUpperCase() + targetDayKey.slice(1).toLowerCase();

        if (!daysMap.has(targetDayKey)) {
          daysMap.set(targetDayKey, {
            day: formattedDayName,
            dayIndex: DAY_ORDER[targetDayKey] ?? 8,
            planName: s.name || `${formattedDayName} Routine`,
            programName,
            isScheduled: false,
            sessionsCount: 0,
            completedSetsCount: 0,
            totalPrescribedSetsCount: 0,
            completedExercisesCount: 0,
            totalPrescribedExercisesCount: 0,
            lastCompletedDate: s.completedAt ? s.completedAt.split('T')[0] : 'Completed',
            averageAccuracy: 0,
            complianceRate: 0,
            weekRange: wGroup.weekLabel,
            totalDurationMins: 0,
            totalEnergyKcal: 0,
            exercisesDone: [],
            prescribedExercises: [],
            sessions: [],
          });
        }

        const dayObj = daysMap.get(targetDayKey)!;

        const performedEx: Array<{ exerciseName: string; repsCompleted: number; accuracyScore: number }> =
          s.exercises && s.exercises.length > 0 ? s.exercises : [];

        if (dayObj.prescribedExercises.length === 0 && s.workoutPlan?.exercises && s.workoutPlan.exercises.length > 0) {
          dayObj.prescribedExercises = s.workoutPlan.exercises.map((e: any) => ({
            name: e.name,
            sets: e.sets,
            reps: e.reps,
            targetWeight: e.targetWeight,
            executed: false,
          }));
        }

        let sessionCalculatedKcal = 0;
        let sessionCalculatedSecs = 0;
        if (Array.isArray(s.exercises) && s.exercises.length > 0) {
          for (const ex of s.exercises) {
            const burnEst = estimateCompletedBurn(
              ex.exerciseName || '',
              ex.sets || 1,
              ex.targetSets || null,
              ex.repsCompleted || 12
            );
            sessionCalculatedKcal += burnEst.completedKcal;

            if (ex.durationSecs && ex.durationSecs > 0) {
              sessionCalculatedSecs += ex.durationSecs;
            } else {
              const durEst = estimateCompletedDuration(
                ex.exerciseName || '',
                ex.sets || 1,
                ex.targetSets || null,
                ex.repsCompleted || 12
              );
              sessionCalculatedSecs += durEst.completedSeconds;
            }
          }
        }

        const durationSecs = sessionCalculatedSecs > 0
          ? sessionCalculatedSecs
          : (s.durationSecs && s.durationSecs > 0 ? s.durationSecs : 0);
        const durationMins = durationSecs > 0
          ? Math.max(1, Math.round(durationSecs / 60))
          : 0;
        const energyKcal = sessionCalculatedKcal > 0 ? sessionCalculatedKcal : (s.energyKcal || 0);
        const sessionDate = s.completedAt ? s.completedAt.split('T')[0] : '';

        dayObj.sessions.push({
          id: s.id,
          date: sessionDate,
          accuracy: s.averageAccuracy || 85,
          durationMins,
          durationSecs,
          energyKcal,
          workoutTitle: s.name || dayObj.planName,
          exercises: performedEx,
        });
      }

      // Finalize day performance objects for this week
      const daysPerformance: MobileDayPerformance[] = Array.from(daysMap.values()).map((d) => {
        const sList = d.sessions;
        d.sessionsCount = sList.length;

        if (sList.length > 0) {
          d.averageAccuracy = Math.round(sList.reduce((acc, s) => acc + s.accuracy, 0) / sList.length);
          d.totalDurationMins = sList.reduce((acc, s) => acc + s.durationMins, 0);
          d.totalEnergyKcal = sList.reduce((acc, s) => acc + s.energyKcal, 0);

          const dates = sList.map((s) => s.date).filter(Boolean);
          if (dates.length > 0) {
            d.lastCompletedDate = dates[0];
          }

          if (d.prescribedExercises.length === 0) {
            const sessionWithPlan = sList.find((s) => s.workoutPlan?.exercises && s.workoutPlan.exercises.length > 0);
            if (sessionWithPlan) {
              d.prescribedExercises = sessionWithPlan.workoutPlan.exercises.map((e: any) => ({
                id: e.id,
                name: e.name,
                sets: e.sets,
                reps: e.reps,
                targetWeight: e.targetWeight,
                executed: false,
              }));
            }
          }

          const exAgg = new Map<string, { sets: number; reps: number; accuracies: number[]; totalDurationSecs: number; lastDate?: string; workoutExerciseId?: number }>();
          for (const sess of sList) {
            for (const ex of sess.exercises) {
              const matchedPex = findMatchingPrescribedExercise(d.prescribedExercises, ex.exerciseName, ex.workoutExerciseId);
              const targetReps = matchedPex?.reps || 10;
              const minRepsForSet = Math.max(1, Math.ceil(targetReps * 0.8));

              // Strict 80% Rule: Only count set and reps if it reached at least 80% of target reps
              if ((ex.repsCompleted || 0) < minRepsForSet) {
                continue;
              }

              if (!exAgg.has(ex.exerciseName)) {
                exAgg.set(ex.exerciseName, { sets: 0, reps: 0, accuracies: [], totalDurationSecs: 0, lastDate: sess.date, workoutExerciseId: ex.workoutExerciseId });
              }
              const val = exAgg.get(ex.exerciseName)!;
              val.sets += 1;
              val.reps += ex.repsCompleted || 0;
              val.accuracies.push(ex.accuracyScore || 85);
              val.totalDurationSecs += (ex.durationSecs || sess.durationSecs || 0);
              if (sess.date) val.lastDate = sess.date;
              if (ex.workoutExerciseId && !val.workoutExerciseId) {
                val.workoutExerciseId = ex.workoutExerciseId;
              }
            }
          }

          d.exercisesDone = Array.from(exAgg.entries()).map(([name, val]) => {
            const matchedPex = findMatchingPrescribedExercise(d.prescribedExercises, name, val.workoutExerciseId);
            const targetSets = matchedPex?.sets || 3;
            const targetReps = matchedPex?.reps || 10;
            const targetTotalReps = targetSets * targetReps;

            const inferredSets = targetReps > 0 ? Math.floor(val.reps / targetReps) : 0;
            const effectiveSets = Math.max(val.sets, inferredSets);

            const minTotalReps = targetSets * Math.max(1, Math.ceil(targetReps * 0.8));
            const isTargetReached =
              val.reps >= targetTotalReps ||
              (effectiveSets >= targetSets && val.reps >= minTotalReps);

            let cappedSets: number;
            let cappedReps: number;

            if (isTargetReached) {
              // Target reached: show strictly the required sets and reps, never exceeding
              cappedSets = targetSets;
              cappedReps = targetReps;
            } else {
              // Short of target: show what was achieved below target
              cappedSets = Math.min(Math.max(1, effectiveSets), targetSets);
              const achievedRepsPerSet = Math.round(val.reps / Math.max(1, cappedSets));
              cappedReps = Math.min(Math.max(1, achievedRepsPerSet), targetReps);
            }

            const burn = estimateCompletedBurn(name, cappedSets, targetSets, targetReps);
            const duration = estimateCompletedDuration(name, cappedSets, targetSets, targetReps);

            const actualDurationSecs = val.totalDurationSecs > 0 ? val.totalDurationSecs : duration.completedSeconds;
            const actualDurationMins = Math.max(actualDurationSecs > 0 ? 1 : 0, Math.round(actualDurationSecs / 60));

            return {
              name,
              sets: cappedSets,
              reps: cappedReps,
              isTargetReached,
              avgAccuracy: Math.round(val.accuracies.reduce((a, b) => a + b, 0) / val.accuracies.length),
              lastPerformedDate: val.lastDate,
              completedKcal: burn.completedKcal,
              totalPrescribedKcal: burn.totalPrescribedKcal,
              completedDurationMinutes: actualDurationMins,
              completedDurationSeconds: actualDurationSecs,
              totalPrescribedDurationMinutes: duration.totalPrescribedMinutes,
            };
          });

          const executedNames = new Set(d.exercisesDone.map((e) => e.name.toLowerCase()));
          for (const pex of d.prescribedExercises) {
            const matchedDone = d.exercisesDone.find((e) =>
              !!findMatchingPrescribedExercise([pex], e.name)
            );
            pex.executed = Boolean(matchedDone && matchedDone.isTargetReached);
            const targetSets = pex.sets || 3;
            const targetReps = pex.reps || 12;
            const burn = estimateCompletedBurn(
              pex.name,
              matchedDone ? matchedDone.sets : 0,
              targetSets,
              targetReps
            );
            const duration = estimateCompletedDuration(
              pex.name,
              matchedDone ? matchedDone.sets : 0,
              targetSets,
              targetReps
            );
            pex.completedKcal = burn.completedKcal;
            pex.totalPrescribedKcal = burn.totalPrescribedKcal;
            pex.completedDurationMinutes = matchedDone
              ? (matchedDone.completedDurationMinutes ?? duration.completedMinutes)
              : duration.completedMinutes;
            pex.completedDurationSeconds = matchedDone
              ? (matchedDone.completedDurationSeconds ?? duration.completedSeconds)
              : duration.completedSeconds;
            pex.totalPrescribedDurationMinutes = duration.totalPrescribedMinutes;
          }

          // Exact completed burn sum across exercises executed today
          const dayCalculatedKcal = d.exercisesDone.reduce((acc, ex) => acc + (ex.completedKcal || 0), 0);
          if (dayCalculatedKcal > 0) {
            d.totalEnergyKcal = dayCalculatedKcal;
          }

          // Exact completed duration sum across exercises executed today
          const dayCalculatedDurationSecs = d.exercisesDone.reduce(
            (acc, ex) => acc + (ex.completedDurationSeconds || (ex.completedDurationMinutes ? ex.completedDurationMinutes * 60 : 0)),
            0
          );
          if (dayCalculatedDurationSecs > 0) {
            d.totalDurationSecs = dayCalculatedDurationSecs;
            d.totalDurationMins = Math.max(1, Math.round(dayCalculatedDurationSecs / 60));
          } else {
            const dayCalculatedDurationMins = d.exercisesDone.reduce(
              (acc, ex) => acc + (ex.completedDurationMinutes || 0),
              0
            );
            if (dayCalculatedDurationMins > 0) {
              d.totalDurationMins = dayCalculatedDurationMins;
              d.totalDurationSecs = dayCalculatedDurationMins * 60;
            }
          }

          const executedCount = d.prescribedExercises.filter((p) => p.executed).length;
          d.complianceRate =
            d.prescribedExercises.length > 0
              ? Math.round((executedCount / d.prescribedExercises.length) * 100)
              : 100;

          if (d.prescribedExercises.length > 0) {
            d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
            d.totalPrescribedExercisesCount = d.prescribedExercises.length;
            d.completedExercisesCount = d.prescribedExercises.filter((p) => p.executed).length;
            d.completedSetsCount = d.exercisesDone.reduce((acc, ex) => acc + (ex.sets || 0), 0);
          } else if (d.exercisesDone.length > 0) {
            d.completedSetsCount = d.exercisesDone.reduce((acc, ex) => acc + (ex.sets || 0), 0);
            d.totalPrescribedSetsCount = d.completedSetsCount;
            d.completedExercisesCount = d.exercisesDone.length;
            d.totalPrescribedExercisesCount = d.exercisesDone.length;
          } else {
            d.completedSetsCount = 0;
            d.totalPrescribedSetsCount = 0;
            d.completedExercisesCount = 0;
            d.totalPrescribedExercisesCount = 0;
          }
        } else {
          d.completedSetsCount = 0;
          d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
          d.completedExercisesCount = 0;
          d.totalPrescribedExercisesCount = d.prescribedExercises.length;
        }

        return d;
      });

      daysPerformance.sort((a, b) => a.dayIndex - b.dayIndex);

      const weekSessions = wGroup.sessions;
      const weekAvgAccuracy = weekSessions.length > 0
        ? Math.round(weekSessions.reduce((acc, s) => acc + (s.averageAccuracy || 85), 0) / weekSessions.length)
        : 0;
      const weekDurationMins = daysPerformance.reduce((acc, d) => acc + d.totalDurationMins, 0);
      const weekEnergyKcal = daysPerformance.reduce((acc, d) => acc + d.totalEnergyKcal, 0);
      const sessionProgram = wGroup.sessions.find((s: any) => s.workoutPlan?.programName)?.workoutPlan?.programName;
      const resolvedProgramName = isCurrentWeek ? programName : (sessionProgram || programName);

      // Calculate Muscle Group Volume Distribution and Total Sets for this week
      const muscleMap = new Map<string, number>();

      for (const d of daysPerformance) {
        for (const ex of d.exercisesDone) {
          const mGroup = getMuscleGroup(ex.name);
          muscleMap.set(mGroup, (muscleMap.get(mGroup) || 0) + ex.sets);
        }
      }

      const totalWeekSets = Array.from(muscleMap.values()).reduce((a, b) => a + b, 0);
      const muscleDistribution: MuscleGroupVolume[] = Array.from(muscleMap.entries())
        .map(([group, sets]) => ({
          group: group as any,
          sets,
          percentage: totalWeekSets > 0 ? Math.round((sets / totalWeekSets) * 100) : 0,
          color: MUSCLE_GROUP_COLORS[group] || '#64748B',
        }))
        .sort((a, b) => b.sets - a.sets);

      const activeDays = daysPerformance.filter((d) => d.sessionsCount > 0);
      const weekCompletedSets = activeDays.reduce((acc, d) => acc + (d.completedSetsCount || 0), 0);
      const weekPrescribedSets = daysPerformance.reduce((acc, d) => acc + (d.totalPrescribedSetsCount || 0), 0);

      const weekCompletedExercises = activeDays.reduce((acc, d) => acc + (d.completedExercisesCount || 0), 0);
      const weekPrescribedExercises = daysPerformance.reduce((acc, d) => acc + (d.totalPrescribedExercisesCount || 0), 0);

      return {
        id: `week-${wGroup.weekKey}`,
        name: resolvedProgramName,
        weekRange: wGroup.weekLabel,
        status: isCurrentWeek ? ('Active' as const) : ('Completed' as const),
        totalDays: daysPerformance.length,
        scheduledCount: daysPerformance.filter((d) => d.isScheduled).length,
        activeSessionsCount: weekSessions.length,
        averageAccuracy: weekAvgAccuracy,
        totalDurationMins: weekDurationMins,
        totalEnergyKcal: weekEnergyKcal,
        totalSetsDone: totalWeekSets,
        totalCompletedSets: weekCompletedSets,
        totalPrescribedSets: weekPrescribedSets,
        completedExercisesCount: weekCompletedExercises,
        totalPrescribedExercisesCount: weekPrescribedExercises,
        muscleDistribution,
        days: daysPerformance,
      };
    });

    // 3. Overall cumulative metrics strictly summing across all weekly cards performed
    const totalSessions = sessions.length;
    const totalCompletedSets = weeklyCards.reduce((acc, w) => acc + (w.totalCompletedSets || 0), 0);
    const totalPrescribedSets = weeklyCards.reduce((acc, w) => acc + (w.totalPrescribedSets || 0), 0);
    const totalCompletedExercises = weeklyCards.reduce((acc, w) => acc + (w.completedExercisesCount || 0), 0);
    const totalPrescribedExercises = weeklyCards.reduce((acc, w) => acc + (w.totalPrescribedExercisesCount || 0), 0);
    const totalExercisesDone = totalCompletedExercises;
    const avgAccuracy = totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + (s.averageAccuracy || 85), 0) / totalSessions)
      : 0;
    const totalDurationMins = weeklyCards.reduce((acc, w) => acc + w.totalDurationMins, 0);
    const totalEnergyKcal = weeklyCards.reduce((acc, w) => acc + w.totalEnergyKcal, 0);

    // 4. Cumulative AI Exercise Mastery Matrix
    const exerciseMastery = Array.from(exerciseMap.entries()).map(([name, data]) => {
      const exAvgAcc = Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length);
      const aggregatedViolations = aggregateViolationList(data.violationLists, name);
      const totalViolations = getViolationTotalCount(aggregatedViolations);
      const status: 'Mastered' | 'Proficient' | 'Needs Focus' =
        data.hasTelemetry
          ? totalViolations === 0 && exAvgAcc >= 85
            ? 'Mastered'
            : totalViolations <= 2 && exAvgAcc >= 75
            ? 'Proficient'
            : 'Needs Focus'
          : exAvgAcc >= 90
          ? 'Mastered'
          : exAvgAcc >= 75
          ? 'Proficient'
          : 'Needs Focus';

      const key = name.toLowerCase().trim();
      const cueObj = MOVEMENT_BIOMECHANICS_MAP[key];
      const diag = buildViolationDiagnostic(
        name,
        aggregatedViolations,
        data.hasTelemetry,
        exAvgAcc,
        cueObj
      );
      const suggestedProgression = diag.primaryCue;

      const avgReps = data.totalSets > 0 && data.totalReps > 0 ? Math.round(data.totalReps / data.totalSets) : 12;
      const masteryBurn = estimateCompletedBurn(name, data.totalSets, null, avgReps);

      return {
        name,
        totalSets: data.totalSets,
        totalReps: data.totalReps,
        avgAccuracy: exAvgAcc,
        status,
        suggestedProgression,
        totalKcal: masteryBurn.completedKcal,
      };
    });

    // Consistency streak: count consecutive weekly cards with active sessions
    let consistencyStreak = 0;
    for (const w of weeklyCards) {
      if (w.activeSessionsCount > 0) {
        consistencyStreak += 1;
      } else {
        break;
      }
    }

    // Week-over-week progression delta (comparing most recent active week vs prior active week)
    const activeWeeks = weeklyCards.filter((w) => w.activeSessionsCount > 0);
    let accuracyDeltaPct: number | null = null;

    if (activeWeeks.length >= 2) {
      const currentW = activeWeeks[0];
      const prevW = activeWeeks[1];
      accuracyDeltaPct = currentW.averageAccuracy - prevW.averageAccuracy;
    }

    return {
      weeklyCards,
      exerciseMastery,
      totalSessions,
      totalExercisesDone,
      totalCompletedExercises,
      totalPrescribedExercises,
      totalCompletedSets,
      totalPrescribedSets,
      avgAccuracy,
      totalDurationMins,
      totalEnergyKcal,
      consistencyStreak: Math.max(1, consistencyStreak),
      accuracyDeltaPct,
    };
  }, [sessions, workoutPlans, athleteInfo]);

  // Auto-expand the most recent active week or first week when data loads
  useEffect(() => {
    if (weeklyData.weeklyCards.length > 0 && !expandedWeekId) {
      const activeCard = weeklyData.weeklyCards.find((c) => c.activeSessionsCount > 0) || weeklyData.weeklyCards[0];
      if (activeCard) {
        setExpandedWeekId(activeCard.id);
      }
    }
  }, [weeklyData.weeklyCards]);

  // ── WORKOUT ACTIVITY FEED CALCULATIONS (CURRENT WEEK ONLY) ──
  // Current active week bounds (Monday 00:00:00 to Sunday 23:59:59)
  const currentWeekBounds = useMemo(() => getWeekBounds(new Date()), []);

  // Filter workout sessions strictly to the current week
  const currentWeekSessions = useMemo(() => {
    if (!sessions || sessions.length === 0) return [];
    return sessions.filter((s) => {
      const rawDate = s.completedAt || s.date || s.createdAt;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return false;
      return d >= currentWeekBounds.startMonday && d <= currentWeekBounds.endSunday;
    });
  }, [sessions, currentWeekBounds]);

  const groupedWorkouts = useMemo(() => {
    const monday = new Date(currentWeekBounds.startMonday);
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

    // Map sessions of current week by target day key
    const sessionsByDayKey = new Map<string, any[]>();
    dayNames.forEach((dName) => sessionsByDayKey.set(dName.toLowerCase(), []));

    const dayNameList = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

    (currentWeekSessions || []).forEach((s) => {
      let targetDayKey = '';

      // 1. Explicit workoutPlanId
      if (s.workoutPlanId && workoutPlans && workoutPlans.length > 0) {
        const matchedPlan = workoutPlans.find((p) => p.id === s.workoutPlanId);
        if (matchedPlan?.day) {
          targetDayKey = matchedPlan.day.toLowerCase().trim();
        }
      }

      // 2. Exercise name match to plan
      if (!targetDayKey && workoutPlans && workoutPlans.length > 0 && s.exercises && s.exercises.length > 0) {
        const exNames = s.exercises.map((e: any) => (e.exerciseName || '').trim().toLowerCase());
        const planWithEx = workoutPlans.find((p) =>
          (p.exercises || []).some((e: any) => exNames.includes((e.name || '').trim().toLowerCase()))
        );
        if (planWithEx?.day) {
          targetDayKey = planWithEx.day.toLowerCase().trim();
        }
      }

      // 3. scheduledDay property
      if (!targetDayKey && s.scheduledDay) {
        targetDayKey = s.scheduledDay.toLowerCase().trim();
      }

      // 4. Completed day of the week
      if (!targetDayKey && s.completedAt) {
        const dayIdx = new Date(s.completedAt).getDay();
        targetDayKey = dayNameList[dayIdx];
      }

      if (!targetDayKey) {
        targetDayKey = 'wednesday';
      }

      if (!sessionsByDayKey.has(targetDayKey)) {
        sessionsByDayKey.set(targetDayKey, []);
      }
      sessionsByDayKey.get(targetDayKey)!.push(s);
    });

    const items: any[] = [];

    // Iterate through the 7 days of the active week
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;
      const weekdayName = dayNames[i];
      const dayKey = weekdayName.toLowerCase();
      const monthDay = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      let displayDate = `${weekdayName} · ${monthDay}`;
      if (dateStr === todayStr) {
        displayDate = `Today · ${monthDay}`;
      } else if (dateStr === yesterdayStr) {
        displayDate = `Yesterday · ${monthDay}`;
      }

      const plan = workoutPlans?.find((p) => (p.day || '').trim().toLowerCase() === dayKey);
      const daySessions = sessionsByDayKey.get(dayKey) || [];

      const isScheduled = !!plan;
      const hasCompletedWorkouts = daySessions.length > 0;

      // Only show days that are either prescribed in plans OR have completed workouts
      if (!isScheduled && !hasCompletedWorkouts) {
        continue;
      }

      const planName = plan?.name || (daySessions[0]?.name) || `${weekdayName} Routine`;

      // Build Prescribed Exercises list
      let prescribedExercises: any[] = [];
      if (plan?.exercises && plan.exercises.length > 0) {
        prescribedExercises = plan.exercises.map((e: any) => ({
          id: e.id,
          name: e.name,
          sets: e.sets || 3,
          reps: e.reps || 10,
          targetWeight: e.targetWeight,
          executed: false,
        }));
      } else if (daySessions[0]?.workoutPlan?.exercises) {
        prescribedExercises = daySessions[0].workoutPlan.exercises.map((e: any) => ({
          id: e.id,
          name: e.name,
          sets: e.sets || 3,
          reps: e.reps || 10,
          targetWeight: e.targetWeight,
          executed: false,
        }));
      }

      // Consolidate executed exercises
      const exerciseMap = new Map<string, {
        reps: number;
        sets: number;
        totalAccuracy: number;
        totalDurationSecs: number;
        count: number;
        workoutExerciseId?: number;
        hasViolationTelemetry: boolean;
        setDetails: {
          setNumber: number;
          reps: number;
          durationSecs?: number;
          accuracy: number;
          performedAt?: string;
          violations: ViolationSummaryItem[] | null;
        }[];
      }>();
      let totalAccuracySum = 0;

      daySessions.forEach((s) => {
        totalAccuracySum += s.averageAccuracy || 0;

        (s.exercises || []).forEach((ex: any) => {
          const exName = (ex.exerciseName || 'Exercise').trim();
          const existing = exerciseMap.get(exName) || {
            reps: 0,
            sets: 0,
            totalAccuracy: 0,
            totalDurationSecs: 0,
            count: 0,
            workoutExerciseId: ex.workoutExerciseId,
            hasViolationTelemetry: false,
            setDetails: [] as {
              setNumber: number;
              reps: number;
              durationSecs?: number;
              accuracy: number;
              performedAt?: string;
              violations: ViolationSummaryItem[] | null;
            }[],
          };
          const matchedPex = findMatchingPrescribedExercise(prescribedExercises, exName, ex.workoutExerciseId);
          const targetReps = matchedPex?.reps || 10;
          const minRepsForSet = Math.max(1, Math.ceil(targetReps * 0.8));

          // Strict 80% Rule: Incomplete sets (< 80% target reps) are never counted or displayed in history reports
          if ((ex.repsCompleted || 0) < minRepsForSet) {
            return;
          }

          existing.sets += 1;
          existing.reps += ex.repsCompleted || 0;
          existing.totalAccuracy += ex.accuracyScore || 85;
          existing.totalDurationSecs += (ex.durationSecs || 0);
          existing.count += 1;
          if (ex.workoutExerciseId && !existing.workoutExerciseId) {
            existing.workoutExerciseId = ex.workoutExerciseId;
          }

          const normalizedSetViolations = normalizeViolationList(ex.violations, exName);
          if (normalizedSetViolations !== null) {
            existing.hasViolationTelemetry = true;
          }

          const setNum = existing.setDetails.length + 1;
          existing.setDetails.push({
            setNumber: setNum,
            reps: ex.repsCompleted || 0,
            durationSecs: ex.durationSecs || undefined,
            accuracy: ex.accuracyScore || 85,
            performedAt: ex.createdAt ? new Date(ex.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined,
            violations: normalizedSetViolations,
          });

          exerciseMap.set(exName, existing);
        });
      });

      const averageAccuracy = daySessions.length > 0 ? Math.round(totalAccuracySum / daySessions.length) : 0;

      const exercises = Array.from(exerciseMap.entries())
        .filter(([, stats]) => stats.setDetails.length > 0)
        .map(([exerciseName, stats]) => {
        const accuracyScore = Math.round(stats.totalAccuracy / stats.count);
        const mapEntry = MOVEMENT_BIOMECHANICS_MAP[exerciseName.toLowerCase()];
        const aggregatedViolations = aggregateViolationList(
          stats.setDetails.map((s) => s.violations),
          exerciseName
        );
        const diagnostic = buildViolationDiagnostic(
          exerciseName,
          aggregatedViolations,
          stats.hasViolationTelemetry,
          accuracyScore,
          mapEntry
        );
        const feedbackCue = diagnostic.primaryCue;

        const matchedPex = findMatchingPrescribedExercise(prescribedExercises, exerciseName, stats.workoutExerciseId);
        const targetSets = matchedPex?.sets || 3;
        const targetReps = matchedPex?.reps || 10;
        const targetTotalReps = targetSets * targetReps;

        const inferredSets = targetReps > 0 ? Math.floor(stats.reps / targetReps) : 0;
        const effectiveSets = Math.max(stats.sets, inferredSets);

        const minTotalReps = targetSets * Math.max(1, Math.ceil(targetReps * 0.8));
        const isTargetReached =
          stats.reps >= targetTotalReps ||
          (effectiveSets >= targetSets && stats.reps >= minTotalReps);

        let sets: number;
        let repsCompleted: number;

        if (isTargetReached) {
          sets = targetSets;
          repsCompleted = targetReps;
        } else {
          sets = Math.min(Math.max(1, effectiveSets), targetSets);
          const achievedRepsPerSet = Math.round(stats.reps / Math.max(1, sets));
          repsCompleted = Math.min(Math.max(1, achievedRepsPerSet), targetReps);
        }

        const burn = estimateCompletedBurn(exerciseName, sets, targetSets, targetReps);
        const duration = estimateCompletedDuration(exerciseName, sets, targetSets, targetReps);

        const actualDurationSecs = stats.totalDurationSecs > 0 ? stats.totalDurationSecs : duration.completedSeconds;
        const actualDurationMins = Math.max(actualDurationSecs > 0 ? 1 : 0, Math.round(actualDurationSecs / 60));

        return {
          exerciseName,
          repsCompleted,
          sets,
          formDiagnostic: diagnostic.diagnosticLabel,
          diagnosticTone: diagnostic.tone,
          isTargetReached,
          accuracyScore,
          feedbackCue,
          violations: diagnostic.violations,
          totalViolations: diagnostic.totalViolations,
          hasViolationTelemetry: stats.hasViolationTelemetry,
          completedKcal: burn.completedKcal,
          totalPrescribedKcal: burn.totalPrescribedKcal,
          completedDurationMinutes: actualDurationMins,
          completedDurationSeconds: actualDurationSecs,
          totalPrescribedDurationMinutes: duration.totalPrescribedMinutes,
          setDetails: stats.setDetails,
        };
      });

      // Update prescribed exercises with executed telemetry
      for (const pex of prescribedExercises) {
        const matchedDone = exercises.find((e) =>
          !!findMatchingPrescribedExercise([pex], e.exerciseName)
        );
        pex.executed = Boolean(matchedDone && matchedDone.isTargetReached);
        const targetSets = pex.sets || 3;
        const targetReps = pex.reps || 10;
        const burn = estimateCompletedBurn(
          pex.name,
          matchedDone ? matchedDone.sets : 0,
          targetSets,
          targetReps
        );
        const duration = estimateCompletedDuration(
          pex.name,
          matchedDone ? matchedDone.sets : 0,
          targetSets,
          targetReps
        );
        pex.completedKcal = burn.completedKcal;
        pex.totalPrescribedKcal = burn.totalPrescribedKcal;
        pex.completedDurationMinutes = matchedDone
          ? matchedDone.completedDurationMinutes
          : duration.completedMinutes;
        pex.completedDurationSeconds = matchedDone
          ? matchedDone.completedDurationSeconds
          : duration.completedSeconds;
        pex.totalPrescribedDurationMinutes = duration.totalPrescribedMinutes;
      }

      const dayCalculatedKcal = exercises.reduce((sum, ex) => sum + ex.completedKcal, 0);
      const totalEnergyKcal = dayCalculatedKcal > 0
        ? dayCalculatedKcal
        : hasCompletedWorkouts
        ? daySessions.reduce((acc, s) => acc + (s.energyKcal || 0), 0)
        : prescribedExercises.reduce((sum, p) => sum + (p.totalPrescribedKcal || 0), 0);

      const dayCalculatedDurationSecs = exercises.reduce(
        (sum, ex) => sum + (ex.completedDurationSeconds || 0),
        0
      );
      const totalDurationSecs = dayCalculatedDurationSecs > 0
        ? dayCalculatedDurationSecs
        : daySessions.reduce((acc, s) => acc + (s.durationSecs || 0), 0);
      const totalDurationMins = totalDurationSecs > 0
        ? Math.max(1, Math.round(totalDurationSecs / 60))
        : prescribedExercises.reduce((sum, p) => sum + (p.totalPrescribedDurationMinutes || 0), 0);

      const prescribedCount = prescribedExercises.length;
      const completedCount = prescribedExercises.filter((pex: any) => pex.executed).length;

      const isFullyCompleted = prescribedCount > 0
        ? completedCount >= prescribedCount
        : exercises.length > 0 && exercises.every((e) => e.isTargetReached);

      items.push({
        dateStr,
        displayDate,
        weekdayName,
        dayIndex: i + 1,
        planName,
        isScheduled,
        hasCompletedWorkouts,
        totalDurationSecs,
        totalDurationMins,
        totalEnergyKcal,
        averageAccuracy,
        exercises,
        prescribedExercises,
        prescribedCount,
        completedCount,
        isFullyCompleted,
      });
    }

    return items;
  }, [currentWeekSessions, workoutPlans, currentWeekBounds]);

  // Weekly strip for current week (Mon-Sun)
  const currentWeekDays = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sun, 1 = Mon ...
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    return DAY_LABELS.map((label, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;

      const workout = groupedWorkouts.find((gw) => gw.dateStr === dateStr);

      return {
        label,
        dayNumber: d.getDate(),
        dateStr,
        isToday: dateStr === todayStr,
        isScheduled: workout ? workout.isScheduled : false,
        hasWorkout: workout ? workout.hasCompletedWorkouts : false,
        isFullyCompleted: workout ? workout.isFullyCompleted : false,
      };
    });
  }, [groupedWorkouts]);

  // Current week athlete activity metrics strictly based on completed workouts
  const activitySummary = useMemo(() => {
    const workoutsWithSessions = groupedWorkouts.filter((gw) => gw.hasCompletedWorkouts);
    const totalWorkouts = workoutsWithSessions.length;
    const totalMins = workoutsWithSessions.reduce(
      (acc, gw) => acc + (gw.totalDurationMins || Math.round((gw.totalDurationSecs || 0) / 60)),
      0
    );
    const totalHours = Math.floor(totalMins / 60);
    const remMins = totalMins % 60;
    const timeDisplay = totalHours > 0 ? `${totalHours}h ${remMins}m` : `${remMins}m`;

    const totalAccuracy = currentWeekSessions.reduce((acc, s) => acc + (s.averageAccuracy || 0), 0);
    const avgAccuracy = currentWeekSessions.length > 0 ? Math.round(totalAccuracy / currentWeekSessions.length) : 0;

    return { totalWorkouts, timeDisplay, avgAccuracy };
  }, [groupedWorkouts, currentWeekSessions]);

  // Filtered workouts list based on tapped weekly strip day
  const filteredWorkouts = useMemo(() => {
    if (!selectedActivityDate) return groupedWorkouts;
    return groupedWorkouts.filter((gw) => gw.dateStr === selectedActivityDate);
  }, [groupedWorkouts, selectedActivityDate]);

  const handleCardToggle = (cardId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpandedWeekId((prev) => (prev === cardId ? null : cardId));
    setSelectedDayFilter('all');
  };

  const handleDayFilterSelect = (dayName: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedDayFilter(dayName);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      {/* Screen Top Header */}
      <View className="px-5 pt-3 pb-2 bg-[#F8FAFC]">
        <View className="flex-row items-center justify-between mb-1">
          <View className="flex-row items-center">
            <View className="w-2 h-2 rounded-full bg-[#8B0000] mr-2" />
            <Text className="text-slate-400 text-[11px] font-black tracking-widest uppercase">
              ATHLETE PERFORMANCE & LOGS
            </Text>
          </View>
          <View className="bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
            <Text className="text-[#8B0000] text-[10px] font-extrabold uppercase">
              {athleteInfo.athleteName}
            </Text>
          </View>
        </View>

        <Text className="text-2xl font-black text-slate-900 tracking-tight">
          Performance Report
        </Text>

        {/* View Mode Segment Switcher */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: '#E2E8F0',
            padding: 4,
            borderRadius: 16,
            marginTop: 12,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setActiveTab('activity');
              activityScrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 12,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              backgroundColor: activeTab === 'activity' ? '#FFFFFF' : 'transparent',
              ...(activeTab === 'activity'
                ? {
                    elevation: 2,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.08,
                    shadowRadius: 2,
                  }
                : {}),
            }}
          >
            <Ionicons
              name="fitness-outline"
              size={14}
              color={activeTab === 'activity' ? '#8B0000' : '#64748B'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: '900',
                color: activeTab === 'activity' ? '#8B0000' : '#64748B',
              }}
            >
              Workout Activity
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setActiveTab('weekly');
              weeklyScrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 12,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              backgroundColor: activeTab === 'weekly' ? '#FFFFFF' : 'transparent',
              ...(activeTab === 'weekly'
                ? {
                    elevation: 2,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.08,
                    shadowRadius: 2,
                  }
                : {}),
            }}
          >
            <Ionicons
              name="layers-outline"
              size={14}
              color={activeTab === 'weekly' ? '#8B0000' : '#64748B'}
              style={{ marginRight: 6 }}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: '900',
                color: activeTab === 'weekly' ? '#8B0000' : '#64748B',
              }}
            >
              Weekly Performance
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        key={activeTab}
        ref={activeTab === 'activity' ? activityScrollRef : weeklyScrollRef}
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
        nestedScrollEnabled={true}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#8B0000" />
        }
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 6 }}
      >
        {loading ? (
          <View className="py-20 items-center justify-center">
            <ActivityIndicator size="large" color="#8B0000" />
            <Text className="text-slate-400 font-bold text-xs mt-3">
              Aggregating athlete telemetry & weekly routines...
            </Text>
          </View>
        ) : activeTab === 'weekly' ? (
          /* ══════════════════════════════════════════════════════════════
             MODE 1: ALL WEEKS PERFORMED & DAILY WORKOUT BREAKDOWNS
             ══════════════════════════════════════════════════════════════ */
          <View className="gap-4">
            {/* Athlete Lifetime Telemetry Grid */}
            <View className="bg-white rounded-[26px] p-5 border border-slate-100 shadow-sm mb-2">
              <View className="flex-row items-center justify-between mb-3 px-0.5">
                <View className="flex-row items-center gap-1.5">
                  <View className="bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                    <Text className="text-[#8B0000] text-[10px] font-black uppercase tracking-wider">
                      LIFETIME TRAINING METRICS
                    </Text>
                  </View>
                  <View className="bg-slate-100 px-2 py-0.5 rounded-md">
                    <Text className="text-slate-700 text-[10px] font-bold">
                      {athleteInfo.fitnessLevel || 'Athlete'}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1" />
                  <Text className="text-emerald-800 text-[10px] font-black uppercase">
                    AI Tracked
                  </Text>
                </View>
              </View>

              {/* 4 Lifetime Metric Tiles in 2x2 grid */}
              <View className="flex-row flex-wrap gap-2.5">
                <View className="flex-1 min-w-[125px] bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons name="calendar-outline" size={13} color="#8B0000" />
                    <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                      Training Weeks
                    </Text>
                  </View>
                  <Text className="text-slate-900 font-black text-lg">
                    {weeklyData.weeklyCards.length} Weeks
                  </Text>
                  <Text className="text-emerald-700 text-[10px] font-bold mt-0.5">
                    {weeklyData.weeklyCards.filter((w) => w.activeSessionsCount > 0).length} active splits
                  </Text>
                </View>

                <View className="flex-1 min-w-[125px] bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons name="barbell-outline" size={13} color="#8B0000" />
                    <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                      Sets Volume
                    </Text>
                  </View>
                  <Text numberOfLines={1} className="text-slate-900 font-black text-lg">
                    {weeklyData.totalCompletedSets} / {weeklyData.totalPrescribedSets} Sets
                  </Text>
                  <Text numberOfLines={1} className="text-slate-500 text-[10px] font-semibold mt-0.5">
                    {weeklyData.totalCompletedSets} done · {weeklyData.totalSessions} sessions
                  </Text>
                </View>

                <View className="flex-1 min-w-[125px] bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons name="sparkles" size={13} color="#059669" />
                    <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                      Form Precision
                    </Text>
                  </View>
                  <Text numberOfLines={1} className="text-slate-900 font-black text-lg">
                    {weeklyData.avgAccuracy}%
                  </Text>
                  <Text numberOfLines={1} className="text-emerald-700 text-[10px] font-bold mt-0.5">
                    Lifetime Score
                  </Text>
                </View>

                <View className="flex-1 min-w-[125px] bg-slate-50 rounded-2xl p-3 border border-slate-100">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <Ionicons name="flame-outline" size={13} color="#E61E4D" />
                    <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                      Total Energy
                    </Text>
                  </View>
                  <Text numberOfLines={1} className="text-slate-900 font-black text-lg">
                    {weeklyData.totalEnergyKcal.toLocaleString()} kcal
                  </Text>
                  <Text numberOfLines={1} className="text-slate-500 text-[10px] font-semibold mt-0.5">
                    {weeklyData.totalDurationMins}m trained
                  </Text>
                </View>
              </View>
            </View>

            {/* Section Header: All Weeks Performed */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 4,
                marginBottom: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="calendar-outline" size={14} color="#8B0000" style={{ marginRight: 6 }} />
                <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                  ALL PERFORMED WEEKS ({weeklyData.weeklyCards.length})
                </Text>
              </View>

              <View className="bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                <Text className="text-[#8B0000] text-[10px] font-extrabold uppercase">
                  Tap Card to Expand
                </Text>
              </View>
            </View>

            {/* ── LIST OF ALL WEEKLY PROGRAM CARDS PERFORMED ── */}
            {weeklyData.weeklyCards.length === 0 ||
            (weeklyData.weeklyCards.length === 1 &&
              weeklyData.weeklyCards[0].days.length === 0 &&
              weeklyData.totalSessions === 0) ? (
              <View className="bg-white rounded-[26px] p-6 border border-slate-100 shadow-sm items-center justify-center text-center py-10 mb-4">
                <View className="w-14 h-14 rounded-full bg-rose-50 items-center justify-center mb-3">
                  <Ionicons name="barbell-outline" size={28} color="#8B0000" />
                </View>
                <Text className="text-slate-900 font-black text-base mb-1">
                  No Weekly Performance Yet
                </Text>
                <Text className="text-slate-500 text-xs text-center leading-relaxed max-w-[270px]">
                  Complete an AI-tracked workout session or select a weekly training split to view your weekly performance breakdown.
                </Text>
              </View>
            ) : (
              weeklyData.weeklyCards.map((card, cIdx) => {
              const isExpanded = expandedWeekId === card.id;
              const hasSessions = card.activeSessionsCount > 0;
              const daysWithWorkouts = card.days.filter((d) => d.sessionsCount > 0).length;

              return (
                <View
                  key={card.id || cIdx}
                  className={`bg-white rounded-[28px] border shadow-sm overflow-hidden mb-3.5 ${
                    isExpanded ? 'border-[#8B0000] border-2' : 'border-slate-200'
                  }`}
                >
                  <View className="p-5">
                    {/* Header: Badges, Title, Scores (Tappable to Toggle Card) */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleCardToggle(card.id)}
                    >
                      {/* Badges & Toggle Row */}
                      <View className="flex-row items-center justify-between mb-2.5">
                        <View className="flex-row items-center flex-wrap gap-1.5 flex-1 mr-2">
                          <View className="bg-[#8B0000] px-2.5 py-0.5 rounded-md">
                            <Text className="text-white text-[10px] font-black tracking-wide uppercase">
                              WEEKLY PLAN
                            </Text>
                          </View>

                          <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 flex-row items-center">
                            <Ionicons name="calendar" size={10} color="#8B0000" style={{ marginRight: 4 }} />
                            <Text className="text-slate-800 text-[10px] font-bold">
                              Week: {card.weekRange}
                            </Text>
                          </View>

                          {card.status === 'Active' ? (
                            <View className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 flex-row items-center">
                              <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1" />
                              <Text className="text-emerald-800 text-[10px] font-extrabold">
                                Active Week
                              </Text>
                            </View>
                          ) : (
                            <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                              <Text className="text-slate-600 text-[10px] font-bold">
                                Completed Week
                              </Text>
                            </View>
                          )}
                        </View>

                        <Ionicons
                          name={isExpanded ? 'chevron-up-circle' : 'chevron-down-circle'}
                          size={22}
                          color="#8B0000"
                        />
                      </View>

                      {/* Program Title & Stats */}
                      <Text className="text-xl font-black text-slate-900 tracking-tight mb-1">
                        {card.name}
                      </Text>

                      <Text className="text-xs text-slate-500 font-medium leading-relaxed">
                        {card.scheduledCount} Prescribed Days · {daysWithWorkouts} Days Trained · {card.totalCompletedSets}/{card.totalPrescribedSets} Sets · {card.totalDurationMins}m · {card.totalEnergyKcal} kcal
                      </Text>

                      {/* Scores Row: Full width wrap without chevron collision */}
                      <View className="flex-row items-center flex-wrap gap-1.5 mt-3.5 pt-3 border-t border-slate-100">
                        {hasSessions ? (
                          <>
                            <View
                              className={`px-2.5 py-1 rounded-xl border shrink-0 ${
                                card.averageAccuracy >= 90
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : card.averageAccuracy >= 75
                                  ? 'bg-amber-50 border-amber-200'
                                  : 'bg-rose-50 border-rose-200'
                              }`}
                            >
                              <Text
                                className={`text-xs font-black ${
                                  card.averageAccuracy >= 90
                                    ? 'text-emerald-700'
                                    : card.averageAccuracy >= 75
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }`}
                              >
                                {card.averageAccuracy}% Form
                              </Text>
                            </View>

                            <View
                              className={`px-2.5 py-1 rounded-xl border shrink-0 ${
                                (card.totalCompletedSets || 0) >= (card.totalPrescribedSets || 0) && (card.totalPrescribedSets || 0) > 0
                                  ? 'bg-emerald-50 border-emerald-200'
                                  : 'bg-amber-50 border-amber-200'
                              }`}
                            >
                              <Text
                                className={`text-xs font-bold ${
                                  (card.totalCompletedSets || 0) >= (card.totalPrescribedSets || 0) && (card.totalPrescribedSets || 0) > 0
                                    ? 'text-emerald-800'
                                    : 'text-amber-800'
                                }`}
                              >
                                {(card.totalCompletedSets || 0) >= (card.totalPrescribedSets || 0) && (card.totalPrescribedSets || 0) > 0 ? '✓ ' : ''}
                                {card.totalCompletedSets} / {card.totalPrescribedSets} Sets
                              </Text>
                            </View>

                            {(card.totalPrescribedExercisesCount || 0) > 0 ? (
                              <View
                                className={`px-2.5 py-1 rounded-xl border flex-row items-center shrink-0 ${
                                  (card.completedExercisesCount || 0) >= (card.totalPrescribedExercisesCount || 0)
                                    ? 'bg-emerald-50 border-emerald-200'
                                    : 'bg-amber-50 border-amber-200'
                                }`}
                              >
                                <Ionicons
                                  name={
                                    (card.completedExercisesCount || 0) >= (card.totalPrescribedExercisesCount || 0)
                                      ? 'checkmark-done-circle'
                                      : 'barbell-outline'
                                  }
                                  size={12}
                                  color={
                                    (card.completedExercisesCount || 0) >= (card.totalPrescribedExercisesCount || 0)
                                      ? '#059669'
                                      : '#D97706'
                                  }
                                  style={{ marginRight: 4 }}
                                />
                                <Text
                                  className={`text-xs font-black ${
                                    (card.completedExercisesCount || 0) >= (card.totalPrescribedExercisesCount || 0)
                                      ? 'text-emerald-800'
                                      : 'text-amber-800'
                                  }`}
                                >
                                  {(card.completedExercisesCount || 0) >= (card.totalPrescribedExercisesCount || 0)
                                    ? `✓ ${card.completedExercisesCount}/${card.totalPrescribedExercisesCount} Done`
                                    : `${card.completedExercisesCount}/${card.totalPrescribedExercisesCount} Done`}
                                </Text>
                              </View>
                            ) : (card.completedExercisesCount || 0) > 0 ? (
                              <View className="bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200 flex-row items-center shrink-0">
                                <Ionicons name="checkmark-done-circle" size={12} color="#059669" style={{ marginRight: 4 }} />
                                <Text className="text-emerald-800 text-xs font-black">
                                  ✓ {card.completedExercisesCount} Done
                                </Text>
                              </View>
                            ) : null}
                          </>
                        ) : (
                          <View className="bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 shrink-0">
                            <Text className="text-amber-800 text-xs font-bold">
                              ⏳ Scheduled Split Routines
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>

                    {/* Expand / Collapse Indicator Prompt */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleCardToggle(card.id)}
                      className="mt-3.5 pt-2.5 border-t border-slate-100 flex-row items-center justify-between"
                    >
                      <View className="flex-row items-center flex-1 min-w-0 mr-2">
                        <Ionicons
                          name={isExpanded ? 'chevron-up-circle-outline' : 'chevron-down-circle-outline'}
                          size={14}
                          color="#8B0000"
                          style={{ marginRight: 6 }}
                        />
                        <Text numberOfLines={1} className="text-xs font-bold text-[#8B0000] flex-1">
                          {isExpanded ? 'Tap to collapse details' : 'Tap to view daily details'}
                        </Text>
                      </View>

                      <Text numberOfLines={1} className="text-[10px] font-bold text-slate-400 shrink-0">
                        Week: {card.weekRange}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* ── EXPANDED DAILY BREAKDOWN FOR THIS SPECIFIC WEEK ── */}
                  {isExpanded && (
                    <View
                      style={{ backgroundColor: 'rgba(248, 250, 252, 0.7)' }}
                      className="border-t border-slate-200 p-4 gap-4"
                    >
                      {/* Muscle Group Set Distribution (When this week has performed sets) */}
                      {card.muscleDistribution && card.muscleDistribution.length > 0 && (
                        <View className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs">
                          <View className="flex-row items-center justify-between mb-2">
                            <View className="flex-row items-center flex-1 min-w-0 mr-2">
                              <Ionicons name="pie-chart-outline" size={13} color="#8B0000" style={{ marginRight: 5 }} />
                              <Text numberOfLines={1} className="text-[10px] font-black uppercase text-slate-900 tracking-wider flex-1">
                                Muscle Group Distribution
                              </Text>
                            </View>
                            <Text numberOfLines={1} className="text-[10px] font-mono font-bold text-slate-500 shrink-0">
                              {card.totalSetsDone ? `${card.totalSetsDone} Sets Done` : 'Set Balance'}
                            </Text>
                          </View>

                          {/* Multi-segmented distribution bar */}
                          <View className="h-2 rounded-full overflow-hidden flex-row bg-slate-100 mb-2.5">
                            {card.muscleDistribution.map((item, idx) => (
                              <View
                                key={idx}
                                style={{
                                  width: `${item.percentage}%`,
                                  backgroundColor: item.color,
                                }}
                                className="h-full"
                              />
                            ))}
                          </View>

                          {/* Distribution pills */}
                          <View className="flex-row flex-wrap gap-1.5">
                            {card.muscleDistribution.map((item, idx) => (
                              <View
                                key={idx}
                                className="flex-row items-center px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200/80"
                              >
                                <View
                                  style={{ backgroundColor: item.color }}
                                  className="w-1.5 h-1.5 rounded-full mr-1.5"
                                />
                                <Text className="text-[10px] font-bold text-slate-700">
                                  {item.group}:{' '}
                                  <Text className="font-mono text-slate-900 font-black">
                                    {item.sets}s ({item.percentage}%)
                                  </Text>
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      )}
                      {/* Day Filter Pills */}
                      <View
                        style={{
                          borderBottomColor: 'rgba(226, 232, 240, 0.8)',
                          borderBottomWidth: 1,
                        }}
                        className="pb-3"
                      >
                        <Text className="text-xs font-extrabold text-slate-900 mb-1">
                          Daily Routine Breakdown & Performed Workouts ({card.weekRange})
                        </Text>
                        <Text className="text-[11px] text-slate-500 mb-2.5">
                          Workouts completed during this specific week. Filter by day or view all.
                        </Text>

                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ flexDirection: 'row' }}
                        >
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => handleDayFilterSelect('all')}
                            className={`mr-2 px-3 py-1.5 rounded-xl border flex-row items-center ${
                              selectedDayFilter === 'all'
                                ? 'bg-[#8B0000] border-[#8B0000]'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <Text
                              className={`text-xs font-bold mr-1.5 ${
                                selectedDayFilter === 'all' ? 'text-white' : 'text-slate-700'
                              }`}
                            >
                              All Days
                            </Text>
                            <View
                              style={
                                selectedDayFilter === 'all'
                                  ? { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                  : undefined
                              }
                              className={`px-1.5 py-0.5 rounded-md ${
                                selectedDayFilter === 'all' ? '' : 'bg-slate-100'
                              }`}
                            >
                              <Text
                                className={`text-[10px] font-mono font-bold ${
                                  selectedDayFilter === 'all' ? 'text-white' : 'text-slate-600'
                                }`}
                              >
                                {card.days.length}
                              </Text>
                            </View>
                          </TouchableOpacity>

                          {card.days.map((day) => {
                            const isDayActive = selectedDayFilter.toLowerCase() === day.day.toLowerCase();
                            const hasSess = day.sessionsCount > 0;

                            return (
                              <TouchableOpacity
                                key={day.day}
                                activeOpacity={0.7}
                                onPress={() => handleDayFilterSelect(day.day)}
                                className={`mr-2 px-3 py-1.5 rounded-xl border flex-row items-center ${
                                  isDayActive
                                    ? 'bg-[#8B0000] border-[#8B0000]'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <Text
                                  className={`text-xs font-bold mr-1.5 ${
                                    isDayActive ? 'text-white' : 'text-slate-700'
                                  }`}
                                >
                                  {day.day}
                                </Text>
                                {hasSess ? (
                                  <View
                                    className={`px-1.5 py-0.5 rounded-md ${
                                      isDayActive ? 'bg-emerald-400' : 'bg-emerald-50 border border-emerald-200'
                                    }`}
                                  >
                                    <Text
                                      className={`text-[10px] font-mono font-bold ${
                                        isDayActive ? 'text-emerald-950' : 'text-emerald-700'
                                      }`}
                                    >
                                      ✓ {day.completedSetsCount}/{day.totalPrescribedSetsCount}s
                                    </Text>
                                  </View>
                                ) : (
                                  <View
                                    style={
                                      isDayActive
                                        ? { backgroundColor: 'rgba(255, 255, 255, 0.2)' }
                                        : undefined
                                    }
                                    className={`px-1 py-0.5 rounded-md ${
                                      isDayActive ? '' : 'bg-slate-100'
                                    }`}
                                  >
                                    <Text
                                      className={`text-[9px] font-mono ${
                                        isDayActive ? 'text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      0/{day.totalPrescribedSetsCount}s
                                    </Text>
                                  </View>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      </View>

                      {/* Render Each Day Card for This Week */}
                      {card.days.length === 0 ? (
                        <View className="p-5 bg-white rounded-2xl border border-dashed border-slate-200 items-center justify-center my-2">
                          <Text className="text-slate-400 font-bold text-xs text-center">
                            No workout logs or scheduled routines recorded for this week.
                          </Text>
                        </View>
                      ) : (
                        card.days
                          .filter(
                            (d) =>
                              selectedDayFilter === 'all' ||
                              d.day.toLowerCase() === selectedDayFilter.toLowerCase()
                          )
                          .map((d, dIdx) => {
                          const hasSessionsInWeek = d.sessionsCount > 0;

                          return (
                            <View
                              key={d.day || dIdx}
                              className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-sm"
                            >
                              {/* Day Header */}
                              <View className="pb-3 border-b border-slate-100">
                                {/* Row 1: Split Type & Form Score Badges (Responsive, Clean, Zero Collision) */}
                                <View className="flex-row items-center justify-between mb-2 gap-2">
                                  <View className="flex-row items-center gap-1.5 flex-wrap flex-1">
                                    <View className="bg-[#8B0000] px-2.5 py-0.5 rounded-md">
                                      <Text className="text-white text-[10px] font-black uppercase">
                                        {d.day} Split
                                      </Text>
                                    </View>

                                    {d.isScheduled ? (
                                      <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                                        <Text className="text-slate-600 text-[10px] font-bold">
                                          Prescribed Split
                                        </Text>
                                      </View>
                                    ) : (
                                      <View className="bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                                        <Text className="text-blue-700 text-[10px] font-bold">
                                          Active Workout Day
                                        </Text>
                                      </View>
                                    )}
                                  </View>

                                  {hasSessionsInWeek ? (
                                    <View
                                      className={`px-2 py-0.5 rounded-md border shrink-0 ${
                                        d.averageAccuracy >= 90
                                          ? 'bg-emerald-50 border-emerald-200'
                                          : d.averageAccuracy >= 75
                                          ? 'bg-amber-50 border-amber-200'
                                          : 'bg-rose-50 border-rose-200'
                                      }`}
                                    >
                                      <Text
                                        className={`text-[10px] font-black ${
                                          d.averageAccuracy >= 90
                                            ? 'text-emerald-700'
                                            : d.averageAccuracy >= 75
                                            ? 'text-amber-700'
                                            : 'text-rose-700'
                                        }`}
                                      >
                                        {d.averageAccuracy}% Form
                                      </Text>
                                    </View>
                                  ) : (
                                    <View className="bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 shrink-0">
                                      <Text className="text-amber-800 text-[10px] font-bold">
                                        ⏳ Scheduled
                                      </Text>
                                    </View>
                                  )}
                                </View>

                                {/* Row 2: Workout Plan Name */}
                                <Text className="text-base font-black text-slate-900 tracking-tight leading-snug mb-1.5">
                                  {d.planName}
                                </Text>

                                {/* Row 3: Sets & Exercise Volume Telemetry Pills (Dedicated Row, Prevents Horizontal Overflows) */}
                                <View className="flex-row items-center flex-wrap gap-1.5 mb-1.5">
                                  {hasSessionsInWeek ? (
                                    <>
                                      <View
                                        className={`px-2 py-0.5 rounded-md border ${
                                          (d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0
                                            ? 'bg-emerald-50 border-emerald-200'
                                            : 'bg-amber-50 border-amber-200'
                                        }`}
                                      >
                                        <Text
                                          className={`text-[10px] font-mono font-black ${
                                            (d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0
                                              ? 'text-emerald-800'
                                              : 'text-amber-800'
                                          }`}
                                        >
                                          {(d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0 ? '✓ ' : ''}{d.completedSetsCount || 0}/{d.totalPrescribedSetsCount || 0} Sets Done
                                        </Text>
                                      </View>

                                      {(d.totalPrescribedExercisesCount || 0) > 0 && (
                                        <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                                          <Text className="text-slate-700 text-[10px] font-mono font-bold">
                                            {d.completedExercisesCount || 0}/{d.totalPrescribedExercisesCount || 0} Exercises Completed
                                          </Text>
                                        </View>
                                      )}
                                    </>
                                  ) : (
                                    <View className="bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                                      <Text className="text-slate-600 text-[10px] font-mono font-bold">
                                        {d.totalPrescribedSetsCount || 0} Prescribed Sets · {d.totalPrescribedExercisesCount || 0} Exercises
                                      </Text>
                                    </View>
                                  )}
                                </View>

                                {/* Row 4: Telemetry Subtitle */}
                                <Text className="text-[11px] text-slate-400 font-medium">
                                  {hasSessionsInWeek
                                    ? `${(d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0 ? 'Completed' : 'In progress'} on ${d.lastCompletedDate} · ${formatDuration(d.totalDurationSecs || d.totalDurationMins * 60)} · ${d.totalEnergyKcal} kcal`
                                    : 'Scheduled weekly split routine · Awaiting session'}
                                </Text>
                              </View>

                              {/* Workouts Performed on this Day during this week */}
                              <View className="mt-3 pt-1">
                                <View className="flex-row items-center justify-between mb-2">
                                  <View className="flex-row items-center flex-1 min-w-0 mr-2">
                                    <Ionicons 
                                      name={(d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0 ? "checkmark-circle" : "barbell"} 
                                      size={14} 
                                      color={(d.completedSetsCount || 0) >= (d.totalPrescribedSetsCount || 0) && (d.totalPrescribedSetsCount || 0) > 0 ? "#10B981" : "#D97706"} 
                                      style={{ marginRight: 5 }} 
                                    />
                                    <Text numberOfLines={1} className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex-1">
                                      Workouts Performed ({d.exercisesDone.length})
                                    </Text>
                                  </View>

                                  {hasSessionsInWeek && (
                                    <Text numberOfLines={1} className="text-[10px] font-mono text-slate-400 font-bold shrink-0">
                                      {d.completedSetsCount} / {d.totalPrescribedSetsCount} Sets Done ({d.sessionsCount} Logs)
                                    </Text>
                                  )}
                                </View>

                                {d.exercisesDone.length > 0 ? (
                                  <View className="gap-2.5">
                                    {d.exercisesDone.map((ex, exIdx) => (
                                      <View
                                        key={exIdx}
                                        className="p-3 bg-white rounded-2xl border border-slate-200/90 mb-1"
                                      >
                                        <View className="flex-row items-start justify-between">
                                          <View className="flex-1 mr-2">
                                            <Text className="font-extrabold text-slate-900 text-sm leading-snug">
                                              {ex.name}
                                            </Text>
                                            {ex.lastPerformedDate && (
                                              <Text className="text-[10px] text-slate-400 font-mono mt-0.5">
                                                Logged {ex.lastPerformedDate}
                                              </Text>
                                            )}
                                          </View>

                                          <View
                                            className={`px-2.5 py-1 rounded-lg border ${
                                              ex.avgAccuracy >= 90
                                                ? 'bg-emerald-50 border-emerald-300'
                                                : ex.avgAccuracy >= 75
                                                ? 'bg-amber-50 border-amber-300'
                                                : 'bg-rose-50 border-rose-300'
                                            }`}
                                          >
                                            <Text
                                              className={`text-[10px] font-mono font-black ${
                                                ex.avgAccuracy >= 90
                                                  ? 'text-emerald-900'
                                                  : ex.avgAccuracy >= 75
                                                  ? 'text-amber-900'
                                                  : 'text-rose-900'
                                              }`}
                                            >
                                              {ex.avgAccuracy}% Form
                                            </Text>
                                          </View>
                                        </View>

                                        <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-slate-100 flex-wrap gap-2">
                                          <View className="flex-row items-center gap-1.5 flex-wrap flex-1 ">
                                            <View className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                                              <Text className="text-[11px] font-mono font-bold text-slate-800">
                                                {ex.sets} sets · {ex.reps} reps
                                              </Text>
                                            </View>

                                            <View className="bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 flex-row items-center">
                                              <Ionicons name="flame" size={11} color="#E11D48" style={{ marginRight: 3 }} />
                                              <Text className="text-rose-700 font-mono text-[11px] font-black">
                                                {ex.completedKcal ?? 0} kcal
                                              </Text>
                                            </View>

                                            <View className="bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 flex-row items-center">
                                              <Ionicons name="time-outline" size={11} color="#2563EB" style={{ marginRight: 3 }} />
                                              <Text className="text-blue-700 font-mono text-[11px] font-black">
                                                {formatDuration(ex.completedDurationSeconds || (ex.completedDurationMinutes ? ex.completedDurationMinutes * 60 : 0))}
                                              </Text>
                                            </View>
                                          </View>

                                          <View
                                            className={`px-2 py-0.5 rounded-md flex-row items-center shrink-0 ${
                                              ex.isTargetReached
                                                ? 'bg-emerald-50 border border-emerald-200'
                                                : 'bg-amber-50 border border-amber-200'
                                            }`}
                                          >
                                            <Ionicons
                                              name={ex.isTargetReached ? 'checkmark-circle' : 'time-outline'}
                                              size={12}
                                              color={ex.isTargetReached ? '#059669' : '#D97706'}
                                              style={{ marginRight: 3 }}
                                            />
                                            <Text
                                              className={`text-[10px] font-bold ${
                                                ex.isTargetReached ? 'text-emerald-800' : 'text-amber-800'
                                              }`}
                                            >
                                              {ex.isTargetReached ? 'Target Reached' : 'In Progress'}
                                            </Text>
                                          </View>
                                        </View>
                                      </View>
                                    ))}
                                  </View>
                                ) : (
                                  <View className="p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200 items-center justify-center">
                                    <Text className="text-slate-400 font-bold text-xs">
                                      No workouts recorded on {d.day} during {card.weekRange}
                                    </Text>
                                  </View>
                                )}
                              </View>

                              {/* Prescribed Routine Blueprint */}
                              {d.prescribedExercises.length > 0 && (
                                <View className="mt-3.5 pt-3 border-t border-slate-100">
                                  <View className="flex-row items-center justify-between mb-2.5">
                                    <View className="flex-row items-center flex-1 min-w-0 mr-2">
                                      <Ionicons name="barbell-outline" size={13} color="#8B0000" style={{ marginRight: 5 }} />
                                      <Text numberOfLines={1} className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex-1">
                                        Prescribed Blueprint ({d.prescribedExercises.length})
                                      </Text>
                                    </View>

                                    <View className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                                      <Text className="text-[10px] font-mono font-black text-emerald-800">
                                        {d.prescribedExercises.filter((p) => p.executed).length}/{d.prescribedExercises.length} Done
                                      </Text>
                                    </View>
                                  </View>

                                  <View className="gap-2.5">
                                    {d.prescribedExercises.map((pex, pIdx) => (
                                      <View
                                        key={pIdx}
                                        className={`p-3 rounded-2xl border ${
                                          pex.executed
                                            ? 'bg-emerald-50/40 border-emerald-200/80'
                                            : 'bg-slate-50 border-slate-200/70'
                                        }`}
                                      >
                                        {/* Top Row: Order Badge + Exercise Name + Completion Status */}
                                        <View className="flex-row items-start justify-between">
                                          <View className="flex-row items-start flex-1 mr-2">
                                            <View
                                              className={`w-6 h-6 rounded-full items-center justify-center mr-2.5 mt-0.5 ${
                                                pex.executed ? 'bg-emerald-500' : 'bg-slate-200'
                                              }`}
                                            >
                                              <Text
                                                className={`text-[10px] font-black ${
                                                  pex.executed ? 'text-white' : 'text-slate-700'
                                                }`}
                                              >
                                                {pex.executed ? '✓' : pIdx + 1}
                                              </Text>
                                            </View>
                                            <Text
                                              className={`text-sm font-extrabold flex-1 leading-snug ${
                                                pex.executed ? 'text-emerald-950 font-black' : 'text-slate-900'
                                              }`}
                                            >
                                              {pex.name}
                                            </Text>
                                          </View>

                                          <View
                                            className={`px-2.5 py-0.5 rounded-full border ${
                                              pex.executed
                                                ? 'bg-emerald-100 border-emerald-200'
                                                : 'bg-white border-slate-200'
                                            }`}
                                          >
                                            <Text
                                              className={`text-[9px] font-black uppercase ${
                                                pex.executed ? 'text-emerald-800' : 'text-slate-500'
                                              }`}
                                            >
                                              {pex.executed ? '✓ Done' : 'Prescribed'}
                                            </Text>
                                          </View>
                                        </View>

                                        {/* Bottom Row: Prescription Details with generous spacing and zero overlap */}
                                        <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-slate-100 flex-wrap gap-2">
                                          <View className="flex-row items-center gap-1.5 flex-wrap flex-1 ">
                                            <View className="bg-white px-2.5 py-1 rounded-lg border border-slate-200 flex-row items-center">
                                              <Ionicons
                                                name="barbell-outline"
                                                size={12}
                                                color="#64748B"
                                                style={{ marginRight: 4 }}
                                              />
                                              <Text className="text-[11px] font-mono font-bold text-slate-700">
                                                {pex.sets || 3} sets × {pex.reps || 10} reps
                                              </Text>
                                            </View>

                                            <View
                                              className={`px-2.5 py-1 rounded-lg border flex-row items-center ${
                                                pex.executed ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'
                                              }`}
                                            >
                                              <Ionicons
                                                name={pex.executed ? 'flame' : 'flame-outline'}
                                                size={11}
                                                color={pex.executed ? '#E11D48' : '#94A3B8'}
                                                style={{ marginRight: 3 }}
                                              />
                                              <Text
                                                className={`font-mono text-[11px] ${
                                                  pex.executed ? 'text-rose-700 font-black' : 'text-slate-500 font-bold'
                                                }`}
                                              >
                                                {pex.executed ? `${pex.completedKcal || 0} kcal` : '0 kcal'}
                                              </Text>
                                            </View>

                                            <View
                                              className={`px-2.5 py-1 rounded-lg border flex-row items-center ${
                                                pex.executed ? 'bg-blue-50 border-blue-200' : 'bg-slate-50 border-slate-200'
                                              }`}
                                            >
                                              <Ionicons
                                                name={pex.executed ? 'time' : 'time-outline'}
                                                size={11}
                                                color={pex.executed ? '#2563EB' : '#94A3B8'}
                                                style={{ marginRight: 3 }}
                                              />
                                              <Text
                                                className={`font-mono text-[11px] ${
                                                  pex.executed ? 'text-blue-700 font-black' : 'text-slate-500 font-bold'
                                                }`}
                                              >
                                                {pex.executed ? formatDuration(pex.completedDurationSeconds || (pex.completedDurationMinutes ? pex.completedDurationMinutes * 60 : 0)) : '0m'}
                                              </Text>
                                            </View>
                                          </View>

                                          <View className="bg-slate-100/90 px-2 py-0.5 rounded-md shrink-0">
                                            <Text className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                                              Prescribed Target
                                            </Text>
                                          </View>
                                        </View>
                                      </View>
                                    ))}
                                  </View>
                                </View>
                              )}
                            </View>
                          );
                        })
                      )}
                    </View>
                  )}
                </View>
              );
            }))}

            {/* ── AI BIOMECHANICAL MASTERY & FORM PROGRESSION CUES ── */}
            {weeklyData.exerciseMastery.length > 0 && (
              <View className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm mb-4">
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center">
                    <Ionicons name="sparkles" size={14} color="#8B0000" style={{ marginRight: 6 }} />
                    <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                      EXERCISE MASTERY MATRIX
                    </Text>
                  </View>
                  <View className="bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                    <Text className="text-[#8B0000] text-[10px] font-black uppercase">
                      AI Biomechanics
                    </Text>
                  </View>
                </View>

                <Text className="text-slate-400 text-xs font-medium mb-3">
                  Cumulative movement accuracy analysis across all training weeks and real-time posture progression cues.
                </Text>

                <View className="gap-3">
                  {weeklyData.exerciseMastery.map((item, mIdx) => (
                    <View
                      key={mIdx}
                      className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 mb-2.5"
                    >
                      <View className="flex-row items-center justify-between mb-1.5">
                        <Text numberOfLines={1} className="font-black text-slate-900 text-sm flex-1 min-w-0 mr-2">{item.name}</Text>
                        <View
                          className={`px-2 py-0.5 rounded-md shrink-0 ${
                            item.status === 'Mastered'
                              ? 'bg-emerald-100 border border-emerald-300'
                              : item.status === 'Proficient'
                              ? 'bg-blue-100 border border-blue-300'
                              : 'bg-amber-100 border border-amber-300'
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-black ${
                              item.status === 'Mastered'
                                ? 'text-emerald-900'
                                : item.status === 'Proficient'
                                ? 'text-blue-900'
                                : 'text-amber-900'
                            }`}
                          >
                            {item.status}
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row items-center gap-2 mb-2 flex-wrap">
                        <Text className="text-[11px] font-mono font-bold text-slate-600">
                          {item.totalSets} sets · {item.totalReps} reps
                        </Text>
                        <Text className="text-slate-300">·</Text>
                        <View className="flex-row items-center">
                          <Ionicons name="flame" size={11} color="#E11D48" style={{ marginRight: 2 }} />
                          <Text className="text-[11px] font-mono font-black text-rose-700">
                            {item.totalKcal} kcal
                          </Text>
                        </View>
                        <Text className="text-slate-300">·</Text>
                        <Text className="text-[11px] font-mono font-bold text-emerald-700">
                          {item.avgAccuracy}% camera precision
                        </Text>
                      </View>

                      {/* AI Biomechanical cue */}
                      <View className="bg-white p-2.5 rounded-xl border border-slate-200 flex-row items-start">
                        <Ionicons
                          name="bulb-outline"
                          size={14}
                          color="#8B0000"
                          style={{ marginRight: 6, marginTop: 1 }}
                        />
                        <Text className="text-xs font-medium text-slate-700 flex-1 leading-4">
                          {item.suggestedProgression}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        ) : (
          /* ══════════════════════════════════════════════════════════════
             MODE 2: SLEEK WORKOUT ACTIVITY FEED (OPTION A)
             ══════════════════════════════════════════════════════════════ */
          <View className="gap-3">
            {/* 1. WEEKLY ACTIVITY STRIP */}
            <View className="bg-white rounded-[26px] p-4 border border-slate-100 shadow-sm mb-1">
              <View className="flex-row items-center justify-between mb-3 px-1">
                <Text className="text-slate-900 text-xs font-black uppercase tracking-wider">
                  THIS WEEK'S ACTIVITY
                </Text>
                {selectedActivityDate && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setSelectedActivityDate(null)}
                    className="px-2.5 py-0.5 bg-rose-50 rounded-full border border-rose-200"
                  >
                    <Text className="text-[#8B0000] text-[10px] font-black uppercase">
                      Show All Week
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View className="flex-row justify-between items-center">
                {currentWeekDays.map((day) => {
                  const isSelected = selectedActivityDate === day.dateStr;
                  return (
                    <TouchableOpacity
                      key={day.dateStr}
                      activeOpacity={0.8}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setSelectedActivityDate(isSelected ? null : day.dateStr);
                      }}
                      className={`items-center py-2 px-1 rounded-2xl flex-1 mx-0.5 ${
                        isSelected
                          ? 'bg-slate-900'
                          : day.isToday
                          ? 'bg-rose-50 border border-rose-200'
                          : 'bg-slate-50'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-black mb-1 ${
                          isSelected ? 'text-white' : day.isToday ? 'text-[#8B0000]' : 'text-slate-400'
                        }`}
                      >
                        {day.label}
                      </Text>

                      <View
                        className={`w-7 h-7 rounded-full items-center justify-center ${
                          day.hasWorkout
                            ? day.isFullyCompleted
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                            : isSelected
                            ? 'bg-slate-800'
                            : day.isScheduled
                            ? 'bg-rose-100 border border-rose-300'
                            : 'bg-slate-200'
                        }`}
                      >
                        {day.hasWorkout ? (
                          <Text className="text-white text-[11px] font-black">
                            {day.isFullyCompleted ? '✓' : '•'}
                          </Text>
                        ) : (
                          <Text
                            className={`text-[10px] font-bold ${
                              isSelected
                                ? 'text-slate-300'
                                : day.isScheduled
                                ? 'text-[#8B0000] font-black'
                                : 'text-slate-600'
                            }`}
                          >
                            {day.dayNumber}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 2. ATHLETE ACTIVITY SUMMARY STATS */}
            <View className="flex-row gap-2 mb-1">
              <View className="flex-1 bg-white rounded-[22px] p-3 border border-slate-100 shadow-sm min-w-0">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <Ionicons name="barbell-outline" size={13} color="#8B0000" />
                  <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                    Workouts
                  </Text>
                </View>
                <Text numberOfLines={1} className="text-slate-900 text-xl font-black tracking-tight">
                  {activitySummary.totalWorkouts}
                </Text>
                <Text numberOfLines={1} className="text-slate-400 text-[10px] font-medium mt-0.5">
                  This week
                </Text>
              </View>

              <View className="flex-1 bg-white rounded-[22px] p-3 border border-slate-100 shadow-sm min-w-0">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <Ionicons name="time-outline" size={13} color="#64748B" />
                  <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                    Total Time
                  </Text>
                </View>
                <Text numberOfLines={1} className="text-slate-900 text-xl font-black tracking-tight">
                  {activitySummary.timeDisplay}
                </Text>
                <Text numberOfLines={1} className="text-slate-400 text-[10px] font-medium mt-0.5">
                  This week
                </Text>
              </View>

              <View className="flex-1 bg-white rounded-[22px] p-3 border border-slate-100 shadow-sm min-w-0">
                <View className="flex-row items-center gap-1.5 mb-1">
                  <Ionicons name="sparkles" size={13} color="#059669" />
                  <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                    Precision
                  </Text>
                </View>
                <Text numberOfLines={1} className="text-slate-900 text-xl font-black tracking-tight">
                  {activitySummary.avgAccuracy}%
                </Text>
                <Text numberOfLines={1} className="text-emerald-700 text-[10px] font-bold mt-0.5">
                  This week avg
                </Text>
              </View>
            </View>

            {/* 3. GROUPED WORKOUT FEED HEADER */}
            <View className="flex-row items-center justify-between px-1 mt-1 mb-0.5">
              <Text className="text-slate-900 text-xs font-black uppercase tracking-wider">
                {selectedActivityDate ? `WORKOUTS ON ${selectedActivityDate}` : "THIS WEEK'S WORKOUT SESSIONS"}
              </Text>
              <Text className="text-slate-400 text-[11px] font-bold font-mono">
                {filteredWorkouts.length} Routine{filteredWorkouts.length === 1 ? '' : 's'}
              </Text>
            </View>

            {/* 4. WORKOUT CARDS LIST */}
            {filteredWorkouts.length === 0 ? (
              <View className="bg-white rounded-[26px] p-8 items-center justify-center border border-slate-100 my-2">
                <View className="w-14 h-14 rounded-2xl bg-rose-50 items-center justify-center mb-3 border border-rose-100">
                  <Ionicons name="barbell-outline" size={26} color="#8B0000" />
                </View>
                <Text className="text-slate-900 font-extrabold text-base mb-1 text-center">
                  {selectedActivityDate ? 'No Workouts On This Day' : 'No Workouts This Week Yet'}
                </Text>
                <Text style={{ maxWidth: 260 }} className="text-slate-400 text-xs text-center font-medium mb-4">
                  {selectedActivityDate
                    ? 'Tap another day on the weekly strip above or show all workouts for this week.'
                    : 'Launch an AI camera tracked exercise from the Workouts tab to see your workout activity feed here.'}
                </Text>
                {selectedActivityDate ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setSelectedActivityDate(null)}
                    className="px-5 py-2.5 bg-slate-900 rounded-full"
                  >
                    <Text className="text-white font-black text-xs uppercase tracking-wider">
                      Show All Week
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push('/(customers)/(tabs)/workouts')}
                    className="px-5 py-2.5 bg-[#8B0000] rounded-full"
                  >
                    <Text className="text-white font-black text-xs uppercase tracking-wider">
                      Go to Workouts
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              filteredWorkouts.map((workout) => {
                const isExpanded = expandedWorkoutDate === workout.dateStr;
                return (
                  <View
                    key={workout.dateStr}
                    className={`bg-white rounded-[26px] mb-3 border shadow-sm overflow-hidden ${
                      isExpanded ? 'border-[#8B0000] border-2' : 'border-slate-200'
                    }`}
                  >
                    {/* Header Row: Full width tappable area */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setExpandedWorkoutDate((prev) => (prev === workout.dateStr ? null : workout.dateStr));
                      }}
                      className="p-5 flex-row items-center justify-between"
                    >
                      <View className="flex-1 mr-3">
                        <View className="flex-row items-center gap-2 mb-1 flex-wrap">
                          <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider">
                            {workout.displayDate}
                          </Text>
                          <View
                            className={`px-2 py-0.5 rounded-full ${
                              workout.hasCompletedWorkouts
                                ? workout.isFullyCompleted
                                  ? 'bg-emerald-50 border border-emerald-200'
                                  : 'bg-amber-50 border border-amber-200'
                                : 'bg-slate-100 border border-slate-200'
                            }`}
                          >
                            <Text
                              className={`text-[9px] font-black uppercase ${
                                workout.hasCompletedWorkouts
                                  ? workout.isFullyCompleted
                                    ? 'text-emerald-800'
                                    : 'text-amber-800'
                                  : 'text-slate-600'
                              }`}
                            >
                              {workout.hasCompletedWorkouts
                                ? workout.prescribedCount > 0
                                  ? workout.isFullyCompleted
                                    ? `✓ Done (${workout.completedCount}/${workout.prescribedCount})`
                                    : `In Progress (${workout.completedCount}/${workout.prescribedCount})`
                                  : '✓ Completed'
                                : 'Prescribed · Awaiting Session'}
                            </Text>
                          </View>
                        </View>

                        <Text className="text-slate-900 font-extrabold text-base tracking-tight" numberOfLines={1}>
                          {workout.planName}
                        </Text>

                        {/* Quick Metrics Chips */}
                        <View className="flex-row items-center gap-3 mt-2 flex-wrap">
                          <View className="flex-row items-center">
                            <Ionicons name="time-outline" size={12} color="#64748B" style={{ marginRight: 4 }} />
                            <Text className="text-slate-600 text-[11px] font-bold font-mono">
                              {workout.hasCompletedWorkouts
                                ? formatDuration(workout.totalDurationSecs || (workout.totalDurationMins ? workout.totalDurationMins * 60 : 0))
                                : `~${workout.totalDurationMins || 15}m (est.)`}
                            </Text>
                          </View>

                          <View className="flex-row items-center">
                            <Ionicons name="flame-outline" size={12} color="#E61E4D" style={{ marginRight: 4 }} />
                            <Text className="text-slate-600 text-[11px] font-bold font-mono">
                              {workout.hasCompletedWorkouts
                                ? `${workout.totalEnergyKcal} kcal`
                                : `~${workout.totalEnergyKcal || 150} kcal (est.)`}
                            </Text>
                          </View>

                          <View className="flex-row items-center">
                            <Ionicons name="fitness-outline" size={12} color="#64748B" style={{ marginRight: 4 }} />
                            <Text className="text-slate-600 text-[11px] font-bold font-mono">
                              {workout.hasCompletedWorkouts
                                ? `${workout.completedCount}/${workout.prescribedCount || workout.exercises.length} Done`
                                : `${workout.prescribedCount} Prescribed`}
                            </Text>
                          </View>

                          {workout.hasCompletedWorkouts ? (
                            <View className="flex-row items-center">
                              <Ionicons name="sparkles" size={11} color="#059669" style={{ marginRight: 4 }} />
                              <Text className="text-emerald-700 text-[11px] font-black font-mono">
                                {workout.averageAccuracy}% Form
                              </Text>
                            </View>
                          ) : (
                            <View className="flex-row items-center">
                              <Ionicons name="calendar-outline" size={11} color="#64748B" style={{ marginRight: 4 }} />
                              <Text className="text-slate-500 text-[11px] font-medium font-mono">
                                Scheduled
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <View className="w-8 h-8 rounded-full bg-slate-50 items-center justify-center border border-slate-100">
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color="#64748B"
                        />
                      </View>
                    </TouchableOpacity>

                    {/* Bottom Prompt / Bar: Also Tappable to Toggle Card */}
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setExpandedWorkoutDate((prev) => (prev === workout.dateStr ? null : workout.dateStr));
                      }}
                      className="px-5 py-2.5 border-t border-slate-100 flex-row items-center justify-between bg-slate-50/60"
                    >
                      <View className="flex-row items-center">
                        <Ionicons
                          name={isExpanded ? 'chevron-up-circle' : 'chevron-down-circle'}
                          size={13}
                          color="#8B0000"
                          style={{ marginRight: 6 }}
                        />
                        <Text className="text-xs font-bold text-[#8B0000]">
                          {isExpanded
                            ? 'Tap to Collapse'
                            : workout.hasCompletedWorkouts
                            ? 'Tap to View Completed & Prescribed Workouts'
                            : 'Tap to View Prescribed Blueprint'}
                        </Text>
                      </View>

                      <Text className="text-[10px] font-bold text-slate-400">
                        {workout.hasCompletedWorkouts
                          ? `${workout.exercises.length} Done · ${workout.prescribedCount} Prescribed`
                          : `${workout.prescribedCount} Prescribed`}
                      </Text>
                    </TouchableOpacity>

                    {/* Expanded Exercises Telemetry */}
                    {isExpanded && (
                      <View className="px-5 pb-5 pt-3 border-t border-slate-100 gap-3 bg-slate-50/30">
                        {workout.exercises.length > 0 ? (
                          <View className="gap-2">
                            <Text className="text-slate-400 text-[10px] font-black uppercase tracking-wider mb-0.5">
                              WORKOUTS COMPLETED ({workout.exercises.length})
                            </Text>

                            {workout.exercises.map((ex: any, exIdx: number) => {
                              const cardKey = `${workout.dateStr}::${ex.exerciseName}::${exIdx}`;
                              const selectedSetObj =
                                selectedActivitySet?.cardKey === cardKey
                                  ? (ex.setDetails || []).find((s: any) => s.setNumber === selectedActivitySet.setNumber)
                                  : null;
                              const activeDiag =
                                selectedSetObj && Array.isArray(selectedSetObj.violations)
                                  ? buildViolationDiagnostic(
                                      ex.exerciseName,
                                      selectedSetObj.violations,
                                      true,
                                      selectedSetObj.accuracy || ex.accuracyScore,
                                      MOVEMENT_BIOMECHANICS_MAP[ex.exerciseName.toLowerCase()],
                                      `Set ${selectedSetObj.setNumber}`
                                    )
                                  : {
                                      diagnosticLabel: ex.formDiagnostic,
                                      tone:
                                        ex.diagnosticTone ||
                                        (ex.accuracyScore >= 90 ? 'emerald' : ex.accuracyScore >= 75 ? 'amber' : 'rose'),
                                      primaryCue: ex.feedbackCue,
                                      totalViolations: ex.totalViolations || 0,
                                      violations: ex.violations || [],
                                      hasTelemetry: !!ex.hasViolationTelemetry,
                                    };

                              return (
                          <View
                            key={exIdx}
                            className="p-3 bg-white rounded-2xl border border-slate-200/80 mb-2 shadow-xs"
                          >
                            {/* Row 1: Exercise Name & Form Score Badge */}
                            <View className="flex-row items-center justify-between mb-2">
                              <View className="flex-row items-center flex-1 mr-2">
                                <View
                                  className={`w-5 h-5 rounded-full items-center justify-center mr-2 ${
                                    ex.isTargetReached ? 'bg-emerald-600' : 'bg-amber-500'
                                  }`}
                                >
                                  <Text className="text-white text-[10px] font-black">
                                    {ex.isTargetReached ? '✓' : '•'}
                                  </Text>
                                </View>
                                <Text className="text-slate-900 font-extrabold text-xs flex-1 leading-snug">
                                  {ex.exerciseName}
                                </Text>
                              </View>

                              <View
                                className={`px-2 py-0.5 rounded-md border ${
                                  ex.accuracyScore >= 90
                                    ? 'bg-emerald-50 border-emerald-300'
                                    : ex.accuracyScore >= 75
                                    ? 'bg-amber-50 border-amber-300'
                                    : 'bg-rose-50 border-rose-300'
                                }`}
                              >
                                <Text
                                  className={`text-[10px] font-mono font-black ${
                                    ex.accuracyScore >= 90
                                      ? 'text-emerald-900'
                                      : ex.accuracyScore >= 75
                                      ? 'text-amber-900'
                                      : 'text-rose-900'
                                  }`}
                                >
                                  {ex.accuracyScore}% Form
                                </Text>
                              </View>
                            </View>

                            {/* Row 2: Sets & Reps Pill + Target Status with flexible wrapping */}
                            <View className="flex-row items-center justify-between pt-2 border-t border-slate-100 mb-1 flex-wrap gap-2">
                              <View className="flex-row items-center gap-1.5 flex-wrap flex-1 ">
                                <View className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                                  <Text className="text-slate-700 font-mono text-[11px] font-bold">
                                    {ex.sets} sets · {ex.repsCompleted} reps
                                  </Text>
                                </View>

                                <View className="bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 flex-row items-center">
                                  <Ionicons name="flame" size={11} color="#E11D48" style={{ marginRight: 3 }} />
                                  <Text className="text-rose-800 font-mono text-[11px] font-black">
                                    {ex.completedKcal} kcal
                                  </Text>
                                </View>

                                <View className="bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 flex-row items-center">
                                  <Ionicons name="time-outline" size={11} color="#2563EB" style={{ marginRight: 3 }} />
                                  <Text className="text-blue-700 font-mono text-[11px] font-black">
                                    {formatDuration(ex.completedDurationSeconds || (ex.completedDurationMinutes ? ex.completedDurationMinutes * 60 : 0))}
                                  </Text>
                                </View>
                              </View>

                              {ex.isTargetReached ? (
                                <View className="bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex-row items-center shrink-0">
                                  <Ionicons name="checkmark-circle" size={12} color="#059669" style={{ marginRight: 3 }} />
                                  <Text className="text-emerald-800 font-black text-[10px]">
                                    Target Reached
                                  </Text>
                                </View>
                              ) : (
                                <View className="bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg flex-row items-center shrink-0">
                                  <Ionicons name="time-outline" size={12} color="#D97706" style={{ marginRight: 3 }} />
                                  <Text className="text-amber-800 font-bold text-[10px]">
                                    In Progress
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* Per-Set Performance & Recorded Execution Time */}
                            {ex.setDetails && ex.setDetails.length > 0 && (
                              <View className="mt-2 pt-2 border-t border-slate-100">
                                <View className="flex-row items-center justify-between mb-1.5">
                                  <Text className="text-slate-500 text-[10px] font-black uppercase tracking-wider">
                                    SET BREAKDOWN & TIME
                                  </Text>
                                  <Text className="text-slate-500 text-[10px] font-bold font-mono">
                                    {ex.hasViolationTelemetry
                                      ? `${ex.setDetails.length} ${ex.setDetails.length === 1 ? 'Set' : 'Sets'} (tap to inspect)`
                                      : `${ex.setDetails.length} ${ex.setDetails.length === 1 ? 'Set' : 'Sets'} Logged`}
                                  </Text>
                                </View>

                                <View className="flex-row flex-wrap gap-1.5">
                                  {ex.setDetails.map((set: any, sIdx: number) => {
                                    const dur = set.durationSecs || 30;
                                    const mins = Math.floor(dur / 60);
                                    const secs = dur % 60;
                                    const formattedTime = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
                                    const hasSetViolations = Array.isArray(set.violations);
                                    const setFaults = hasSetViolations ? getViolationTotalCount(set.violations) : null;
                                    const isSetSelected =
                                      selectedActivitySet?.cardKey === cardKey &&
                                      selectedActivitySet?.setNumber === set.setNumber;

                                    const chipBody = (
                                      <>
                                        <View
                                          className={`w-5 h-5 rounded-md items-center justify-center mr-2 ${
                                            isSetSelected ? 'bg-[#8B0000]' : 'bg-slate-900'
                                          }`}
                                        >
                                          <Text className="text-white text-[9px] font-black">
                                            S{set.setNumber}
                                          </Text>
                                        </View>
                                        <View>
                                          <Text className="text-slate-800 text-[10px] font-bold">
                                            {set.reps} reps · {set.accuracy}%
                                          </Text>
                                          <View className="flex-row items-center gap-1.5 mt-0.5">
                                            <View className="flex-row items-center">
                                              <Ionicons name="time-outline" size={10} color="#2563EB" style={{ marginRight: 2 }} />
                                              <Text className="text-blue-700 text-[10px] font-mono font-black">
                                                {formattedTime}
                                              </Text>
                                            </View>
                                            {setFaults !== null && (
                                              <View
                                                className={`px-1.5 py-0.5 rounded border ${
                                                  setFaults === 0
                                                    ? 'bg-emerald-50 border-emerald-200'
                                                    : 'bg-rose-50 border-rose-200'
                                                }`}
                                              >
                                                <Text
                                                  className={`text-[9px] font-black ${
                                                    setFaults === 0 ? 'text-emerald-800' : 'text-rose-800'
                                                  }`}
                                                >
                                                  {setFaults === 0
                                                    ? '0 faults'
                                                    : `${setFaults} ${setFaults === 1 ? 'fault' : 'faults'}`}
                                                </Text>
                                              </View>
                                            )}
                                          </View>
                                        </View>
                                      </>
                                    );

                                    if (hasSetViolations) {
                                      return (
                                        <TouchableOpacity
                                          key={sIdx}
                                          activeOpacity={0.75}
                                          accessibilityRole="button"
                                          accessibilityState={{ selected: isSetSelected }}
                                          onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                                            setSelectedActivitySet((prev) =>
                                              isSetSelected ? null : { cardKey, setNumber: set.setNumber }
                                            );
                                          }}
                                          className={`rounded-xl px-2.5 py-1.5 flex-row items-center border ${
                                            isSetSelected
                                              ? 'bg-rose-50/50 border-[#8B0000]'
                                              : 'bg-slate-50 border-slate-200/90'
                                          }`}
                                        >
                                          {chipBody}
                                        </TouchableOpacity>
                                      );
                                    }

                                    return (
                                      <View
                                        key={sIdx}
                                        className="bg-slate-50 border border-slate-200/90 rounded-xl px-2.5 py-1.5 flex-row items-center"
                                      >
                                        {chipBody}
                                      </View>
                                    );
                                  })}
                                </View>
                              </View>
                            )}

                            {/* Biomechanical Camera Diagnostic Pill & Violation Chips */}
                            <View className="mt-2 pt-2 border-t border-slate-100">
                              <View className="flex-row items-center justify-between flex-wrap gap-1.5">
                                <View
                                  className={`px-2 py-0.5 rounded-md flex-row items-center ${
                                    activeDiag.tone === 'emerald'
                                      ? 'bg-emerald-50 border border-emerald-200'
                                      : activeDiag.tone === 'amber'
                                      ? 'bg-amber-50 border border-amber-200'
                                      : 'bg-rose-50 border border-rose-200'
                                  }`}
                                >
                                  <Ionicons
                                    name={
                                      activeDiag.tone === 'emerald'
                                        ? 'shield-checkmark'
                                        : activeDiag.tone === 'amber'
                                        ? 'alert-circle-outline'
                                        : 'warning-outline'
                                    }
                                    size={11}
                                    color={
                                      activeDiag.tone === 'emerald'
                                        ? '#059669'
                                        : activeDiag.tone === 'amber'
                                        ? '#B45309'
                                        : '#BE123C'
                                    }
                                    style={{ marginRight: 4 }}
                                  />
                                  <Text
                                    className={`text-[9px] font-black uppercase tracking-wider ${
                                      activeDiag.tone === 'emerald'
                                        ? 'text-emerald-800'
                                        : activeDiag.tone === 'amber'
                                        ? 'text-amber-800'
                                        : 'text-rose-800'
                                    }`}
                                  >
                                    {activeDiag.diagnosticLabel}
                                  </Text>
                                </View>

                                {selectedSetObj && (
                                  <TouchableOpacity
                                    activeOpacity={0.75}
                                    onPress={() => setSelectedActivitySet(null)}
                                    className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50"
                                  >
                                    <Text className="text-[10px] font-bold text-slate-700 underline">
                                      Show all sets
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </View>

                              {activeDiag.violations.length > 0 && (
                                <View className="flex-row flex-wrap gap-1.5 mt-1.5">
                                  {activeDiag.violations.map((v: ViolationSummaryItem, vIdx: number) => (
                                    <View
                                      key={v.key || vIdx}
                                      className="bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md"
                                    >
                                      <Text className="text-rose-800 text-[10px] font-extrabold">
                                        {v.title} x{v.count}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              )}
                            </View>

                            {/* Form Feedback Cue */}
                            <View className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 mt-1.5 flex-row items-start">
                              <Ionicons name="bulb-outline" size={13} color="#8B0000" style={{ marginRight: 6, marginTop: 1 }} />
                              {activeDiag.violations.length > 0 ? (
                                <View className="flex-1 gap-1">
                                  {activeDiag.violations.map((v: ViolationSummaryItem, cIdx: number) => (
                                    <Text key={v.key || cIdx} className="text-slate-700 text-[11px] font-medium leading-4">
                                      <Text className="font-black text-slate-900">{v.title}: </Text>
                                      {v.feedback}
                                    </Text>
                                  ))}
                                </View>
                              ) : (
                                <Text className="text-slate-700 text-[11px] font-medium flex-1 leading-4">
                                  {activeDiag.primaryCue}
                                </Text>
                              )}
                            </View>
                          </View>
                              );
                            })}
                      </View>
                    ) : (
                      <View className="p-4 bg-white rounded-2xl border border-slate-200/80 items-center justify-center my-1 shadow-xs">
                        <View className="w-10 h-10 rounded-full bg-rose-50 items-center justify-center mb-2 border border-rose-100">
                          <Ionicons name="barbell-outline" size={20} color="#8B0000" />
                        </View>
                        <Text className="text-slate-800 font-extrabold text-xs mb-0.5 text-center">
                          Awaiting Session for {workout.weekdayName}
                        </Text>
                        <Text className="text-slate-400 text-[10px] text-center font-medium mb-3">
                          Launch this scheduled split routine from the Workouts tab to record your sets.
                        </Text>
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => router.push('/(customers)/(tabs)/workouts')}
                          className="px-4 py-2 bg-[#8B0000] rounded-full"
                        >
                          <Text className="text-white font-black text-[10px] uppercase tracking-wider">
                            Start Workout Routine
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Prescribed Blueprint Section */}
                    {workout.prescribedExercises && workout.prescribedExercises.length > 0 && (
                      <View className="mt-2 pt-3 border-t border-slate-200/60">
                        <View className="flex-row items-center justify-between mb-2">
                          <View className="flex-row items-center flex-1 mr-2">
                            <Ionicons name="barbell-outline" size={13} color="#8B0000" style={{ marginRight: 5 }} />
                            <Text numberOfLines={1} className="text-slate-400 text-[10px] font-black uppercase tracking-wider flex-1">
                              PRESCRIBED BLUEPRINT ({workout.prescribedExercises.length})
                            </Text>
                          </View>
                          <View className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                            <Text className="text-[10px] font-mono font-black text-emerald-800">
                              {workout.completedCount}/{workout.prescribedCount} Done
                            </Text>
                          </View>
                        </View>

                        <View className="gap-2">
                          {workout.prescribedExercises.map((pex: any, pIdx: number) => (
                            <View
                              key={pIdx}
                              className={`p-2.5 rounded-xl border flex-row items-center justify-between ${
                                pex.executed ? 'bg-white border-emerald-200' : 'bg-slate-50/80 border-slate-200'
                              }`}
                            >
                              <View className="flex-row items-center flex-1 mr-2">
                                <View
                                  className={`w-5 h-5 rounded-md items-center justify-center mr-2 ${
                                    pex.executed ? 'bg-emerald-500' : 'bg-slate-200'
                                  }`}
                                >
                                  <Text className={`text-[10px] font-black ${pex.executed ? 'text-white' : 'text-slate-600'}`}>
                                    {pex.executed ? '✓' : pIdx + 1}
                                  </Text>
                                </View>
                                <View className="flex-1">
                                  <Text
                                    numberOfLines={1}
                                    className={`text-xs font-bold ${
                                      pex.executed ? 'text-slate-900' : 'text-slate-700'
                                    }`}
                                  >
                                    {pex.name}
                                  </Text>
                                  <Text className="text-[10px] font-mono text-slate-400">
                                    {pex.sets} sets · {pex.reps} reps
                                  </Text>
                                </View>
                              </View>

                              <View className="flex-row items-center gap-1.5 shrink-0">
                                <View
                                  className={`px-2 py-0.5 rounded-md border ${
                                    pex.executed ? 'bg-blue-50 border-blue-200' : 'bg-slate-100 border-slate-200'
                                  }`}
                                >
                                  <Text
                                    className={`font-mono text-[10px] ${
                                      pex.executed ? 'text-blue-700 font-black' : 'text-slate-500 font-bold'
                                    }`}
                                  >
                                    {pex.executed
                                      ? formatDuration(pex.completedDurationSeconds || (pex.completedDurationMinutes ? pex.completedDurationMinutes * 60 : 0))
                                      : '0m'}
                                  </Text>
                                </View>

                                <View
                                  className={`px-2 py-0.5 rounded-md border ${
                                    pex.executed ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'
                                  }`}
                                >
                                  <Text
                                    className={`text-[9px] font-black uppercase ${
                                      pex.executed ? 'text-emerald-800' : 'text-slate-400'
                                    }`}
                                  >
                                    {pex.executed ? '✓ Done' : 'Prescribed'}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}
                  </View>
                )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

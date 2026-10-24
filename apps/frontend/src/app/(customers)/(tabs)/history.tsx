import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../../../services/api';

const MOVEMENT_BIOMECHANICS_MAP: Record<string, { mastered: string; proficient: string; needsFocus: string }> = {
  'dumbbell lateral raises': {
    mastered: 'Form locked. Advance to Lean-Away Lateral Raises or 2s pause-rep peak holds.',
    proficient: 'Solid form. Avoid shoulder shrugging; lead with elbows and control the 3s descent.',
    needsFocus: 'Camera flagged torso swing; keep torso upright and limit abduction to shoulder level.',
  },
  'lateral raises': {
    mastered: 'Form locked. Advance to Lean-Away Lateral Raises or 2s pause-rep peak holds.',
    proficient: 'Solid form. Avoid shoulder shrugging; lead with elbows and control the 3s descent.',
    needsFocus: 'Camera flagged torso swing; keep torso upright and limit abduction to shoulder level.',
  },
  'dumbbell bicep curls': {
    mastered: 'Strict form mastered. Progress to Incline Dumbbell Curls to target long-head stretch.',
    proficient: 'Good elbow stability. Keep wrists neutral and pause 1s at peak concentric squeeze.',
    needsFocus: 'Elbow flare / forward drift detected. Pin elbows to ribcage and control negative descent.',
  },
  'bicep curls': {
    mastered: 'Strict form mastered. Progress to Incline Dumbbell Curls to target long-head stretch.',
    proficient: 'Good elbow stability. Keep wrists neutral and pause 1s at peak concentric squeeze.',
    needsFocus: 'Elbow flare / forward drift detected. Pin elbows to ribcage and control negative descent.',
  },
  'bodyweight squats': {
    mastered: 'Depth and hip hinge mastered. Progress to Bulgarian Split Squats or 3s Tempo Squats.',
    proficient: 'Consistent depth. Keep knees tracking outward over toes and avoid valgus collapse.',
    needsFocus: 'Incomplete depth or heel lift detected. Keep heels planted, chest proud, and hit 90° parallel.',
  },
  'bulgarian split squats': {
    mastered: 'Single-leg balance locked. Progress to 1.5-rep bottom pulses for enhanced stability.',
    proficient: 'Stable knee tracking. Maintain upright torso and drive through mid-foot of front leg.',
    needsFocus: 'Excessive forward torso lean. Brace core, fix eyes forward, and drop back knee vertically.',
  },
  'bodyweight push-ups': {
    mastered: 'Full range of motion locked. Progress to Diamond Push-Ups or Deficit Push-Ups.',
    proficient: 'Solid cadence. Keep core tight and avoid lower-back sagging at lockout.',
    needsFocus: 'Elbows flaring too wide (>75°). Tuck elbows to a 45° angle to protect anterior shoulders.',
  },
  'dumbbell bench press': {
    mastered: 'Optimal pressing path. Advance to Incline Dumbbell Press or 1-second pause reps.',
    proficient: 'Good shoulder retraction. Drive feet into floor and press in a smooth, symmetrical arc.',
    needsFocus: 'Uneven lockout detected. Squeeze shoulder blades together and press simultaneously.',
  },
  'dumbbell shoulder press': {
    mastered: 'Shoulder stability mastered. Progress to Arnold Press for complete deltoid rotation.',
    proficient: 'Good vertical path. Avoid hyperextending lumbar spine; brace abdominal wall.',
    needsFocus: 'Excessive lower-back arching. Tuck pelvis under, squeeze glutes, and press overhead.',
  },
  'plank': {
    mastered: 'Core endurance solid. Advance to RKC Active Tension Plank or Extended Lever Planks.',
    proficient: 'Good alignment. Avoid hip drop; actively squeeze glutes and push away from floor.',
    needsFocus: 'Pelvis sagging detected by camera. Lift hips to create straight line from shoulders to ankles.',
  },
  'mountain climbers': {
    mastered: 'High-speed hip stability achieved. Progress to Cross-Body Mountain Climbers.',
    proficient: 'Clean rhythm. Keep hips low and shoulders stacked directly above wrists.',
    needsFocus: 'Hips bouncing excessively high. Lower hips parallel to floor and drive knees forward smoothly.',
  },
  'bicycle crunches': {
    mastered: 'Rotational core control mastered. Advance to Hanging Knee Twists or Russian Twists.',
    proficient: 'Good cadence. Lead with the shoulder rather than pulling on neck with hands.',
    needsFocus: 'Incomplete rotation detected. Focus on touching shoulder blade to opposite knee without pulling head.',
  },
  'dumbbell pullover': {
    mastered: 'Lat stretch and ribcage control mastered. Progress to Dumbbell Straight-Arm Pullover.',
    proficient: 'Good elbow angle. Maintain slight elbow bend and feel the stretch across the lats.',
    needsFocus: 'Bending elbows excessively into tricep extension. Keep elbows softly locked in place.',
  },
};

const DAY_ORDER: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function formatShortMonthDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
  totalEnergyKcal: number;
  exercisesDone: Array<{
    name: string;
    sets: number;
    reps: number;
    avgAccuracy: number;
    lastPerformedDate?: string;
  }>;
  prescribedExercises: Array<{
    name: string;
    sets?: number;
    reps?: number | null;
    targetWeight?: string | null;
    executed: boolean;
  }>;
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
  averageAccuracy: number;
  totalDurationMins: number;
  totalEnergyKcal: number;
  days: MobileDayPerformance[];
}

export default function HistoryScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [workoutPlans, setWorkoutPlans] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);

  // Tab mode: 'weekly' (All Performed Weeks & Day Breakdown) vs 'calendar' (Calendar & Session Log)
  const [activeTab, setActiveTab] = useState<'weekly' | 'calendar'>('weekly');

  // Currently expanded weekly card ID (toggles open when clicked)
  const [expandedWeekId, setExpandedWeekId] = useState<string | null>(null);
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');

  // Calendar & session stream state
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [expandedSessionId, setExpandedSessionId] = useState<number | null>(null);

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
    const programName = profile?.currentProgramName || workoutPlans[0]?.programName || 'Full-Body Strength & Conditioning Split';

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

    const exerciseMap = new Map<string, { totalSets: number; totalReps: number; accuracies: number[] }>();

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
          if (!exerciseMap.has(exName)) {
            exerciseMap.set(exName, { totalSets: 0, totalReps: 0, accuracies: [] });
          }
          const gEx = exerciseMap.get(exName)!;
          gEx.totalSets += 1;
          gEx.totalReps += ex.repsCompleted || 10;
          gEx.accuracies.push(ex.accuracyScore || s.averageAccuracy || 85);
        }
      }
    }

    // Sort weeks descending (most recent first)
    const sortedWeekGroups = Array.from(weekGroupsMap.values()).sort(
      (a, b) => b.startMonday.getTime() - a.startMonday.getTime()
    );

    // 2. Build a MobileWeeklyCard for EACH week performed
    const weeklyCards: MobileWeeklyCard[] = sortedWeekGroups.map((wGroup) => {
      const daysMap = new Map<string, MobileDayPerformance>();

      // Pre-seed scheduled days from user's workout plans
      if (workoutPlans && workoutPlans.length > 0) {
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
        let targetDayKey = '';

        if (workoutPlans && workoutPlans.length > 0) {
          const matchedPlan = workoutPlans.find(
            (p) =>
              (s.workoutPlanId && s.workoutPlanId === p.id) ||
              (s.scheduledDay && p.day.toLowerCase() === s.scheduledDay.toLowerCase()) ||
              (p.name && (s.name || '').toLowerCase().includes(p.name.toLowerCase()))
          );
          if (matchedPlan && matchedPlan.day) {
            targetDayKey = matchedPlan.day.toLowerCase().trim();
          }
        }

        if (!targetDayKey && s.completedAt) {
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const dayIdx = new Date(s.completedAt).getDay();
          targetDayKey = dayNames[dayIdx].toLowerCase();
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

        const durationMins = Math.round((s.durationSecs || 0) / 60) || 15;
        const energyKcal = s.energyKcal || 45;
        const sessionDate = s.completedAt ? s.completedAt.split('T')[0] : '';

        dayObj.sessions.push({
          id: s.id,
          date: sessionDate,
          accuracy: s.averageAccuracy || 85,
          durationMins,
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

          const exAgg = new Map<string, { sets: number; reps: number; accuracies: number[]; lastDate?: string }>();
          for (const sess of sList) {
            for (const ex of sess.exercises) {
              if (!exAgg.has(ex.exerciseName)) {
                exAgg.set(ex.exerciseName, { sets: 0, reps: 0, accuracies: [], lastDate: sess.date });
              }
              const val = exAgg.get(ex.exerciseName)!;
              val.sets += 1;
              val.reps += ex.repsCompleted || 10;
              val.accuracies.push(ex.accuracyScore || 85);
              if (sess.date) val.lastDate = sess.date;
            }
          }

          d.exercisesDone = Array.from(exAgg.entries()).map(([name, val]) => ({
            name,
            sets: val.sets,
            reps: val.reps,
            avgAccuracy: Math.round(val.accuracies.reduce((a, b) => a + b, 0) / val.accuracies.length),
            lastPerformedDate: val.lastDate,
          }));

          if (d.prescribedExercises.length === 0) {
            const sessionWithPlan = sList.find((s) => s.workoutPlan?.exercises && s.workoutPlan.exercises.length > 0);
            if (sessionWithPlan) {
              d.prescribedExercises = sessionWithPlan.workoutPlan.exercises.map((e: any) => ({
                name: e.name,
                sets: e.sets,
                reps: e.reps,
                targetWeight: e.targetWeight,
                executed: false,
              }));
            }
          }

          const executedNames = new Set(d.exercisesDone.map((e) => e.name.toLowerCase()));
          for (const pex of d.prescribedExercises) {
            pex.executed = executedNames.has(pex.name.toLowerCase());
          }

          const executedCount = d.prescribedExercises.filter((p) => p.executed).length;
          d.complianceRate =
            d.prescribedExercises.length > 0
              ? Math.round((executedCount / d.prescribedExercises.length) * 100)
              : 100;
        }

        return d;
      });

      daysPerformance.sort((a, b) => {
        if (a.isScheduled && !b.isScheduled) return -1;
        if (!a.isScheduled && b.isScheduled) return 1;
        return a.dayIndex - b.dayIndex;
      });

      const weekSessions = wGroup.sessions;
      const weekAvgAccuracy = weekSessions.length > 0
        ? Math.round(weekSessions.reduce((acc, s) => acc + (s.averageAccuracy || 85), 0) / weekSessions.length)
        : 0;
      const weekDurationMins = daysPerformance.reduce((acc, d) => acc + d.totalDurationMins, 0);
      const weekEnergyKcal = daysPerformance.reduce((acc, d) => acc + d.totalEnergyKcal, 0);
      const isCurrentWeek = wGroup.weekKey === currentWeekBounds.weekKey;

      return {
        id: `week-${wGroup.weekKey}`,
        name: programName,
        weekRange: wGroup.weekLabel,
        status: isCurrentWeek ? ('Active' as const) : ('Completed' as const),
        totalDays: daysPerformance.length,
        scheduledCount: daysPerformance.filter((d) => d.isScheduled).length,
        activeSessionsCount: weekSessions.length,
        averageAccuracy: weekAvgAccuracy,
        totalDurationMins: weekDurationMins,
        totalEnergyKcal: weekEnergyKcal,
        days: daysPerformance,
      };
    });

    // 3. Overall cumulative metrics across all weeks
    const totalSessions = sessions.length;
    const avgAccuracy = totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + (s.averageAccuracy || 85), 0) / totalSessions)
      : 0;
    const totalDurationMins = weeklyCards.reduce((acc, w) => acc + w.totalDurationMins, 0);
    const totalEnergyKcal = weeklyCards.reduce((acc, w) => acc + w.totalEnergyKcal, 0);

    // 4. Cumulative AI Exercise Mastery Matrix
    const exerciseMastery = Array.from(exerciseMap.entries()).map(([name, data]) => {
      const exAvgAcc = Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length);
      const status: 'Mastered' | 'Proficient' | 'Needs Focus' =
        exAvgAcc >= 90 ? 'Mastered' : exAvgAcc >= 75 ? 'Proficient' : 'Needs Focus';

      const key = name.toLowerCase().trim();
      const cueObj = MOVEMENT_BIOMECHANICS_MAP[key];
      let suggestedProgression = '';
      if (cueObj) {
        suggestedProgression = status === 'Mastered' ? cueObj.mastered : status === 'Proficient' ? cueObj.proficient : cueObj.needsFocus;
      } else {
        suggestedProgression =
          status === 'Mastered'
            ? 'Form fully mastered. Advance to tempo pause reps or higher load.'
            : status === 'Proficient'
            ? 'Solid biomechanical execution. Focus on a controlled 3s negative descent.'
            : 'Form breakdown detected under fatigue. Pin elbows, brace core, and hit full range of motion.';
      }

      return {
        name,
        totalSets: data.totalSets,
        totalReps: data.totalReps,
        avgAccuracy: exAvgAcc,
        status,
        suggestedProgression,
      };
    });

    return {
      weeklyCards,
      exerciseMastery,
      totalSessions,
      avgAccuracy,
      totalDurationMins,
      totalEnergyKcal,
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

  // Calendar calculations
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const workoutDatesSet = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => {
      if (s.completedAt) {
        const d = new Date(s.completedAt);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        set.add(`${y}-${m}-${day}`);
      }
    });
    return set;
  }, [sessions]);

  const currentMonthLabel = useMemo(() => {
    return viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [viewDate]);

  const calendarRows = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    const cells: any[] = [];
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      cells.push({ day: prevMonthTotalDays - i, isPrev: true, dateStr: null });
    }

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr, isToday: dateStr === todayStr });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      cells.push({ day: i, isNext: true, dateStr: null });
    }

    const rows = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewDate]);

  // Activity Volume Bar Chart for Calendar Tab
  const volumeData = useMemo(() => {
    const today = new Date();
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const currentDayIdx = today.getDay();
    const sunday = new Date(today);
    sunday.setDate(today.getDate() - currentDayIdx);
    sunday.setHours(0, 0, 0, 0);

    const days = dayNames.map((name, i) => {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;

      let totalVolume = 0;
      sessions.forEach((s) => {
        if (!s.completedAt) return;
        const sDate = new Date(s.completedAt);
        const sDateStr = `${sDate.getFullYear()}-${String(sDate.getMonth() + 1).padStart(2, '0')}-${String(sDate.getDate()).padStart(2, '0')}`;
        if (sDateStr === dateStr) {
          const reps = s.exercises?.reduce((sum: number, ex: any) => sum + (ex.repsCompleted || 0), 0) || 0;
          totalVolume += reps > 0 ? reps : Math.round((s.durationSecs || 0) / 60) || s.energyKcal || 1;
        }
      });

      return { day: name, dateStr, volume: totalVolume };
    });

    const maxVolume = Math.max(...days.map((d) => d.volume), 0);
    let peakDayName = '';
    if (maxVolume > 0) {
      const peakItem = days.find((d) => d.volume === maxVolume);
      if (peakItem) peakDayName = peakItem.day;
    }

    const bars = days.map((d) => ({
      day: d.day,
      volume: d.volume,
      percent: maxVolume > 0 && d.volume > 0 ? Math.max(15, Math.round((d.volume / maxVolume) * 100)) : 0,
      isPeak: maxVolume > 0 && d.volume === maxVolume,
    }));

    return { bars, peakDayName, maxVolume };
  }, [sessions]);

  // Streak & consistency stats
  const streakStats = useMemo(() => {
    const totalSessions = sessions.length;
    const avgAccuracy = totalSessions > 0
      ? Math.round(sessions.reduce((acc, s) => acc + (s.averageAccuracy || 0), 0) / totalSessions)
      : 0;

    let currentStreak = 0;
    if (totalSessions > 0) {
      const datesWithWorkouts = new Set<string>();
      sessions.forEach((s) => {
        if (s.completedAt) {
          const d = new Date(s.completedAt);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          datesWithWorkouts.add(`${y}-${m}-${day}`);
        }
      });

      const today = new Date();
      const formatDate = (date: Date) => {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      };

      let checkDate = new Date(today);
      const todayStr = formatDate(checkDate);
      if (!datesWithWorkouts.has(todayStr)) {
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (datesWithWorkouts.has(formatDate(checkDate))) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }

    return { totalSessions, avgAccuracy, currentStreak };
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    if (!selectedDateStr) return sessions;
    return sessions.filter((s) => {
      if (!s.completedAt) return false;
      const d = new Date(s.completedAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}` === selectedDateStr;
    });
  }, [sessions, selectedDateStr]);

  const formatSelectedDate = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return dateStr;
  };

  const handleCardToggle = (cardId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpandedWeekId((prev) => (prev === cardId ? null : cardId));
    setSelectedDayFilter('all');
  };

  const handleDayFilterSelect = (dayName: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedDayFilter(dayName);
  };

  const handleDayChipTap = (cardId: string, dayName: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExpandedWeekId(cardId);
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
        <View className="flex-row bg-slate-200/80 p-1 rounded-2xl mt-3">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setActiveTab('weekly');
            }}
            className={`flex-1 py-2 rounded-xl items-center flex-row justify-center ${
              activeTab === 'weekly' ? 'bg-white shadow-xs' : ''
            }`}
          >
            <Ionicons
              name="layers-outline"
              size={14}
              color={activeTab === 'weekly' ? '#8B0000' : '#64748B'}
              style={{ marginRight: 6 }}
            />
            <Text
              className={`text-xs font-black ${
                activeTab === 'weekly' ? 'text-[#8B0000]' : 'text-slate-500'
              }`}
            >
              Weekly Performance
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setActiveTab('calendar');
            }}
            className={`flex-1 py-2 rounded-xl items-center flex-row justify-center ${
              activeTab === 'calendar' ? 'bg-white shadow-xs' : ''
            }`}
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={activeTab === 'calendar' ? '#8B0000' : '#64748B'}
              style={{ marginRight: 6 }}
            />
            <Text
              className={`text-xs font-black ${
                activeTab === 'calendar' ? 'text-[#8B0000]' : 'text-slate-500'
              }`}
            >
              Calendar & Logs
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-5"
        showsVerticalScrollIndicator={false}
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
          <View className="space-y-4">
            {/* Athlete Profile & Overall Lifetime Banner */}
            <View className="bg-slate-900 rounded-[24px] p-5 mb-3 relative overflow-hidden shadow-md">
              <View
                style={{ backgroundColor: 'rgba(139, 0, 0, 0.25)' }}
                className="absolute top-0 right-0 w-36 h-36 rounded-full -mr-10 -mt-10"
              />

              <View className="flex-row items-center justify-between mb-3 z-10">
                <View className="flex-row items-center gap-1.5">
                  <View className="bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 rounded-md">
                    <Text className="text-rose-300 text-[10px] font-black uppercase tracking-wider">
                      ATHLETE PROFILE
                    </Text>
                  </View>
                  <View className="bg-white/10 px-2 py-0.5 rounded-md">
                    <Text className="text-white text-[10px] font-bold">
                      {athleteInfo.fitnessLevel}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 rounded-full">
                  <View className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5" />
                  <Text className="text-emerald-300 text-[10px] font-black uppercase">
                    Personal Report
                  </Text>
                </View>
              </View>

              <Text className="text-white text-xl font-black tracking-tight z-10">
                {athleteInfo.athleteName}
              </Text>
              <Text className="text-slate-400 text-xs font-medium mt-0.5 z-10">
                Goal: {athleteInfo.goal}
              </Text>

              {/* 4 Lifetime Metric Tiles */}
              <View className="grid grid-cols-2 flex-row flex-wrap gap-2 mt-4 pt-3 border-t border-white/10 z-10">
                <View className="flex-1 min-w-[130px] bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase">Training Weeks</Text>
                  <Text className="text-white font-black text-base mt-0.5">
                    {weeklyData.weeklyCards.length} Weeks
                  </Text>
                  <Text className="text-emerald-400 text-[10px] font-semibold mt-0.5">
                    {weeklyData.weeklyCards.filter((w) => w.activeSessionsCount > 0).length} active
                  </Text>
                </View>

                <View className="flex-1 min-w-[130px] bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase">Total Sessions</Text>
                  <Text className="text-white font-black text-base mt-0.5">
                    {weeklyData.totalSessions} Done
                  </Text>
                  <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                    AI Posture Tracked
                  </Text>
                </View>

                <View className="flex-1 min-w-[130px] bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase">Form Precision</Text>
                  <Text className="text-white font-black text-base mt-0.5">
                    {weeklyData.avgAccuracy}%
                  </Text>
                  <Text className="text-emerald-400 text-[10px] font-semibold mt-0.5">
                    Lifetime Score
                  </Text>
                </View>

                <View className="flex-1 min-w-[130px] bg-white/5 rounded-xl p-2.5 border border-white/10">
                  <Text className="text-slate-400 text-[10px] font-bold uppercase">Total Volume</Text>
                  <Text className="text-white font-black text-base mt-0.5">
                    {weeklyData.totalEnergyKcal} kcal
                  </Text>
                  <Text className="text-slate-400 text-[10px] font-semibold mt-0.5">
                    {weeklyData.totalDurationMins}m trained
                  </Text>
                </View>
              </View>
            </View>

            {/* Section Header: All Weeks Performed */}
            <View className="flex-row items-center justify-between mt-1 mb-2">
              <View className="flex-row items-center">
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
            {weeklyData.weeklyCards.map((card, cIdx) => {
              const isExpanded = expandedWeekId === card.id;
              const hasSessions = card.activeSessionsCount > 0;
              const daysWithWorkouts = card.days.filter((d) => d.sessionsCount > 0).length;

              return (
                <View
                  key={card.id || cIdx}
                  className={`bg-white rounded-[28px] border transition-all shadow-sm overflow-hidden mb-3.5 ${
                    isExpanded ? 'border-[#8B0000] ring-1 ring-[#8B0000]/25' : 'border-slate-200'
                  }`}
                >
                  {/* Tappable Weekly Card Surface */}
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleCardToggle(card.id)}
                    className="p-5"
                  >
                    {/* Badges Row */}
                    <View className="flex-row items-center flex-wrap gap-1.5 mb-2.5">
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

                    {/* Program Title & Stats */}
                    <Text className="text-xl font-black text-slate-900 tracking-tight mb-1">
                      {card.name}
                    </Text>

                    <Text className="text-xs text-slate-500 font-medium">
                      {card.scheduledCount} Prescribed Days · {daysWithWorkouts} Days Trained · {card.totalDurationMins} mins · {card.totalEnergyKcal} kcal
                    </Text>

                    {/* Scores Row */}
                    <View className="flex-row items-center justify-between mt-3.5 pt-3 border-t border-slate-100">
                      <View className="flex-row items-center gap-2">
                        {hasSessions ? (
                          <>
                            <View
                              className={`px-2.5 py-1 rounded-xl border ${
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
                                {card.averageAccuracy}% Form Precision
                              </Text>
                            </View>

                            <View className="bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                              <Text className="text-emerald-800 text-xs font-bold">
                                ✓ {card.activeSessionsCount} Sessions
                              </Text>
                            </View>
                          </>
                        ) : (
                          <View className="bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200">
                            <Text className="text-amber-800 text-xs font-bold">
                              ⏳ Scheduled Split Routines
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

                    {/* Weekly Split Routines Chips for THIS week */}
                    <View className="mt-3.5 pt-3 border-t border-slate-100">
                      <Text className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-2">
                        Weekly Split Routines ({card.days.length} Days)
                      </Text>

                      <View className="flex-row flex-wrap gap-1.5">
                        {card.days.map((d) => {
                          const hasSess = d.sessionsCount > 0;
                          return (
                            <TouchableOpacity
                              key={d.day}
                              activeOpacity={0.7}
                              onPress={() => handleDayChipTap(card.id, d.day)}
                              className={`px-2.5 py-1.5 rounded-xl border flex-row items-center ${
                                hasSess
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              <Text className="text-xs font-extrabold text-slate-900 mr-1">{d.day}</Text>
                              <Text className="text-[10px] text-slate-400 mr-1">·</Text>
                              <Text
                                numberOfLines={1}
                                className="text-[11px] font-medium text-slate-600 max-w-[100px] mr-1.5"
                              >
                                {d.planName}
                              </Text>
                              {hasSess ? (
                                <View className="bg-emerald-200 px-1.5 py-0.2 rounded-md">
                                  <Text className="text-[9px] font-black text-emerald-900 font-mono">
                                    ✓ {d.sessionsCount}
                                  </Text>
                                </View>
                              ) : (
                                <View className="bg-slate-200 px-1 py-0.2 rounded-md">
                                  <Text className="text-[9px] font-mono text-slate-500">0</Text>
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    {/* Expand / Collapse Indicator Prompt */}
                    <View className="mt-3.5 pt-2.5 border-t border-slate-100 flex-row items-center justify-between">
                      <View className="flex-row items-center">
                        <Ionicons
                          name={isExpanded ? 'eye-off-outline' : 'eye-outline'}
                          size={14}
                          color="#8B0000"
                          style={{ marginRight: 6 }}
                        />
                        <Text className="text-xs font-bold text-[#8B0000]">
                          {isExpanded
                            ? 'Tap Card to Collapse'
                            : "Tap Card to View Each Day's Performed Workouts"}
                        </Text>
                      </View>

                      <Text className="text-[10px] font-bold text-slate-400">
                        Week: {card.weekRange}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* ── EXPANDED DAILY BREAKDOWN FOR THIS SPECIFIC WEEK ── */}
                  {isExpanded && (
                    <View className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-4">
                      {/* Day Filter Pills */}
                      <View className="pb-3 border-b border-slate-200/80">
                        <Text className="text-xs font-extrabold text-slate-900 mb-1">
                          Daily Routine Breakdown & Performed Workouts ({card.weekRange})
                        </Text>
                        <Text className="text-[11px] text-slate-500 mb-2.5">
                          Workouts completed during this specific week. Filter by day or view all.
                        </Text>

                        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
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
                              className={`px-1.5 py-0.2 rounded-md ${
                                selectedDayFilter === 'all' ? 'bg-white/20' : 'bg-slate-100'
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
                                    className={`px-1.5 py-0.2 rounded-md ${
                                      isDayActive ? 'bg-emerald-400' : 'bg-emerald-50 border border-emerald-200'
                                    }`}
                                  >
                                    <Text
                                      className={`text-[10px] font-mono font-bold ${
                                        isDayActive ? 'text-emerald-950' : 'text-emerald-700'
                                      }`}
                                    >
                                      ✓ {day.sessionsCount}
                                    </Text>
                                  </View>
                                ) : (
                                  <View
                                    className={`px-1 py-0.2 rounded-md ${
                                      isDayActive ? 'bg-white/20' : 'bg-slate-100'
                                    }`}
                                  >
                                    <Text
                                      className={`text-[9px] font-mono ${
                                        isDayActive ? 'text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      0
                                    </Text>
                                  </View>
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      </View>

                      {/* Render Each Day Card for This Week */}
                      {card.days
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
                              className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-2xs"
                            >
                              {/* Day Header */}
                              <View className="pb-3 border-b border-slate-100">
                                <View className="flex-row items-center justify-between mb-1.5">
                                  <View className="flex-row items-center gap-1.5">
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
                                      className={`px-2 py-0.5 rounded-md border ${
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
                                    <View className="bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                      <Text className="text-amber-800 text-[10px] font-bold">
                                        ⏳ Scheduled
                                      </Text>
                                    </View>
                                  )}
                                </View>

                                <Text className="text-base font-black text-slate-900 tracking-tight">
                                  {d.planName}
                                </Text>

                                <Text className="text-[11px] text-slate-400 font-medium mt-0.5">
                                  {hasSessionsInWeek
                                    ? `Completed on ${d.lastCompletedDate} · ${d.totalDurationMins}m · ${d.totalEnergyKcal} kcal`
                                    : 'Scheduled weekly split routine · Awaiting session'}
                                </Text>
                              </View>

                              {/* Workouts Performed on this Day during this week */}
                              <View className="mt-3 pt-1">
                                <View className="flex-row items-center justify-between mb-2">
                                  <View className="flex-row items-center">
                                    <Ionicons name="checkmark-circle" size={14} color="#10B981" style={{ marginRight: 5 }} />
                                    <Text className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                                      Workouts Performed ({d.exercisesDone.length})
                                    </Text>
                                  </View>

                                  {hasSessionsInWeek && (
                                    <Text className="text-[10px] font-mono text-slate-400 font-bold">
                                      {d.sessionsCount} Session{d.sessionsCount > 1 ? 's' : ''} in {card.weekRange}
                                    </Text>
                                  )}
                                </View>

                                {d.exercisesDone.length > 0 ? (
                                  <View className="space-y-2">
                                    {d.exercisesDone.map((ex, exIdx) => (
                                      <View
                                        key={exIdx}
                                        className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-2 flex-row items-center justify-between"
                                      >
                                        <View className="flex-1 pr-2">
                                          <Text className="font-extrabold text-slate-900 text-xs">
                                            {ex.name}
                                          </Text>
                                          {ex.lastPerformedDate && (
                                            <Text className="text-[10px] text-slate-400 font-mono mt-0.5">
                                              Logged {ex.lastPerformedDate}
                                            </Text>
                                          )}
                                        </View>

                                        <View className="flex-row items-center gap-1.5">
                                          <View className="bg-white px-2 py-1 rounded-lg border border-slate-200">
                                            <Text className="text-[11px] font-mono font-bold text-slate-800">
                                              {ex.sets} sets · {ex.reps} reps
                                            </Text>
                                          </View>

                                          <View
                                            className={`px-2 py-1 rounded-lg border ${
                                              ex.avgAccuracy >= 90
                                                ? 'bg-emerald-100/70 border-emerald-300'
                                                : ex.avgAccuracy >= 75
                                                ? 'bg-amber-100/70 border-amber-300'
                                                : 'bg-rose-100/70 border-rose-300'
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
                                <View className="mt-3 pt-3 border-t border-slate-100">
                                  <View className="flex-row items-center justify-between mb-2">
                                    <View className="flex-row items-center">
                                      <Ionicons name="barbell-outline" size={14} color="#8B0000" style={{ marginRight: 5 }} />
                                      <Text className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                                        Prescribed Blueprint ({d.prescribedExercises.length} Movements)
                                      </Text>
                                    </View>

                                    <Text className="text-[10px] font-bold text-emerald-700">
                                      {d.prescribedExercises.filter((p) => p.executed).length}/{d.prescribedExercises.length} Done
                                    </Text>
                                  </View>

                                  <View className="space-y-1.5">
                                    {d.prescribedExercises.map((pex, pIdx) => (
                                      <View
                                        key={pIdx}
                                        className="p-2.5 bg-slate-50/70 rounded-xl border border-slate-100 mb-1.5 flex-row items-center justify-between"
                                      >
                                        <View className="flex-row items-center flex-1 pr-2">
                                          <View
                                            className={`w-5 h-5 rounded-full items-center justify-center mr-2 ${
                                              pex.executed ? 'bg-emerald-500' : 'bg-slate-200'
                                            }`}
                                          >
                                            <Text className="text-white text-[10px] font-black">
                                              {pex.executed ? '✓' : pIdx + 1}
                                            </Text>
                                          </View>
                                          <Text
                                            numberOfLines={1}
                                            className={`text-xs font-bold ${
                                              pex.executed ? 'text-emerald-950 font-black' : 'text-slate-700'
                                            }`}
                                          >
                                            {pex.name}
                                          </Text>
                                        </View>

                                        <View className="flex-row items-center gap-1.5">
                                          <Text className="text-[10px] font-mono text-slate-400">
                                            {pex.sets || 3} sets × {pex.reps || 10} reps
                                          </Text>
                                          <View
                                            className={`px-2 py-0.5 rounded-md ${
                                              pex.executed ? 'bg-emerald-100' : 'bg-slate-100'
                                            }`}
                                          >
                                            <Text
                                              className={`text-[9px] font-black uppercase ${
                                                pex.executed ? 'text-emerald-800' : 'text-slate-400'
                                              }`}
                                            >
                                              {pex.executed ? 'Done' : 'Prescribed'}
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
                        })}
                    </View>
                  )}
                </View>
              );
            })}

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

                <View className="space-y-3">
                  {weeklyData.exerciseMastery.map((item, mIdx) => (
                    <View
                      key={mIdx}
                      className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 mb-2.5"
                    >
                      <View className="flex-row items-center justify-between mb-1.5">
                        <Text className="font-black text-slate-900 text-sm">{item.name}</Text>
                        <View
                          className={`px-2 py-0.5 rounded-md ${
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

                      <View className="flex-row items-center gap-2 mb-2">
                        <Text className="text-[11px] font-mono font-bold text-slate-600">
                          {item.totalSets} sets · {item.totalReps} reps
                        </Text>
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
             MODE 2: CALENDAR, ACTIVITY VOLUME & RAW SESSIONS STREAM
             ══════════════════════════════════════════════════════════════ */
          <View>
            {/* 1. CALENDAR CARD */}
            <View className="bg-white rounded-[28px] p-5 my-2 shadow-sm border border-slate-100">
              <View className="flex-row justify-between items-center mb-5 px-3">
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                  className="p-2 -m-2 rounded-full"
                >
                  <Ionicons name="caret-back" size={18} color="#8B0000" />
                </TouchableOpacity>

                <Text className="text-slate-900 font-extrabold text-base">
                  {currentMonthLabel}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                  className="p-2 -m-2 rounded-full"
                >
                  <Ionicons name="caret-forward" size={18} color="#8B0000" />
                </TouchableOpacity>
              </View>

              <View className="flex-row justify-between mb-3">
                {weekDays.map((d) => (
                  <Text key={d} className="text-slate-400 text-xs font-semibold flex-1 text-center">
                    {d}
                  </Text>
                ))}
              </View>

              {calendarRows.map((row, rIdx) => (
                <View key={rIdx} className="flex-row justify-between items-center my-1.5">
                  {row.map((col: any, cIdx: number) => {
                    const isSelected = Boolean(col.dateStr && col.dateStr === selectedDateStr);
                    const isDimmed = Boolean(col.isPrev || col.isNext);
                    const hasWorkout = col.dateStr ? workoutDatesSet.has(col.dateStr) : false;
                    const isHighlighted = isSelected || col.isToday;

                    return (
                      <TouchableOpacity
                        key={cIdx}
                        activeOpacity={0.7}
                        disabled={isDimmed}
                        onPress={() => {
                          if (!isDimmed && col.dateStr) {
                            setSelectedDateStr(selectedDateStr === col.dateStr ? null : col.dateStr);
                          }
                        }}
                        className={`w-9 h-9 rounded-full items-center justify-center flex-1 mx-0.5 relative ${
                          isHighlighted
                            ? isSelected && !col.isToday
                              ? 'bg-[#8B0000] shadow-sm ring-2 ring-red-200'
                              : 'bg-[#8B0000] shadow-sm'
                            : ''
                        }`}
                      >
                        <Text
                          className={`text-sm ${
                            isHighlighted
                              ? 'text-white font-extrabold'
                              : isDimmed
                              ? 'text-slate-300 font-medium'
                              : 'text-slate-700 font-semibold'
                          }`}
                        >
                          {col.day}
                        </Text>

                        {hasWorkout && (
                          <View
                            className={`w-1.5 h-1.5 rounded-full absolute bottom-1 ${
                              isHighlighted ? 'bg-white' : 'bg-[#8B0000]'
                            }`}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* 2. ACTIVITY VOLUME CARD */}
            <View className="bg-white rounded-[28px] p-5 my-2 shadow-sm border border-slate-100">
              <View className="flex-row justify-between items-start mb-6">
                <View>
                  <Text className="text-slate-900 text-xs font-black tracking-wider uppercase mb-0.5">
                    ACTIVITY VOLUME
                  </Text>
                  <Text className="text-slate-400 text-xs font-medium">
                    This Week's Training
                  </Text>
                </View>

                <View className="bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1 rounded-full">
                  <Text className="text-[#8B0000] text-[10px] font-black tracking-wider uppercase">
                    {volumeData.peakDayName ? `PEAK: ${volumeData.peakDayName}` : 'REST WEEK'}
                  </Text>
                </View>
              </View>

              <View className="flex-row justify-between items-end h-28 px-1">
                {volumeData.bars.map((item, idx) => (
                  <View key={idx} className="items-center flex-1 mx-1">
                    <View className="w-full max-w-[32px] h-20 bg-slate-100 rounded-xl overflow-hidden justify-end">
                      {item.percent > 0 && (
                        <View
                          className="w-full rounded-xl"
                          style={{
                            height: `${item.percent}%`,
                            backgroundColor: item.isPeak ? '#8B0000' : '#B91C1C',
                            opacity: item.isPeak ? 1 : 0.85,
                          }}
                        />
                      )}
                    </View>
                    <Text
                      className={`text-[10px] font-bold mt-2 ${
                        item.isPeak ? 'text-[#8B0000]' : 'text-slate-400'
                      }`}
                    >
                      {item.day}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* 3. STREAK & CONSISTENCY CARD */}
            <View className="bg-[#0F1428] rounded-[28px] p-6 my-2 relative overflow-hidden shadow-lg shadow-indigo-950/20">
              <View
                style={{ backgroundColor: 'rgba(139, 0, 0, 0.2)' }}
                className="absolute top-0 right-0 w-44 h-44 rounded-full -mr-12 -mt-12"
              />

              <View className="flex-row justify-between items-start mb-4 z-10">
                <View
                  style={{ backgroundColor: 'rgba(255, 46, 99, 0.18)', borderColor: 'rgba(255, 46, 99, 0.4)' }}
                  className="border px-3 py-1 rounded-full self-start"
                >
                  <Text style={{ color: '#FDA4AF' }} className="text-[10px] font-black tracking-wider uppercase">
                    STREAK & ACCURACY
                  </Text>
                </View>
                <Text className="text-2xl">🏆</Text>
              </View>

              <View className="flex-row items-center mb-4 z-10">
                <View className="flex-1">
                  <Text className="text-white text-3xl font-black tracking-tight">
                    {streakStats.totalSessions > 0 ? `${streakStats.avgAccuracy}%` : '0%'}
                  </Text>
                  <Text style={{ color: '#94A3B8' }} className="text-xs font-bold mt-0.5">
                    Average AI Accuracy
                  </Text>
                </View>

                <View style={{ width: 1, height: 38, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 16 }} />

                <View className="flex-1">
                  <Text className="text-white text-3xl font-black tracking-tight">
                    {streakStats.currentStreak} <Text className="text-sm font-semibold text-slate-400">Days</Text>
                  </Text>
                  <Text style={{ color: '#94A3B8' }} className="text-xs font-bold mt-0.5">
                    Current Streak
                  </Text>
                </View>
              </View>

              <Text style={{ color: '#CBD5E1' }} className="text-xs leading-5 z-10">
                {streakStats.totalSessions > 0
                  ? `You've completed ${streakStats.totalSessions} workout session${streakStats.totalSessions > 1 ? 's' : ''} with AI posture tracking. Outstanding consistency!`
                  : 'Complete your first AI-guided workout session to track your consistency and accuracy scores here.'}
              </Text>
            </View>

            {/* 4. CHRONOLOGICAL SESSIONS LIST */}
            <View className="my-3">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-slate-900 text-xs font-black tracking-wider uppercase">
                  {selectedDateStr
                    ? `WORKOUTS ON ${formatSelectedDate(selectedDateStr)}`
                    : 'RECORDED SESSIONS LOG'}
                </Text>
                {selectedDateStr && (
                  <TouchableOpacity
                    onPress={() => setSelectedDateStr(null)}
                    activeOpacity={0.7}
                    className="px-2.5 py-1 bg-slate-100 rounded-full"
                  >
                    <Text className="text-[#8B0000] text-[10px] font-black uppercase">Show All</Text>
                  </TouchableOpacity>
                )}
              </View>

              {filteredSessions.length === 0 ? (
                <View className="bg-white rounded-2xl p-6 items-center justify-center border border-slate-100">
                  <Ionicons name="calendar-outline" size={32} color="#CBD5E1" />
                  <Text className="text-slate-500 font-bold text-xs mt-2 text-center">
                    {selectedDateStr ? `No workouts logged on ${formatSelectedDate(selectedDateStr)}.` : 'No workouts logged yet.'}
                  </Text>
                </View>
              ) : (
                filteredSessions.map((session: any) => {
                  const date = new Date(session.completedAt);
                  const dateString = date.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const isExpanded = expandedSessionId === session.id;

                  return (
                    <TouchableOpacity
                      key={session.id}
                      activeOpacity={0.9}
                      onPress={() => setExpandedSessionId(isExpanded ? null : session.id)}
                      className="bg-white rounded-[24px] p-4 shadow-sm border border-slate-100 mb-3 flex-col"
                    >
                      <View className="flex-row items-center">
                        <View className="w-11 h-11 rounded-full bg-rose-50 items-center justify-center mr-3 border border-rose-100">
                          <Ionicons name="barbell" size={18} color="#8B0000" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-slate-900 font-black text-sm">{session.name}</Text>
                          <Text className="text-slate-400 text-[10px] font-bold mt-0.5 uppercase">{dateString}</Text>
                        </View>
                        <View className="items-end mr-2">
                          <Text className="text-[#8B0000] font-black text-xs">
                            {Math.floor((session.durationSecs || 0) / 60)}m
                          </Text>
                          <Text className="text-slate-400 text-[10px] font-bold">{session.energyKcal || 0} kcal</Text>
                        </View>
                        <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color="#94A3B8" />
                      </View>

                      {isExpanded && session.exercises && session.exercises.length > 0 && (
                        <View className="mt-4 pt-3 border-t border-slate-100">
                          <Text className="text-slate-400 text-[10px] font-black tracking-wider uppercase mb-2.5">
                            Exercises Performed
                          </Text>

                          {session.exercises.map((ex: any, idx: number) => (
                            <View key={idx} className="flex-row justify-between items-center mb-2.5">
                              <View className="flex-row items-center flex-1">
                                <View className="w-6 h-6 rounded-full bg-slate-100 items-center justify-center mr-2">
                                  <Text className="text-slate-500 font-black text-[10px]">{idx + 1}</Text>
                                </View>
                                <Text className="text-slate-700 font-bold text-xs">{ex.exerciseName}</Text>
                              </View>

                              <View className="items-end">
                                <Text className="text-slate-900 font-black text-xs">{ex.repsCompleted} Reps</Text>
                                <Text className="text-slate-400 text-[10px] font-bold">{ex.accuracyScore}% Accuracy</Text>
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

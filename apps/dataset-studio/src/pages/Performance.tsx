import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  Calendar,
  RefreshCw,
  AlertCircle,
  Activity as ActivityIcon,
  Flame,
  Clock,
  Award,
  Eye,
  X,
  Dumbbell,
  CheckCircle2,
  TrendingUp,
  Layers,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Calculator,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';
import {
  estimateCompletedBurn,
  estimateCompletedDuration,
  formatDuration,
  formatExecutedDate,
  formatExecutedTime,
  getLocalDateString,
} from '../utils/exerciseCalorie';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface ExerciseTelemetry {
  id: number;
  workoutExerciseId?: number | null;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
  sets?: number;
  targetSets?: number | null;
  targetReps?: number | string | null;
  durationSecs?: number | null;
  createdAt?: string;
}

export interface PrescribedExercise {
  id: number;
  name: string;
  sets: number;
  reps?: number | null;
  targetWeight?: string | null;
  executed?: boolean;
  isFullyCompleted?: boolean;
  setsCompleted?: number;
  completedKcal?: number;
  totalPrescribedKcal?: number;
  completedDurationMinutes?: number;
  completedDurationSeconds?: number;
  totalPrescribedDurationMinutes?: number;
}

function formatShortMonthDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getWeekRange(dates: string[]): string {
  const timestamps = (dates || [])
    .map((d) => new Date(d).getTime())
    .filter((t) => !isNaN(t));

  if (timestamps.length === 0) {
    const now = new Date();
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return `${formatShortMonthDay(monday)} – ${formatShortMonthDay(sunday)}`;
  }

  const minDate = new Date(Math.min(...timestamps));
  const maxDate = new Date(Math.max(...timestamps));

  // Monday of starting session
  const minDay = minDate.getDay();
  const minDiff = minDay === 0 ? -6 : 1 - minDay;
  const startMonday = new Date(minDate);
  startMonday.setDate(minDate.getDate() + minDiff);

  // Sunday of latest session
  const maxDay = maxDate.getDay();
  const maxDiff = maxDay === 0 ? 0 : 7 - maxDay;
  const endSunday = new Date(maxDate);
  endSunday.setDate(maxDate.getDate() + maxDiff);

  return `${formatShortMonthDay(startMonday)} – ${formatShortMonthDay(endSunday)}`;
}

function getWeekBounds(d: Date): { startMonday: Date; endSunday: Date; weekKey: string; weekLabel: string } {
  const date = new Date(d);
  if (isNaN(date.getTime())) {
    const fallback = new Date();
    return getWeekBounds(fallback);
  }
  const day = date.getDay();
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

  const weekLabel = `${formatShortMonthDay(monday)} – ${formatShortMonthDay(sunday)}`;
  return { startMonday: monday, endSunday: sunday, weekKey, weekLabel };
}


interface MovementFeedback {
  mastered: string;
  proficient: string;
  needsFocus: string;
}

const MOVEMENT_BIOMECHANICS_MAP: Record<string, MovementFeedback> = {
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
};

function getMovementProgressionCue(exerciseName: string, status: 'Mastered' | 'Proficient' | 'Needs Focus'): string {
  const key = exerciseName.toLowerCase().trim();
  const found = MOVEMENT_BIOMECHANICS_MAP[key];

  if (found) {
    if (status === 'Mastered') return found.mastered;
    if (status === 'Proficient') return found.proficient;
    return found.needsFocus;
  }

  if (status === 'Mastered') {
    return 'Good form! Keep it up! Zero major movement violations detected.';
  }
  if (status === 'Proficient') {
    return 'Consistent execution detected. Maintain strict control on every repetition.';
  }
  return 'Form breakdown detected under fatigue. Maintain strict posture and controlled repetitions.';
}

export interface ActivityRow {
  id: number;
  customerId?: number;
  user: string;
  email: string;
  fitnessLevel?: string;
  goal?: string;
  workout: string;
  plan: string;
  workoutPlanId?: number | null;
  scheduledDay?: string | null;
  programName?: string;
  status: 'Completed';
  accuracy: number;
  durationMins: number;
  durationSecs?: number;
  energyKcal: number;
  rawDate?: string;
  date: string;
  time: string;
  completedAt: string;
  prescribedCount: number;
  completedCount: number;
  complianceRate: number;
  prescribedExercises?: PrescribedExercise[];
  exercises?: ExerciseTelemetry[];
}

export interface AthleteDayPerformance {
  day: string;
  dayIndex: number;
  planName: string;
  programName?: string;
  isScheduled: boolean;
  sessionsCount: number;
  completedSetsCount: number;
  totalPrescribedSetsCount: number;
  completedExercisesCount: number;
  totalPrescribedExercisesCount: number;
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
    isFullyCompleted?: boolean;
    setsCompleted?: number;
    completedKcal?: number;
    totalPrescribedKcal?: number;
    completedDurationMinutes?: number;
    completedDurationSeconds?: number;
    totalPrescribedDurationMinutes?: number;
  }>;
  sessions: Array<{
    id: number;
    date: string;
    accuracy: number;
    durationMins: number;
    durationSecs?: number;
    energyKcal: number;
    workoutTitle: string;
    rawSession: ActivityRow;
    exercises: Array<{
      exerciseName: string;
      repsCompleted: number;
      accuracyScore: number;
      sets?: number;
      targetSets?: number | null;
      targetReps?: number | string | null;
      durationSecs?: number | null;
    }>;
  }>;
}

export interface WeeklyProgramCard {
  id: string;
  name: string;
  athleteName: string;
  goal: string;
  fitnessLevel: string;
  weekRange: string;
  status: 'Active' | 'Completed';
  totalDays: number;
  scheduledCount: number;
  activeSessionsCount: number;
  totalCompletedSets: number;
  totalPrescribedSets: number;
  totalCompletedExercises: number;
  totalPrescribedExercises: number;
  averageAccuracy: number;
  totalDurationMins: number;
  totalDurationSecs?: number;
  totalEnergyKcal: number;
  days: AthleteDayPerformance[];
}

export interface AthleteProgressSummary {
  athleteName: string;
  email: string;
  customerId?: number;
  fitnessLevel: string;
  goal: string;
  programName: string;
  totalSessions: number;
  totalCompletedSets: number;
  totalPrescribedSets: number;
  totalCompletedExercises: number;
  totalPrescribedExercises: number;
  averageAccuracy: number;
  totalDurationMins: number;
  totalDurationSecs?: number;
  totalEnergyKcal: number;
  daysPerformance: AthleteDayPerformance[];
  weeklyCards: WeeklyProgramCard[];
  plansGoneThrough: Array<{
    planName: string;
    programName?: string;
    scheduledDay: string;
    weekRange: string;
    sessionsCount: number;
    lastCompletedDate: string;
    averageAccuracy: number;
    complianceRate: number;
    exercisesDone: Array<{
      name: string;
      sets: number;
      reps: number;
      avgAccuracy: number;
    }>;
    unperformedPrescribed: string[];
  }>;
  exerciseMastery: Array<{
    name: string;
    totalSets: number;
    totalReps: number;
    avgAccuracy: number;
    status: 'Mastered' | 'Proficient' | 'Needs Focus';
    suggestedProgression: string;
  }>;
}

const resolveProgramName = (rawName?: string, _athleteName = '', goal = '', dayCount = 3) => {
  if (rawName && !rawName.toLowerCase().includes("'s weekly program") && !rawName.toLowerCase().includes('weekly program')) {
    return rawName;
  }
  const g = (goal || '').toLowerCase();
  if (g.includes('muscle') || g.includes('hypertrophy') || g.includes('build') || g.includes('bulk')) {
    return dayCount >= 4 ? 'Full-Body Strength & Conditioning Split' : 'Full-Body Muscle Growth';
  }
  if (g.includes('strength')) {
    return dayCount >= 4 ? 'Full-Body Strength & Conditioning Split' : 'Foundational Strength Split';
  }
  if (g.includes('fat') || g.includes('weight') || g.includes('lose')) {
    return 'Metabolic Fat-Loss & Core Split';
  }
  if (g.includes('endurance') || g.includes('stamina')) {
    return 'Functional Athletic Conditioning';
  }
  return 'Full-Body Strength & Conditioning Split';
};

interface AthleteProgramInfo {
  customerId?: number;
  athleteName: string;
  email: string;
  goal?: string;
  programName: string;
  days: Array<{
    id: number;
    day: string;
    name: string;
    exercises: PrescribedExercise[];
  }>;
}

function parseWorkoutsData(data: any[]): Map<string, AthleteProgramInfo> {
  const map = new Map<string, AthleteProgramInfo>();
  if (!Array.isArray(data)) return map;

  for (const item of data) {
    if (item.athleteName && Array.isArray(item.days)) {
      const pName = resolveProgramName(item.programName || item.name, item.athleteName, item.goal, item.days.length);
      const athleteInfo: AthleteProgramInfo = {
        customerId: item.customerId || item.id,
        athleteName: (item.athleteName || 'Athlete').trim(),
        email: item.email || '',
        goal: item.goal,
        programName: pName,
        days: (item.days || []).map((d: any) => ({
          id: d.id,
          day: d.day,
          name: d.name,
          exercises: d.exercises || [],
        })),
      };
      if (athleteInfo.customerId) map.set(String(athleteInfo.customerId), athleteInfo);
      if (athleteInfo.email) map.set(athleteInfo.email.toLowerCase().trim(), athleteInfo);
      if (athleteInfo.athleteName) map.set(athleteInfo.athleteName.toLowerCase().trim(), athleteInfo);
      continue;
    }

    const users = Array.isArray(item.users) && item.users.length > 0
      ? item.users
      : [{ id: item.id, name: item.name, email: 'No email' }];

    for (const u of users) {
      const uName = (u.name || 'Athlete').trim();
      const athleteKey = String(u.id || uName);
      if (!map.has(athleteKey)) {
        map.set(athleteKey, {
          customerId: u.id || item.id,
          athleteName: uName,
          email: u.email || '',
          goal: item.category,
          programName: resolveProgramName(item.programName, uName, item.category),
          days: [],
        });
      }
      const athlete = map.get(athleteKey)!;
      const rawDay = (item.day || 'Monday').trim();
      athlete.days.push({
        id: item.id,
        day: rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase(),
        name: item.name,
        exercises: item.exercises || [],
      });
      if (u.email) map.set(u.email.toLowerCase().trim(), athlete);
      map.set(uName.toLowerCase().trim(), athlete);
    }
  }

  return map;
}

export const Performance: React.FC = () => {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [programsData, setProgramsData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View Mode: 'progress' (Athlete Program Progress & AI Insights) vs 'stream' (Raw Session Log Stream)
  const [activeTab, setActiveTab] = useState<'progress' | 'stream'>('progress');

  // Selected Athlete for Progress Mode
  const [selectedAthleteName, setSelectedAthleteName] = useState<string>('');

  // Selected / Expanded Weekly Card ID (click weekly card to toggle/view each day's performed workouts)
  const [expandedWeeklyCardId, setExpandedWeeklyCardId] = useState<string | null>(null);

  // Selected Day Filter for Day Breakdown ('all' or specific day like 'Wednesday')
  const [selectedDayFilter, setSelectedDayFilter] = useState<string>('all');

  useEffect(() => {
    setSelectedDayFilter('all');
    setExpandedWeeklyCardId(null);
  }, [selectedAthleteName]);

  // Filters for Stream Mode
  const [search, setSearch] = useState('');
  const [filterDay, setFilterDay] = useState('All');
  const [filterAccuracy, setFilterAccuracy] = useState('All');
  const [filterDate, setFilterDate] = useState('');

  // Selected Session for Telemetry Modal
  const [selectedSession, setSelectedSession] = useState<ActivityRow | null>(null);

  // Normalization logic with athlete workout plan linkage
  const normalizeSessions = (data: any[], programMap: Map<string, AthleteProgramInfo>): ActivityRow[] => {
    if (!Array.isArray(data)) return [];

    return data.map((item) => {
      const athleteInfo =
        (item.customerId && programMap.get(String(item.customerId))) ||
        (item.email && programMap.get(item.email.toLowerCase().trim())) ||
        (item.user && programMap.get(item.user.toLowerCase().trim())) ||
        null;

      const programName =
        athleteInfo?.programName ||
        resolveProgramName(item.programName, item.user, item.goal, athleteInfo?.days.length || 3);

      let completedDay = '';
      if (item.completedAt) {
        completedDay = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
          new Date(item.completedAt).getDay()
        ];
      }

      let scheduledDay = item.scheduledDay || completedDay || null;
      if (!scheduledDay) {
        const text = `${item.workout} ${item.plan}`.toLowerCase();
        if (text.includes('monday') || text.includes('mon')) scheduledDay = 'Monday';
        else if (text.includes('tuesday') || text.includes('tue')) scheduledDay = 'Tuesday';
        else if (text.includes('wednesday') || text.includes('wed')) scheduledDay = 'Wednesday';
        else if (text.includes('thursday') || text.includes('thu')) scheduledDay = 'Thursday';
        else if (text.includes('friday') || text.includes('fri')) scheduledDay = 'Friday';
        else if (text.includes('saturday') || text.includes('sat')) scheduledDay = 'Saturday';
        else if (text.includes('sunday') || text.includes('sun')) scheduledDay = 'Sunday';
      }

      // Check if session matches a prescribed daily routine for this athlete
      const matchedRoutine = athleteInfo?.days.find(
        (d: any) =>
          (item.workoutPlanId && item.workoutPlanId === d.id) ||
          (scheduledDay && d.day.toLowerCase() === scheduledDay.toLowerCase()) ||
          (d.name && item.workout && item.workout.toLowerCase().includes(d.name.toLowerCase()))
      );

      const routinePlanName =
        item.plan && item.plan !== 'undefined'
          ? item.plan
          : matchedRoutine?.name || (scheduledDay ? `${scheduledDay} Split Routine` : 'Freestyle Conditioning');

      const workoutTitle =
        item.workout && item.workout !== 'undefined'
          ? item.workout
          : `${routinePlanName} Workout`;

      const prescribedExercises =
        (matchedRoutine?.exercises && matchedRoutine.exercises.length > 0)
          ? matchedRoutine.exercises
          : (item.prescribedExercises && item.prescribedExercises.length > 0 ? item.prescribedExercises : []);

      const exercises = item.exercises || [];
      const uniqueCompletedCount = new Set(
        (exercises as any[]).map((e) => (e.exerciseName || '').toLowerCase().trim()).filter(Boolean)
      ).size;
      const completedCount = uniqueCompletedCount > 0 ? uniqueCompletedCount : (exercises.length || 1);

      const prescribedCount = prescribedExercises.length > 0
        ? prescribedExercises.length
        : (typeof item.prescribedCount === 'number' && item.prescribedCount > 0 && item.prescribedCount !== (item.completedCount ?? exercises.length)
          ? item.prescribedCount
          : 0);

      const complianceRate =
        prescribedCount > 0
          ? Math.min(100, Math.round((completedCount / prescribedCount) * 100))
          : 100;

      let sessionCalculatedKcal = 0;
      let sessionCalculatedMins = 0;
      let sessionTelemetryDurationSecs = 0;
      if (Array.isArray(exercises) && exercises.length > 0) {
        for (const ex of exercises) {
          const matchedPex = prescribedExercises.find(
            (p: any) => (p.name || '').toLowerCase().trim() === (ex.exerciseName || '').toLowerCase().trim()
          );
          const tSets = ex.targetSets || matchedPex?.sets || null;
          const tReps = ex.targetReps || matchedPex?.reps || ex.repsCompleted || 12;
          const completedSets = ex.sets || 1;

          const burnEst = estimateCompletedBurn(ex.exerciseName || '', completedSets, tSets, tReps);
          sessionCalculatedKcal += burnEst.completedKcal;

          const durEst = estimateCompletedDuration(ex.exerciseName || '', completedSets, tSets, tReps);
          sessionCalculatedMins += durEst.completedMinutes;

          if (typeof ex.durationSecs === 'number' && ex.durationSecs > 0) {
            sessionTelemetryDurationSecs += ex.durationSecs;
          }
        }
      }

      const actualDurationSecs = sessionTelemetryDurationSecs > 0
        ? sessionTelemetryDurationSecs
        : ((typeof item.durationSecs === 'number' && item.durationSecs > 0)
          ? item.durationSecs
          : (sessionCalculatedMins > 0
            ? sessionCalculatedMins * 60
            : (typeof item.durationMins === 'number' && item.durationMins > 0 ? item.durationMins * 60 : 0)));
      const durationMins = Math.max(0, Math.round(actualDurationSecs / 60));
      const energyKcal = sessionCalculatedKcal > 0
        ? sessionCalculatedKcal
        : (item.energyKcal || 0);

      const rawDate = getLocalDateString(item.completedAt, item.date);
      const displayDate = formatExecutedDate(item.completedAt, item.date);
      const displayTime = formatExecutedTime(item.completedAt, item.time);

      return {
        id: item.id,
        customerId: item.customerId,
        user: (item.user || 'Athlete').trim(),
        email: item.email || athleteInfo?.email || 'No email',
        fitnessLevel: item.fitnessLevel || 'Intermediate',
        goal: item.goal || athleteInfo?.goal || 'Strength & Conditioning',
        workout: workoutTitle,
        plan: routinePlanName,
        workoutPlanId: item.workoutPlanId ?? matchedRoutine?.id ?? null,
        scheduledDay: scheduledDay ? `${scheduledDay.charAt(0).toUpperCase()}${scheduledDay.slice(1).toLowerCase()}` : null,
        programName,
        status: 'Completed',
        accuracy: typeof item.accuracy === 'number' ? item.accuracy : 85,
        durationMins,
        durationSecs: actualDurationSecs,
        energyKcal,
        rawDate,
        date: displayDate,
        time: displayTime,
        completedAt: item.completedAt || new Date().toISOString(),
        prescribedCount,
        completedCount,
        complianceRate,
        prescribedExercises,
        exercises,
      };
    });
  };

  const fetchActivity = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const [activityRes, workoutsRes] = await Promise.allSettled([
        axios.get(`${BACKEND_URL}/admin/activity`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        }),
        axios.get(`${BACKEND_URL}/admin/workouts`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        }),
      ]);

      const rawActivity = activityRes.status === 'fulfilled' ? activityRes.value.data || [] : [];
      const rawWorkouts = workoutsRes.status === 'fulfilled' ? workoutsRes.value.data || [] : [];

      setProgramsData(rawWorkouts);
      const programMap = parseWorkoutsData(rawWorkouts);
      const parsed = normalizeSessions(rawActivity, programMap);
      setRows(parsed);

      if (parsed.length > 0 && !selectedAthleteName) {
        setSelectedAthleteName(parsed[0].user);
      }
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load activity';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, []);

  const handleRelogin = () => {
    localStorage.removeItem('fitsense_admin_token');
    localStorage.removeItem('fitsense_admin_user');
    window.location.reload();
  };

  // Grouped Athletes Progress Computation
  const athleteSummaries = useMemo<AthleteProgressSummary[]>(() => {
    const programMap = parseWorkoutsData(programsData);
    const map = new Map<string, { sessions: ActivityRow[] }>();

    for (const r of rows) {
      const key = r.user || 'Unknown Athlete';
      if (!map.has(key)) {
        map.set(key, { sessions: [] });
      }
      map.get(key)!.sessions.push(r);
    }

    const summaries: AthleteProgressSummary[] = [];

    for (const [athleteName, { sessions }] of map.entries()) {
      const totalSessions = sessions.length;
      const first = sessions[0];
      const avgAccuracy = Math.round(sessions.reduce((acc, s) => acc + (s.accuracy || 0), 0) / totalSessions);
      const totalDurationSecs = sessions.reduce((acc, s) => acc + (s.durationSecs || (s.durationMins || 0) * 60), 0);
      const totalDurationMins = Math.round(totalDurationSecs / 60);
      const totalEnergyKcal = sessions.reduce((acc, s) => acc + (s.energyKcal || 0), 0);

      const athleteInfo =
        (first.customerId && programMap.get(String(first.customerId))) ||
        (first.email && programMap.get(first.email.toLowerCase().trim())) ||
        programMap.get(athleteName.toLowerCase().trim()) ||
        null;

      const programName =
        athleteInfo?.programName ||
        resolveProgramName(first.programName, athleteName, first.goal, athleteInfo?.days.length || 3);

      const DAY_ORDER: Record<string, number> = {
        monday: 1,
        tuesday: 2,
        wednesday: 3,
        thursday: 4,
        friday: 5,
        saturday: 6,
        sunday: 7,
      };

      // ── Day-by-day split breakdown ──
      const daysMap = new Map<string, AthleteDayPerformance>();

      // 1. Pre-seed with all prescribed routine days from athlete's program
      if (athleteInfo && athleteInfo.days.length > 0) {
        for (const d of athleteInfo.days) {
          const rawDay = (d.day || 'Monday').trim();
          const dayName = rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase();
          const prescribedExercises =
            d.exercises && d.exercises.length > 0
              ? d.exercises.map((e) => ({
                name: e.name,
                sets: e.sets,
                reps: e.reps,
                targetWeight: e.targetWeight,
                executed: false,
              }))
              : [];

          daysMap.set(dayName.toLowerCase(), {
            day: dayName,
            dayIndex: DAY_ORDER[dayName.toLowerCase()] ?? 8,
            planName: d.name,
            programName,
            isScheduled: true,
            sessionsCount: 0,
            completedSetsCount: 0,
            totalPrescribedSetsCount: 0,
            completedExercisesCount: 0,
            totalPrescribedExercisesCount: 0,
            lastCompletedDate: 'Awaiting first session',
            averageAccuracy: 0,
            complianceRate: 0,
            weekRange: 'Current Week',
            totalDurationMins: 0,
            totalEnergyKcal: 0,
            exercisesDone: [],
            prescribedExercises,
            sessions: [],
          });
        }
      }

      // Group by distinct weekly plans/routines gone through
      const plansMap = new Map<string, {
        planName: string;
        programName?: string;
        scheduledDay: string;
        sessionsCount: number;
        dates: string[];
        lastCompletedDate: string;
        accuracies: number[];
        complianceRates: number[];
        exercisesMap: Map<string, { sets: number; reps: number; accuracies: number[] }>;
        prescribedList: string[];
      }>();

      // Pre-seed all prescribed routine days from athlete's program into plansMap
      if (athleteInfo && athleteInfo.days.length > 0) {
        for (const d of athleteInfo.days) {
          const key = d.name.toLowerCase().trim();
          plansMap.set(key, {
            planName: d.name,
            programName,
            scheduledDay: `${d.day} Split`,
            sessionsCount: 0,
            dates: [],
            lastCompletedDate: 'Awaiting first session',
            accuracies: [],
            complianceRates: [],
            exercisesMap: new Map(),
            prescribedList: (d.exercises || []).map((e: any) => e.name),
          });
        }
      }

      // Aggregate exercise mastery across all sessions
      const exerciseMap = new Map<string, { totalSets: number; totalReps: number; accuracies: number[] }>();

      for (const s of sessions) {
        // Find matched scheduled day for day-by-day mapping
        let targetDayKey = '';
        if (athleteInfo && athleteInfo.days.length > 0) {
          const matchedDay = athleteInfo.days.find(
            (d) =>
              (s.workoutPlanId && s.workoutPlanId === d.id) ||
              (s.scheduledDay && d.day.toLowerCase() === s.scheduledDay.toLowerCase()) ||
              (s.completedAt && ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(s.completedAt).getDay()] === d.day.toLowerCase()) ||
              (d.name && (s.plan || s.workout || '').toLowerCase().includes(d.name.toLowerCase()))
          );
          if (matchedDay) {
            targetDayKey = (matchedDay.day || '').toLowerCase().trim();
          }
        }

        if (!targetDayKey) {
          let dayName = s.scheduledDay ? s.scheduledDay.trim() : '';
          if (!dayName && s.completedAt) {
            dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
              new Date(s.completedAt).getDay()
            ];
          }
          if (!dayName) dayName = 'Monday';
          targetDayKey = dayName.toLowerCase().trim();
        }

        const formattedDayName = targetDayKey.charAt(0).toUpperCase() + targetDayKey.slice(1).toLowerCase();

        if (!daysMap.has(targetDayKey)) {
          daysMap.set(targetDayKey, {
            day: formattedDayName,
            dayIndex: DAY_ORDER[targetDayKey] ?? 8,
            planName: s.plan || s.workout || `${formattedDayName} Freestyle Routine`,
            programName,
            isScheduled: false,
            sessionsCount: 0,
            completedSetsCount: 0,
            totalPrescribedSetsCount: 0,
            completedExercisesCount: 0,
            totalPrescribedExercisesCount: 0,
            lastCompletedDate: s.date || 'Awaiting first session',
            averageAccuracy: 0,
            complianceRate: 0,
            weekRange: 'Current Week',
            totalDurationMins: 0,
            totalEnergyKcal: 0,
            exercisesDone: [],
            prescribedExercises: (s.prescribedExercises || []).map((e) => ({
              name: e.name,
              sets: e.sets,
              reps: e.reps,
              targetWeight: e.targetWeight,
              executed: false,
            })),
            sessions: [],
          });
        }

        const dayObj = daysMap.get(targetDayKey)!;

        let planKey = '';
        if (athleteInfo && athleteInfo.days.length > 0) {
          const matchedDay = athleteInfo.days.find(
            (d) =>
              (s.workoutPlanId && s.workoutPlanId === d.id) ||
              (s.scheduledDay && d.day.toLowerCase() === s.scheduledDay.toLowerCase()) ||
              (d.name && (s.plan || s.workout || '').toLowerCase().includes(d.name.toLowerCase()))
          );
          if (matchedDay) {
            planKey = matchedDay.name.toLowerCase().trim();
          }
        }

        if (!planKey) {
          planKey = (s.plan || s.workout || `${s.scheduledDay || 'General'} Workout`).toLowerCase().trim();
        }

        if (!plansMap.has(planKey)) {
          plansMap.set(planKey, {
            planName: s.plan || s.workout || `${s.scheduledDay || 'General'} Routine`,
            programName,
            scheduledDay: s.scheduledDay ? `${s.scheduledDay} Split` : 'Freestyle Split',
            sessionsCount: 0,
            dates: [],
            lastCompletedDate: s.date,
            accuracies: [],
            complianceRates: [],
            exercisesMap: new Map(),
            prescribedList: (s.prescribedExercises || []).map((e) => e.name),
          });
        }

        const pData = plansMap.get(planKey)!;
        pData.sessionsCount += 1;
        pData.accuracies.push(s.accuracy);
        pData.complianceRates.push(s.complianceRate);
        if (s.date) {
          pData.dates.push(s.date);
          pData.lastCompletedDate = s.date;
        }

        const performedEx: ExerciseTelemetry[] =
          s.exercises && s.exercises.length > 0 ? s.exercises : [];

        if (dayObj.prescribedExercises.length === 0 && s.prescribedExercises && s.prescribedExercises.length > 0) {
          dayObj.prescribedExercises = s.prescribedExercises.map((e) => ({
            name: e.name,
            sets: e.sets,
            reps: e.reps,
            targetWeight: e.targetWeight,
            executed: false,
          }));
        }

        // Add to day's sessions list
        dayObj.sessions.push({
          id: s.id,
          date: s.date || (s.completedAt ? s.completedAt.split('T')[0] : ''),
          accuracy: s.accuracy || 85,
          durationMins: s.durationMins || 0,
          durationSecs: s.durationSecs || (s.durationMins || 0) * 60,
          energyKcal: s.energyKcal || 0,
          workoutTitle: s.workout || dayObj.planName,
          rawSession: s,
          exercises: performedEx,
        });

        for (const ex of performedEx) {
          const exName = ex.exerciseName;

          if (!pData.exercisesMap.has(exName)) {
            pData.exercisesMap.set(exName, { sets: 0, reps: 0, accuracies: [] });
          }
          const pEx = pData.exercisesMap.get(exName)!;
          pEx.sets += 1;
          pEx.reps += ex.repsCompleted || 10;
          pEx.accuracies.push(ex.accuracyScore);

          if (!exerciseMap.has(exName)) {
            exerciseMap.set(exName, { totalSets: 0, totalReps: 0, accuracies: [] });
          }
          const gEx = exerciseMap.get(exName)!;
          gEx.totalSets += 1;
          gEx.totalReps += ex.repsCompleted || 10;
          gEx.accuracies.push(ex.accuracyScore);
        }
      }

      // Finalize Day-by-Day performance objects
      const daysPerformance: AthleteDayPerformance[] = Array.from(daysMap.values()).map((d) => {
        const sList = d.sessions;
        d.sessionsCount = sList.length;

        if (sList.length > 0) {
          d.averageAccuracy = Math.round(sList.reduce((acc, s) => acc + s.accuracy, 0) / sList.length);
          d.totalDurationSecs = sList.reduce((acc, s) => acc + (s.durationSecs || s.durationMins * 60), 0);
          d.totalDurationMins = Math.round(d.totalDurationSecs / 60);
          d.totalEnergyKcal = sList.reduce((acc, s) => acc + s.energyKcal, 0);

          const dates = sList.map((s) => s.date).filter(Boolean);
          if (dates.length > 0) {
            d.lastCompletedDate = dates[dates.length - 1];
            d.weekRange = getWeekRange(dates);
          }

          const exMap = new Map<string, { sets: number; reps: number; accuracies: number[]; totalDurationSecs: number; lastDate?: string }>();
          for (const sess of sList) {
            for (const ex of sess.exercises) {
              if (!exMap.has(ex.exerciseName)) {
                exMap.set(ex.exerciseName, { sets: 0, reps: 0, accuracies: [], totalDurationSecs: 0, lastDate: sess.date });
              }
              const val = exMap.get(ex.exerciseName)!;
              val.sets += 1;
              val.reps += ex.repsCompleted || 10;
              val.accuracies.push(ex.accuracyScore);
              if (typeof ex.durationSecs === 'number' && ex.durationSecs > 0) {
                val.totalDurationSecs += ex.durationSecs;
              }
              if (sess.date) val.lastDate = sess.date;
            }
          }

          d.exercisesDone = Array.from(exMap.entries()).map(([name, val]) => {
            const matchedPex = d.prescribedExercises.find(
              (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
            );
            const targetSets = matchedPex?.sets || null;
            const targetReps = matchedPex?.reps || null;
            const targetTotalReps = targetSets && targetReps ? targetSets * targetReps : null;

            const cappedSets = targetSets ? Math.min(val.sets, targetSets) : val.sets;
            const cappedReps = targetTotalReps ? Math.min(val.reps, targetTotalReps) : val.reps;
            const isTargetReached = targetSets ? val.sets >= targetSets : true;

            const burn = estimateCompletedBurn(name, cappedSets, targetSets, targetReps);
            const duration = estimateCompletedDuration(name, cappedSets, targetSets, targetReps);
            const completedDurationSeconds = val.totalDurationSecs > 0 ? val.totalDurationSecs : duration.completedSeconds;
            const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

            return {
              name,
              sets: cappedSets,
              reps: cappedReps,
              isTargetReached,
              avgAccuracy: Math.round(val.accuracies.reduce((a, b) => a + b, 0) / val.accuracies.length),
              lastPerformedDate: val.lastDate,
              completedKcal: burn.completedKcal,
              totalPrescribedKcal: burn.totalPrescribedKcal,
              completedDurationMinutes,
              completedDurationSeconds,
              totalPrescribedDurationMinutes: duration.totalPrescribedMinutes,
            };
          });

          for (const pex of d.prescribedExercises) {
            const matchedDone = d.exercisesDone.find(
              (e) => e.name.trim().toLowerCase() === pex.name.trim().toLowerCase()
            );
            const targetSets = pex.sets || 3;
            const targetReps = pex.reps || 12;
            const setsDone = matchedDone ? matchedDone.sets : 0;

            pex.setsCompleted = setsDone;
            pex.isFullyCompleted = setsDone >= targetSets && targetSets > 0;
            pex.executed = setsDone > 0;

            const burn = estimateCompletedBurn(
              pex.name,
              setsDone,
              targetSets,
              targetReps
            );
            const duration = estimateCompletedDuration(
              pex.name,
              setsDone,
              targetSets,
              targetReps
            );
            const matchedActualSeconds = matchedDone?.completedDurationSeconds;
            const completedDurationSeconds = (typeof matchedActualSeconds === 'number' && matchedActualSeconds > 0)
              ? matchedActualSeconds
              : (duration.completedSeconds || 0);
            const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

            pex.completedKcal = burn.completedKcal;
            pex.totalPrescribedKcal = burn.totalPrescribedKcal;
            pex.completedDurationMinutes = completedDurationMinutes;
            pex.completedDurationSeconds = completedDurationSeconds;
            pex.totalPrescribedDurationMinutes = duration.totalPrescribedMinutes;
          }

          // Exact completed burn sum across exercises executed on this day
          const dayCalculatedKcal = d.exercisesDone.reduce((acc, ex) => acc + (ex.completedKcal || 0), 0);
          if (dayCalculatedKcal > 0) {
            d.totalEnergyKcal = dayCalculatedKcal;
          }

          // Exact completed duration sum across exercises executed on this day
          const dayCalculatedDurationSecs = d.exercisesDone.reduce(
            (acc, ex) => acc + (ex.completedDurationSeconds || (ex.completedDurationMinutes || 0) * 60),
            0
          );
          if (dayCalculatedDurationSecs > 0) {
            d.totalDurationMins = Math.round(dayCalculatedDurationSecs / 60);
            d.totalDurationSecs = dayCalculatedDurationSecs;
          }

          if (d.exercisesDone.length > 0) {
            d.completedSetsCount = d.exercisesDone.reduce((acc, ex) => acc + (ex.sets || 0), 0);
            d.totalPrescribedSetsCount = d.exercisesDone.reduce((acc, ex) => {
              const matchedPex = d.prescribedExercises.find(
                (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
              );
              return acc + (matchedPex?.sets || 3);
            }, 0);
            d.totalPrescribedExercisesCount = d.exercisesDone.length;
            d.completedExercisesCount = d.exercisesDone.filter((ex) => {
              const matchedPex = d.prescribedExercises.find(
                (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
              );
              const target = matchedPex?.sets || 3;
              return ex.sets >= target;
            }).length;
          } else {
            d.completedSetsCount = 0;
            d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
            d.completedExercisesCount = 0;
            d.totalPrescribedExercisesCount = d.prescribedExercises.length;
          }

          const executedCount = d.prescribedExercises.filter((p) => p.executed).length;
          d.complianceRate =
            d.prescribedExercises.length > 0
              ? Math.round((executedCount / d.prescribedExercises.length) * 100)
              : 100;
        } else {
          d.totalDurationMins = 0;
          d.totalEnergyKcal = 0;
          d.completedSetsCount = 0;
          d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
          d.completedExercisesCount = 0;
          d.totalPrescribedExercisesCount = d.prescribedExercises.length;
          for (const pex of d.prescribedExercises) {
            pex.executed = false;
            pex.isFullyCompleted = false;
            pex.setsCompleted = 0;
            pex.completedKcal = 0;
            pex.totalPrescribedKcal = estimateCompletedBurn(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedKcal;
            pex.completedDurationMinutes = 0;
            pex.completedDurationSeconds = 0;
            pex.totalPrescribedDurationMinutes = estimateCompletedDuration(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedMinutes;
          }
        }

        return d;
      });

      daysPerformance.sort((a, b) => {
        if (a.isScheduled && !b.isScheduled) return -1;
        if (!a.isScheduled && b.isScheduled) return 1;
        return a.dayIndex - b.dayIndex;
      });

      // Format plans gone through
      const plansGoneThrough = Array.from(plansMap.values()).map((p) => {
        const pAvgAcc = p.accuracies.length > 0 ? Math.round(p.accuracies.reduce((a, b) => a + b, 0) / p.accuracies.length) : 0;
        const pAvgComp = p.complianceRates.length > 0 ? Math.round(p.complianceRates.reduce((a, b) => a + b, 0) / p.complianceRates.length) : 0;

        const exercisesDone = Array.from(p.exercisesMap.entries()).map(([name, data]) => ({
          name,
          sets: data.sets,
          reps: data.reps,
          avgAccuracy: Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length),
        }));

        const prescribedList = p.prescribedList?.length > 0 ? p.prescribedList : [];

        const executedNames = new Set(exercisesDone.map((e) => e.name.toLowerCase()));
        const unperformedPrescribed = prescribedList.filter((name) => !executedNames.has(name.toLowerCase()));
        const weekRange = p.dates.length > 0 ? getWeekRange(p.dates) : 'Current Week';

        return {
          planName: p.planName,
          programName: p.programName || programName,
          scheduledDay: p.scheduledDay,
          weekRange,
          sessionsCount: p.sessionsCount,
          lastCompletedDate: p.lastCompletedDate,
          averageAccuracy: pAvgAcc,
          complianceRate: pAvgComp,
          exercisesDone,
          unperformedPrescribed,
        };
      });

      // Format exercise mastery
      const exerciseMastery = Array.from(exerciseMap.entries()).map(([name, data]) => {
        const exAvgAcc = Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length);
        const status: 'Mastered' | 'Proficient' | 'Needs Focus' =
          exAvgAcc >= 90 ? 'Mastered' : exAvgAcc >= 75 ? 'Proficient' : 'Needs Focus';

        const suggestedProgression = getMovementProgressionCue(name, status);

        return {
          name,
          totalSets: data.totalSets,
          totalReps: data.totalReps,
          avgAccuracy: exAvgAcc,
          status,
          suggestedProgression,
        };
      });

      // Group sessions into weekly buckets based on their actual completed dates
      const currentWeekBounds = getWeekBounds(new Date());
      const weekGroupsMap = new Map<
        string,
        {
          weekKey: string;
          startMonday: Date;
          endSunday: Date;
          weekLabel: string;
          sessions: ActivityRow[];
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
      }

      // Sort weeks descending (most recent first)
      const sortedWeekGroups = Array.from(weekGroupsMap.values()).sort(
        (a, b) => b.startMonday.getTime() - a.startMonday.getTime()
      );

      // Only retain the CURRENT ACTIVE WEEK for all users (delete other historical weekly plans)
      const activeWeekGroups = sortedWeekGroups.filter(
        (wGroup) => wGroup.weekKey === currentWeekBounds.weekKey
      );

      // Build a WeeklyProgramCard ONLY for the active week
      const weeklyCards: WeeklyProgramCard[] = activeWeekGroups.map((wGroup) => {
        const weekDaysMap = new Map<string, AthleteDayPerformance>();

        // Pre-seed scheduled days from athlete's program ONLY for the current active week
        const isCurrentWeek = wGroup.weekKey === currentWeekBounds.weekKey;
        if (isCurrentWeek && athleteInfo && athleteInfo.days.length > 0) {
          for (const d of athleteInfo.days) {
            const dayName = d.day.charAt(0).toUpperCase() + d.day.slice(1).toLowerCase();
            const prescribedExercises =
              d.exercises && d.exercises.length > 0
                ? d.exercises.map((e: any) => ({
                  name: e.name || e.exerciseName,
                  sets: e.sets || 3,
                  reps: e.reps || 10,
                  targetWeight: e.targetWeight || null,
                  executed: false,
                }))
                : [];

            weekDaysMap.set(dayName.toLowerCase(), {
              day: dayName,
              dayIndex: DAY_ORDER[dayName.toLowerCase()] ?? 8,
              planName: d.name,
              programName,
              isScheduled: true,
              sessionsCount: 0,
              completedSetsCount: 0,
              totalPrescribedSetsCount: 0,
              completedExercisesCount: 0,
              totalPrescribedExercisesCount: 0,
              lastCompletedDate: 'Awaiting first session',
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

        // Add sessions performed in THIS specific week
        for (const s of wGroup.sessions) {
          let targetDayKey = '';
          if (athleteInfo && athleteInfo.days.length > 0) {
            const matchedDay = athleteInfo.days.find(
              (d) =>
                (s.workoutPlanId && s.workoutPlanId === d.id) ||
                (s.scheduledDay && d.day.toLowerCase() === s.scheduledDay.toLowerCase()) ||
                (s.completedAt && ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(s.completedAt).getDay()] === d.day.toLowerCase()) ||
                (d.name && (s.plan || s.workout || '').toLowerCase().includes(d.name.toLowerCase()))
            );
            if (matchedDay) {
              targetDayKey = (matchedDay.day || '').toLowerCase().trim();
            }
          }

          if (!targetDayKey) {
            let dayName = s.scheduledDay ? s.scheduledDay.trim() : '';
            if (!dayName && s.completedAt) {
              dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
                new Date(s.completedAt).getDay()
              ];
            }
            if (!dayName) dayName = 'Monday';
            targetDayKey = dayName.toLowerCase().trim();
          }

          const formattedDayName = targetDayKey.charAt(0).toUpperCase() + targetDayKey.slice(1).toLowerCase();

          if (!weekDaysMap.has(targetDayKey)) {
            weekDaysMap.set(targetDayKey, {
              day: formattedDayName,
              dayIndex: DAY_ORDER[targetDayKey] ?? 8,
              planName: s.plan || s.workout || `${formattedDayName} Freestyle Routine`,
              programName,
              isScheduled: false,
              sessionsCount: 0,
              completedSetsCount: 0,
              totalPrescribedSetsCount: 0,
              completedExercisesCount: 0,
              totalPrescribedExercisesCount: 0,
              lastCompletedDate: s.date || 'Awaiting first session',
              averageAccuracy: 0,
              complianceRate: 0,
              weekRange: wGroup.weekLabel,
              totalDurationMins: 0,
              totalEnergyKcal: 0,
              exercisesDone: [],
              prescribedExercises: (s.prescribedExercises || []).map((e) => ({
                name: e.name,
                sets: e.sets,
                reps: e.reps,
                targetWeight: e.targetWeight,
                executed: false,
              })),
              sessions: [],
            });
          }

          const dayObj = weekDaysMap.get(targetDayKey)!;

          const performedEx: ExerciseTelemetry[] =
            s.exercises && s.exercises.length > 0 ? s.exercises : [];

          if (dayObj.prescribedExercises.length === 0 && s.prescribedExercises && s.prescribedExercises.length > 0) {
            dayObj.prescribedExercises = s.prescribedExercises.map((e) => ({
              name: e.name,
              sets: e.sets,
              reps: e.reps,
              targetWeight: e.targetWeight,
              executed: false,
            }));
          }

          dayObj.sessions.push({
            id: s.id,
            date: s.date || (s.completedAt ? s.completedAt.split('T')[0] : ''),
            accuracy: s.accuracy || 85,
            durationMins: s.durationMins || 0,
            durationSecs: s.durationSecs || (s.durationMins || 0) * 60,
            energyKcal: s.energyKcal || 0,
            workoutTitle: s.workout || dayObj.planName,
            rawSession: s,
            exercises: performedEx,
          });
        }

        // Finalize Day-by-Day performance objects for THIS week
        const weekDaysPerformance: AthleteDayPerformance[] = Array.from(weekDaysMap.values()).map((d) => {
          const sList = d.sessions;
          d.sessionsCount = sList.length;

          if (sList.length > 0) {
            d.averageAccuracy = Math.round(sList.reduce((acc, s) => acc + s.accuracy, 0) / sList.length);
            d.totalDurationSecs = sList.reduce((acc, s) => acc + (s.durationSecs || s.durationMins * 60), 0);
            d.totalDurationMins = Math.round(d.totalDurationSecs / 60);
            d.totalEnergyKcal = sList.reduce((acc, s) => acc + s.energyKcal, 0);

            const dates = sList.map((s) => s.date).filter(Boolean);
            if (dates.length > 0) {
              d.lastCompletedDate = dates[dates.length - 1];
            }

            const exMap = new Map<string, { sets: number; reps: number; accuracies: number[]; totalDurationSecs: number; lastDate?: string }>();
            for (const sess of sList) {
              for (const ex of sess.exercises) {
                if (!exMap.has(ex.exerciseName)) {
                  exMap.set(ex.exerciseName, { sets: 0, reps: 0, accuracies: [], totalDurationSecs: 0, lastDate: sess.date });
                }
                const val = exMap.get(ex.exerciseName)!;
                val.sets += 1;
                val.reps += ex.repsCompleted || 10;
                val.accuracies.push(ex.accuracyScore);
                if (typeof ex.durationSecs === 'number' && ex.durationSecs > 0) {
                  val.totalDurationSecs += ex.durationSecs;
                }
                if (sess.date) val.lastDate = sess.date;
              }
            }

            d.exercisesDone = Array.from(exMap.entries()).map(([name, val]) => {
              const matchedPex = d.prescribedExercises.find(
                (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
              );
              const targetSets = matchedPex?.sets || null;
              const targetReps = matchedPex?.reps || null;
              const targetTotalReps = targetSets && targetReps ? targetSets * targetReps : null;

              const cappedSets = targetSets ? Math.min(val.sets, targetSets) : val.sets;
              const cappedReps = targetTotalReps ? Math.min(val.reps, targetTotalReps) : val.reps;
              const isTargetReached = targetSets ? val.sets >= targetSets : true;

              const burn = estimateCompletedBurn(name, cappedSets, targetSets, targetReps);
              const duration = estimateCompletedDuration(name, cappedSets, targetSets, targetReps);
              const completedDurationSeconds = val.totalDurationSecs > 0 ? val.totalDurationSecs : duration.completedSeconds;
              const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

              return {
                name,
                sets: cappedSets,
                reps: cappedReps,
                isTargetReached,
                avgAccuracy: Math.round(val.accuracies.reduce((a, b) => a + b, 0) / val.accuracies.length),
                lastPerformedDate: val.lastDate,
                completedKcal: burn.completedKcal,
                totalPrescribedKcal: burn.totalPrescribedKcal,
                completedDurationMinutes,
                completedDurationSeconds,
                totalPrescribedDurationMinutes: duration.totalPrescribedMinutes,
              };
            });

            for (const pex of d.prescribedExercises) {
              const matchedDone = d.exercisesDone.find(
                (e) => e.name.trim().toLowerCase() === pex.name.trim().toLowerCase()
              );
              const targetSets = pex.sets || 3;
              const targetReps = pex.reps || 12;
              const setsDone = matchedDone ? matchedDone.sets : 0;

              pex.setsCompleted = setsDone;
              pex.isFullyCompleted = setsDone >= targetSets && targetSets > 0;
              pex.executed = setsDone > 0;

              const burn = estimateCompletedBurn(
                pex.name,
                setsDone,
                targetSets,
                targetReps
              );
              const duration = estimateCompletedDuration(
                pex.name,
                setsDone,
                targetSets,
                targetReps
              );
              const matchedActualSeconds = matchedDone?.completedDurationSeconds;
              const completedDurationSeconds = (typeof matchedActualSeconds === 'number' && matchedActualSeconds > 0)
                ? matchedActualSeconds
                : (duration.completedSeconds || 0);
              const completedDurationMinutes = Math.max(completedDurationSeconds > 0 ? 1 : 0, Math.round(completedDurationSeconds / 60));

              pex.completedKcal = burn.completedKcal;
              pex.totalPrescribedKcal = burn.totalPrescribedKcal;
              pex.completedDurationMinutes = completedDurationMinutes;
              pex.completedDurationSeconds = completedDurationSeconds;
              pex.totalPrescribedDurationMinutes = duration.totalPrescribedMinutes;
            }

            // Exact completed burn sum across exercises executed on this day
            const dayCalculatedKcal = d.exercisesDone.reduce((acc, ex) => acc + (ex.completedKcal || 0), 0);
            if (dayCalculatedKcal > 0) {
              d.totalEnergyKcal = dayCalculatedKcal;
            }

            // Exact completed duration sum across exercises executed on this day
            const dayCalculatedDurationSecs = d.exercisesDone.reduce(
              (acc, ex) => acc + (ex.completedDurationSeconds || (ex.completedDurationMinutes || 0) * 60),
              0
            );
            if (dayCalculatedDurationSecs > 0) {
              d.totalDurationMins = Math.round(dayCalculatedDurationSecs / 60);
              d.totalDurationSecs = dayCalculatedDurationSecs;
            }

            if (d.exercisesDone.length > 0) {
              d.completedSetsCount = d.exercisesDone.reduce((acc, ex) => acc + (ex.sets || 0), 0);
              d.totalPrescribedSetsCount = d.exercisesDone.reduce((acc, ex) => {
                const matchedPex = d.prescribedExercises.find(
                  (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
                );
                return acc + (matchedPex?.sets || 3);
              }, 0);
              d.totalPrescribedExercisesCount = d.exercisesDone.length;
              d.completedExercisesCount = d.exercisesDone.filter((ex) => {
                const matchedPex = d.prescribedExercises.find(
                  (p) => p.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
                );
                const target = matchedPex?.sets || 3;
                return ex.sets >= target;
              }).length;
            } else {
              d.completedSetsCount = 0;
              d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
              d.completedExercisesCount = 0;
              d.totalPrescribedExercisesCount = d.prescribedExercises.length;
            }

            const executedCount = d.prescribedExercises.filter((p) => p.executed).length;
            d.complianceRate =
              d.prescribedExercises.length > 0
                ? Math.round((executedCount / d.prescribedExercises.length) * 100)
                : 100;
          } else {
            d.totalDurationMins = 0;
            d.totalEnergyKcal = 0;
            d.completedSetsCount = 0;
            d.totalPrescribedSetsCount = d.prescribedExercises.reduce((acc, p) => acc + (p.sets || 3), 0);
            d.completedExercisesCount = 0;
            d.totalPrescribedExercisesCount = d.prescribedExercises.length;
            for (const pex of d.prescribedExercises) {
              pex.executed = false;
              pex.isFullyCompleted = false;
              pex.setsCompleted = 0;
              pex.completedKcal = 0;
              pex.totalPrescribedKcal = estimateCompletedBurn(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedKcal;
              pex.completedDurationMinutes = 0;
              pex.completedDurationSeconds = 0;
              pex.totalPrescribedDurationMinutes = estimateCompletedDuration(pex.name, 0, pex.sets || 3, pex.reps || 12).totalPrescribedMinutes;
            }
          }

          return d;
        });

        weekDaysPerformance.sort((a, b) => {
          if (a.isScheduled && !b.isScheduled) return -1;
          if (!a.isScheduled && b.isScheduled) return 1;
          return a.dayIndex - b.dayIndex;
        });

        const weekSessions = wGroup.sessions;
        const weekAvgAccuracy = weekSessions.length > 0
          ? Math.round(weekSessions.reduce((acc, s) => acc + s.accuracy, 0) / weekSessions.length)
          : 0;
        const weekDurationSecs = weekDaysPerformance.reduce((acc, d) => acc + (d.totalDurationSecs || d.totalDurationMins * 60), 0);
        const weekDurationMins = Math.round(weekDurationSecs / 60);
        const weekEnergyKcal = weekDaysPerformance.reduce((acc, d) => acc + d.totalEnergyKcal, 0);

        const activeDays = weekDaysPerformance.filter((d) => d.sessionsCount > 0);
        const weekCompletedSets = activeDays.reduce((acc, d) => acc + (d.completedSetsCount || 0), 0);
        const weekPrescribedSets = activeDays.length > 0
          ? activeDays.reduce((acc, d) => acc + (d.totalPrescribedSetsCount || 0), 0)
          : weekDaysPerformance.reduce((acc, d) => acc + (d.totalPrescribedSetsCount || 0), 0);

        const weekCompletedExercises = activeDays.reduce((acc, d) => acc + (d.completedExercisesCount || 0), 0);
        const weekPrescribedExercises = activeDays.length > 0
          ? activeDays.reduce((acc, d) => acc + (d.totalPrescribedExercisesCount || 0), 0)
          : weekDaysPerformance.reduce((acc, d) => acc + (d.totalPrescribedExercisesCount || 0), 0);

        return {
          id: `weekly-${athleteName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${wGroup.weekKey}`,
          name: programName,
          athleteName,
          goal: first.goal || 'Strength & Conditioning',
          fitnessLevel: first.fitnessLevel || 'Intermediate',
          weekRange: wGroup.weekLabel,
          status: isCurrentWeek ? ('Active' as const) : ('Completed' as const),
          totalDays: weekDaysPerformance.length,
          scheduledCount: weekDaysPerformance.filter((d) => d.isScheduled).length,
          activeSessionsCount: weekSessions.length,
          totalCompletedSets: weekCompletedSets,
          totalPrescribedSets: weekPrescribedSets,
          totalCompletedExercises: weekCompletedExercises,
          totalPrescribedExercises: weekPrescribedExercises,
          averageAccuracy: weekAvgAccuracy,
          totalDurationMins: weekDurationMins,
          totalDurationSecs: weekDurationSecs,
          totalEnergyKcal: weekEnergyKcal,
          days: weekDaysPerformance,
        };
      });

      // Cumulative lifetime metrics strictly summing across all weekly training program cards
      const totalCompletedSets = weeklyCards.reduce((acc, w) => acc + (w.totalCompletedSets || 0), 0);
      const totalPrescribedSets = weeklyCards.reduce((acc, w) => acc + (w.totalPrescribedSets || 0), 0);
      const totalCompletedExercises = weeklyCards.reduce((acc, w) => acc + (w.totalCompletedExercises || 0), 0);
      const totalPrescribedExercises = weeklyCards.reduce((acc, w) => acc + (w.totalPrescribedExercises || 0), 0);
      const lifetimeCalculatedKcal = weeklyCards.reduce((acc, w) => acc + (w.totalEnergyKcal || 0), 0);
      const lifetimeCalculatedDurationSecs = weeklyCards.reduce((acc, w) => acc + (w.totalDurationSecs || (w.totalDurationMins || 0) * 60), 0);
      const lifetimeCalculatedDurationMins = Math.round(lifetimeCalculatedDurationSecs / 60);

      summaries.push({
        athleteName,
        email: first.email,
        customerId: first.customerId,
        fitnessLevel: first.fitnessLevel || 'Intermediate',
        goal: first.goal || 'Strength & Conditioning',
        programName,
        totalSessions,
        totalCompletedSets,
        totalPrescribedSets,
        totalCompletedExercises,
        totalPrescribedExercises,
        averageAccuracy: avgAccuracy,
        totalDurationMins: lifetimeCalculatedDurationMins > 0 ? lifetimeCalculatedDurationMins : totalDurationMins,
        totalDurationSecs: lifetimeCalculatedDurationSecs > 0 ? lifetimeCalculatedDurationSecs : totalDurationSecs,
        totalEnergyKcal: lifetimeCalculatedKcal > 0 ? lifetimeCalculatedKcal : totalEnergyKcal,
        daysPerformance,
        weeklyCards,
        plansGoneThrough,
        exerciseMastery,
      });
    }

    return summaries.sort((a, b) => b.totalSessions - a.totalSessions);
  }, [rows, programsData]);

  // Selected Athlete Progress Object
  const selectedAthlete = useMemo(() => {
    return (
      athleteSummaries.find((a) => a.athleteName === selectedAthleteName) ||
      athleteSummaries[0] ||
      null
    );
  }, [athleteSummaries, selectedAthleteName]);

  // Auto-expand first week with sessions
  useEffect(() => {
    if (selectedAthlete && selectedAthlete.weeklyCards.length > 0 && !expandedWeeklyCardId) {
      const activeCard = selectedAthlete.weeklyCards.find((c) => c.activeSessionsCount > 0) || selectedAthlete.weeklyCards[0];
      if (activeCard) {
        setExpandedWeeklyCardId(activeCard.id);
      }
    }
  }, [selectedAthlete, expandedWeeklyCardId]);


  // Filtered Sessions for Stream Mode
  const filteredStream = useMemo(() => {
    return rows.filter((row) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        row.user.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.workout.toLowerCase().includes(q) ||
        row.plan.toLowerCase().includes(q) ||
        (row.scheduledDay || '').toLowerCase().includes(q) ||
        (row.exercises || []).some((e) => e.exerciseName.toLowerCase().includes(q));

      const matchDay =
        filterDay === 'All' ||
        (filterDay === 'Unscheduled' && !row.scheduledDay) ||
        (row.scheduledDay && row.scheduledDay.toLowerCase() === filterDay.toLowerCase());

      const matchAccuracy =
        filterAccuracy === 'All' ||
        (filterAccuracy === 'high' && row.accuracy >= 90) ||
        (filterAccuracy === 'good' && row.accuracy >= 75 && row.accuracy < 90) ||
        (filterAccuracy === 'low' && row.accuracy < 75);

      const matchDate = !filterDate || row.rawDate === filterDate || row.date === filterDate;

      return matchSearch && matchDay && matchAccuracy && matchDate;
    });
  }, [rows, search, filterDay, filterAccuracy, filterDate]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              Athlete Performance
            </h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {rows.length} Sessions Logged Across {athleteSummaries.length} Athletes
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Track all weekly plans an athlete has gone through, exercises completed with form precision, sets executed, and AI progression suggestions.
          </p>
        </div>

        {/* View Mode Tabs */}
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 bg-zinc-100 rounded-2xl border border-zinc-200/80">
            <button
              onClick={() => setActiveTab('progress')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                activeTab === 'progress'
                  ? 'bg-white text-[#8B0000] shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              )}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Athlete Program Journeys & AI Insights
            </button>
            <button
              onClick={() => setActiveTab('stream')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                activeTab === 'stream'
                  ? 'bg-white text-[#8B0000] shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              )}
            >
              <ActivityIcon className="w-3.5 h-3.5" />
              Raw Session Stream ({rows.length})
            </button>
          </div>

          <button
            onClick={fetchActivity}
            disabled={loading}
            className="flex items-center justify-center p-2.5 text-zinc-600 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
            title="Refresh logs"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-3">
            {error.includes('expired') || error.includes('unauthorized') ? (
              <button onClick={handleRelogin} className="font-semibold underline text-red-700 hover:text-red-900 cursor-pointer">
                Log In Again
              </button>
            ) : null}
            <button onClick={fetchActivity} className="font-semibold underline text-red-600 cursor-pointer">
              Retry
            </button>
          </div>
        </div>
      )}

      {/* ── TAB 1: ATHLETE PROGRAM PROGRESS & AI SUGGESTIONS ── */}
      {activeTab === 'progress' && (
        <div className="space-y-6">
          {/* Athlete Selector Strip */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Select Athlete to View Full Journey & Suggestions
              </span>
              <span className="text-xs text-zinc-500 font-medium font-mono">
                {athleteSummaries.length} Athletes with logged history
              </span>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {athleteSummaries.map((a) => {
                const isSelected = selectedAthlete?.athleteName === a.athleteName;
                const initials = a.athleteName
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((n) => n.charAt(0))
                  .slice(0, 2)
                  .join('')
                  .toUpperCase() || 'A';

                return (
                  <button
                    key={a.athleteName}
                    onClick={() => setSelectedAthleteName(a.athleteName)}
                    className={cn(
                      'flex items-center gap-3 px-4 py-2.5 rounded-2xl border text-left transition-all cursor-pointer flex-shrink-0',
                      isSelected
                        ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-md scale-102'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-800 border-zinc-200'
                    )}
                  >
                    <div
                      className={cn(
                        'w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center flex-shrink-0',
                        isSelected ? 'bg-white text-[#8B0000]' : 'bg-[#8B0000] text-white'
                      )}
                    >
                      {initials}
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight line-clamp-1">{a.athleteName}</p>
                      <p
                        className={cn(
                          'text-[10px] font-mono mt-0.5 truncate max-w-[150px]',
                          isSelected ? 'text-rose-100' : 'text-zinc-400'
                        )}
                        title={a.programName}
                      >
                        {a.programName || `${a.totalCompletedSets}/${a.totalPrescribedSets} Sets`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedAthlete ? (
            <div className="space-y-6">
              {/* Selected Athlete Executive Header & Weekly Program Banner */}
              <div className="bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 rounded-3xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 border border-zinc-700/60">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#8B0000] text-white text-[10px] font-black uppercase tracking-wider">
                      ATHLETE PROFILE
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-300 text-[10px] font-bold">
                      {selectedAthlete.fitnessLevel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-zinc-300 text-[10px] font-bold">
                      Goal: {selectedAthlete.goal}
                    </span>
                  </div>
                  <h2 className="text-xl font-black tracking-tight">{selectedAthlete.athleteName}</h2>
                  <p className="text-xs text-zinc-400 font-mono">{selectedAthlete.email}</p>
                </div>

                <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3 flex items-center gap-3 backdrop-blur-sm">
                  <div className="w-10 h-10 rounded-xl bg-[#8B0000] flex items-center justify-center flex-shrink-0 text-white shadow-inner">
                    <Layers className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-rose-300 uppercase tracking-widest">CURRENT WEEKLY PROGRAM</p>
                    <p className="text-sm font-extrabold text-white tracking-tight">{selectedAthlete.programName}</p>
                  </div>
                </div>
              </div>

              {/* Selected Athlete Executive Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Weekly Split Days</p>
                    <Layers className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-zinc-900">
                    {selectedAthlete.daysPerformance.length} Split Days
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">
                    {selectedAthlete.daysPerformance.filter((d) => d.sessionsCount > 0).length} active workout days
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Sets Volume</p>
                    <ActivityIcon className="w-4 h-4 text-[#8B0000]" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-zinc-900">
                    {selectedAthlete.totalCompletedSets} / {selectedAthlete.totalPrescribedSets} Sets
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">
                    {selectedAthlete.totalCompletedSets} Completed Exercise Sets · {Math.max(0, selectedAthlete.totalPrescribedSets - selectedAthlete.totalCompletedSets)} Incomplete Sets ({selectedAthlete.totalSessions} Sessions Logged)
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Form Accuracy</p>
                    <Award className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-emerald-600">
                    {selectedAthlete.averageAccuracy}%
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">Lifetime camera form precision</p>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Total Volume</p>
                    <Flame className="w-4 h-4 text-rose-600" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-rose-600">
                    {selectedAthlete.totalEnergyKcal} kcal
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">
                    {formatDuration(selectedAthlete.totalDurationSecs ?? selectedAthlete.totalDurationMins * 60)} trained
                  </p>
                </div>
              </div>

              {/* ── Weekly Training Plans & Split Programs (Bundled Weekly Cards) ── */}
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-3xl border border-zinc-200/80 p-5 shadow-sm">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="font-bold text-zinc-900 text-lg">
                        Athlete Weekly Plans & Programs
                      </h3>
                      <span className="text-xs font-mono font-bold text-[#8B0000] bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200/80">
                        Active Weekly Plan
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Weekly routines bundling daily splits. Click a weekly card to show each day's routine name and workouts performed.
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-zinc-500 bg-zinc-50 px-3 py-1.5 rounded-xl border border-zinc-200/80 shrink-0">
                    Interactive Weekly Cards
                  </span>
                </div>

                {/* Grid of Weekly Cards */}
                <div className="space-y-4">
                  {selectedAthlete.weeklyCards.map((card) => {
                    const isExpanded = expandedWeeklyCardId === card.id;

                    return (
                      <div
                        key={card.id}
                        className={cn(
                          'bg-white rounded-3xl border transition-all shadow-sm overflow-hidden',
                          isExpanded
                            ? 'border-[#8B0000] ring-2 ring-[#8B0000]/15 shadow-md'
                            : 'border-zinc-200/80 hover:border-zinc-300 hover:shadow-md'
                        )}
                      >
                        {/* Weekly Card Header / Clickable Surface */}
                        <div
                          onClick={() => {
                            setExpandedWeeklyCardId((prev) => (prev === card.id ? null : card.id));
                          }}
                          className="p-5 sm:p-6 cursor-pointer space-y-4 select-none hover:bg-zinc-50/50 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-black tracking-wide">
                                  ACTIVE WEEKLY PLAN
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 text-zinc-800 text-xs font-bold border border-zinc-200">
                                  <Calendar className="w-3.5 h-3.5 text-[#8B0000]" />
                                  Week: {card.weekRange}
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Active Program
                                </span>
                              </div>

                              <h4 className="text-xl font-black text-zinc-900 tracking-tight">
                                {card.name}
                              </h4>
                              <p className="text-xs text-zinc-500">
                                {card.scheduledCount} Prescribed Days · {card.days.filter((d) => d.sessionsCount > 0).length} Days Trained · {card.totalCompletedSets} Completed Exercise Sets · {Math.max(0, card.totalPrescribedSets - card.totalCompletedSets)} Incomplete Exercise Sets · {formatDuration(card.totalDurationSecs ?? card.totalDurationMins * 60)} · {card.totalEnergyKcal} kcal
                              </p>
                            </div>

                            {/* Badges on right */}
                            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                              <span
                                className={cn(
                                  'text-xs font-extrabold px-3 py-1 rounded-xl border font-mono inline-block shadow-2xs',
                                  card.averageAccuracy >= 90
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : card.averageAccuracy >= 75
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                )}
                              >
                                {card.averageAccuracy}% Form Precision
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                                  {card.totalCompletedSets >= card.totalPrescribedSets && card.totalPrescribedSets > 0 ? '✓ ' : ''}
                                  {card.totalCompletedSets} Completed Exercise Sets
                                </span>
                                {card.totalPrescribedSets > card.totalCompletedSets && (
                                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200">
                                    {card.totalPrescribedSets - card.totalCompletedSets} Incomplete Exercise Sets
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Day Split Chips inside the Weekly Card */}
                          <div className="pt-2 border-t border-zinc-100">
                            <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mb-2">
                              Weekly Split Routines ({card.days.length} Days Bundled in this Program)
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              {card.days.map((d) => (
                                <button
                                  key={d.day}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedWeeklyCardId(card.id);
                                    setSelectedDayFilter(d.day);
                                  }}
                                  className={cn(
                                    'px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs',
                                    d.sessionsCount > 0
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100'
                                      : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                                  )}
                                >
                                  <span className="font-bold">{d.day}</span>
                                  <span className="text-zinc-400">·</span>
                                  <span className="truncate max-w-[130px] font-medium">{d.planName}</span>
                                  {d.sessionsCount > 0 ? (
                                    <span className="px-1.5 py-0.2 rounded-md bg-emerald-200/80 text-emerald-900 text-[10px] font-mono font-extrabold">
                                      ✓ {d.completedSetsCount}/{d.totalPrescribedSetsCount}s
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.2 rounded-md bg-zinc-200 text-zinc-500 text-[10px] font-mono">
                                      0/{d.totalPrescribedSetsCount}s
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Click Toggle & Modal Action Callout */}
                          <div className="pt-2 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2 font-bold text-[#8B0000]">
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-4 h-4 text-[#8B0000]" />
                                  <span>Showing Each Day's Performed Workouts (Click Card to Collapse)</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-4 h-4 text-[#8B0000] animate-bounce" />
                                  <span>Click Weekly Card to Show Each Day's Performed Workouts & Routine Blueprint</span>
                                </>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedWeeklyCardId(isExpanded ? null : card.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 hover:text-zinc-900 border border-zinc-200 transition-colors cursor-pointer"
                              title={isExpanded ? "Collapse Details" : "Expand Details"}
                            >
                              <Maximize2 className="w-3.5 h-3.5 text-zinc-500" />
                              <span>{isExpanded ? "Collapse Details" : "Expand Details"}</span>
                            </button>
                          </div>
                        </div>

                        {/* ── EXPANDED VIEW: Each Day of the Week & Performed Workouts ── */}
                        {isExpanded && (
                          <div className="border-t border-zinc-200 bg-zinc-100/60 p-5 sm:p-6 space-y-5 animate-in fade-in duration-200">
                            {/* Day Filter Chips */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200/80 pb-3">
                              <div>
                                <h5 className="font-extrabold text-zinc-900 text-base">
                                  Daily Routine Breakdown & Performed Workouts
                                </h5>
                                <p className="text-xs text-zinc-500">
                                  Select a day to filter or inspect all workouts completed by {selectedAthlete.athleteName} on each day of this week.
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                <button
                                  onClick={() => setSelectedDayFilter('all')}
                                  className={cn(
                                    'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex-shrink-0 flex items-center gap-1.5',
                                    selectedDayFilter === 'all'
                                      ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-sm'
                                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                                  )}
                                >
                                  <span>All Days</span>
                                  <span
                                    className={cn(
                                      'text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md',
                                      selectedDayFilter === 'all' ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-700'
                                    )}
                                  >
                                    {card.days.length}
                                  </span>
                                </button>

                                {card.days.map((day) => {
                                  const isDayActive = selectedDayFilter.toLowerCase() === day.day.toLowerCase();
                                  const hasSess = day.sessionsCount > 0;

                                  return (
                                    <button
                                      key={day.day}
                                      onClick={() => setSelectedDayFilter(day.day)}
                                      className={cn(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex-shrink-0 flex items-center gap-1.5',
                                        isDayActive
                                          ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-sm'
                                          : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                                      )}
                                    >
                                      <span>{day.day}</span>
                                      {hasSess ? (
                                        <span
                                          className={cn(
                                            'text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded-md',
                                            isDayActive
                                              ? 'bg-emerald-400 text-emerald-950'
                                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                          )}
                                        >
                                          ✓ {day.completedSetsCount}/{day.totalPrescribedSetsCount}s
                                        </span>
                                      ) : (
                                        <span
                                          className={cn(
                                            'text-[10px] font-mono px-1.5 py-0.2 rounded-md',
                                            isDayActive ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-400'
                                          )}
                                        >
                                          0/{day.totalPrescribedSetsCount}s
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Render Each Day Card */}
                            <div className="grid grid-cols-1 gap-4">
                              {card.days
                                .filter((d) => selectedDayFilter === 'all' || d.day.toLowerCase() === selectedDayFilter.toLowerCase())
                                .map((d, dIdx) => {
                                  const hasSessions = d.sessionsCount > 0;

                                  return (
                                    <div
                                      key={d.day || dIdx}
                                      className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 shadow-sm"
                                    >
                                      {/* Day Card Header */}
                                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
                                        <div>
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="px-3 py-1 rounded-xl bg-[#8B0000] text-white text-xs font-black tracking-wide">
                                              {d.day} Split
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-lg bg-rose-50 text-[#8B0000] text-xs font-extrabold border border-rose-200">
                                              {card.name}
                                            </span>
                                            {d.isScheduled ? (
                                              <span className="text-[11px] font-bold text-zinc-600 bg-zinc-50 px-2.5 py-0.5 rounded-lg border border-zinc-200">
                                                Prescribed Split Routine
                                              </span>
                                            ) : (
                                              <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200">
                                                Additional Active Workout Day
                                              </span>
                                            )}
                                            {hasSessions && (
                                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 text-zinc-800 text-xs font-bold border border-zinc-200">
                                                <Calendar className="w-3 h-3 text-[#8B0000]" />
                                                Week: {d.weekRange}
                                              </span>
                                            )}
                                          </div>

                                          <div className="mt-2">
                                            <h4 className="text-lg font-black text-zinc-900 tracking-tight">{d.planName}</h4>
                                            <p className="text-xs text-zinc-500 mt-0.5">
                                              {hasSessions
                                                ? `Last completed on ${d.lastCompletedDate} · ${formatDuration(d.totalDurationSecs ?? d.totalDurationMins * 60)} trained · ${d.totalEnergyKcal} kcal burned`
                                                : 'Scheduled weekly split routine · Awaiting athlete’s first session completion'}
                                            </p>
                                          </div>
                                        </div>

                                        {/* Status & Accuracy Badge */}
                                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                                          {hasSessions ? (
                                            <>
                                              <span
                                                className={cn(
                                                  'text-xs font-extrabold px-3 py-1 rounded-xl border font-mono inline-block shadow-2xs',
                                                  d.averageAccuracy >= 90
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : d.averageAccuracy >= 75
                                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                      : 'bg-rose-50 text-rose-700 border-rose-200'
                                                )}
                                              >
                                                {d.averageAccuracy}% Avg Form
                                              </span>
                                              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                                <span
                                                  className={cn(
                                                    'text-xs font-bold px-2.5 py-1 rounded-xl border font-mono shadow-2xs',
                                                    d.completedSetsCount > 0
                                                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                                      : 'text-zinc-600 bg-zinc-50 border-zinc-200'
                                                  )}
                                                >
                                                  {d.completedSetsCount >= d.totalPrescribedSetsCount && d.totalPrescribedSetsCount > 0 ? '✓ ' : ''}
                                                  {d.completedSetsCount} Completed Exercise Sets
                                                </span>
                                                {d.totalPrescribedSetsCount > d.completedSetsCount && (
                                                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 font-mono shadow-2xs">
                                                    {d.totalPrescribedSetsCount - d.completedSetsCount} Incomplete Exercise Sets
                                                  </span>
                                                )}
                                              </div>
                                            </>
                                          ) : (
                                            <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                                              ⏳ Scheduled · Awaiting Session
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      {/* Split Content: Workouts Performed vs Prescribed Blueprint */}
                                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                        {/* Left: Workouts & Exercises Performed on this Day */}
                                        <div className="bg-zinc-50/70 rounded-xl p-4 border border-zinc-200/80 space-y-3">
                                          <div className="flex items-center justify-between border-b border-zinc-200/60 pb-2">
                                            <div className="flex items-center gap-2">
                                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                              <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
                                                Workouts Performed on {d.day} ({d.exercisesDone.length} Exercise{d.exercisesDone.length !== 1 ? 's' : ''})
                                              </h5>
                                            </div>
                                            {hasSessions && (
                                              <span className="text-[11px] font-mono font-semibold text-zinc-500">
                                                {d.completedSetsCount} / {d.totalPrescribedSetsCount} Sets Done ({d.sessionsCount} Camera Logs)
                                              </span>
                                            )}
                                          </div>

                                          {d.exercisesDone.length > 0 ? (
                                            <div className="space-y-2">
                                              {d.exercisesDone.map((ex, exIdx) => (
                                                <div
                                                  key={exIdx}
                                                  className="p-3 bg-white rounded-xl border border-zinc-200/80 text-xs shadow-2xs space-y-2.5 transition-colors hover:border-zinc-300"
                                                >
                                                  {/* Header: Exercise Name, Date & Form Accuracy */}
                                                  <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0 flex-1">
                                                      <h6 className="font-bold text-zinc-900 text-sm leading-snug break-words">
                                                        {ex.name}
                                                      </h6>
                                                      {ex.lastPerformedDate && (
                                                        <p className="text-[11px] text-zinc-400 font-mono mt-0.5 whitespace-nowrap">
                                                          Completed {ex.lastPerformedDate}
                                                        </p>
                                                      )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                                      <span
                                                        className={cn(
                                                          'font-extrabold px-2.5 py-1 rounded-md border text-xs whitespace-nowrap',
                                                          ex.avgAccuracy >= 90
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : ex.avgAccuracy >= 75
                                                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                              : 'bg-rose-50 text-rose-700 border-rose-200'
                                                        )}
                                                      >
                                                        {ex.avgAccuracy}% Form
                                                      </span>
                                                      {ex.isTargetReached && (
                                                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-200 whitespace-nowrap">
                                                          Target Reached
                                                        </span>
                                                      )}
                                                    </div>
                                                  </div>

                                                  {/* Metrics Strip */}
                                                  <div className="flex items-center gap-1.5 flex-wrap font-mono text-xs pt-1 border-t border-zinc-100">
                                                    <span className="bg-zinc-100 px-2.5 py-1 rounded-md border border-zinc-200 font-bold text-zinc-800 text-[11px]">
                                                      {ex.sets} sets · {ex.reps} reps
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200 text-rose-700 font-black text-[11px]">
                                                      <Flame className="w-3.5 h-3.5 text-rose-500" />
                                                      <span>{ex.completedKcal ?? 0} kcal</span>
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 text-blue-700 font-black text-[11px]">
                                                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                                                      <span>{formatDuration(ex.completedDurationSeconds || (ex.completedDurationMinutes ? ex.completedDurationMinutes * 60 : 0))}</span>
                                                    </span>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <div className="py-8 px-4 text-center text-xs text-zinc-400 bg-white rounded-xl border border-dashed border-zinc-200">
                                              <p className="font-semibold text-zinc-600">No workout sessions logged yet for {d.day}</p>
                                              <p className="text-[11px] text-zinc-400 mt-1">
                                                When the athlete completes exercises with camera form tracking, sets, reps, and accuracy will display here.
                                              </p>
                                            </div>
                                          )}
                                        </div>

                                        {/* Right: Prescribed Routine Blueprint */}
                                        <div className="bg-zinc-50/70 rounded-xl p-4 border border-zinc-200/80 space-y-3">
                                          <div className="flex items-center justify-between border-b border-zinc-200/60 pb-2">
                                            <div className="flex items-center gap-2">
                                              <Dumbbell className="w-4 h-4 text-[#8B0000]" />
                                              <h5 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
                                                Prescribed Routine Blueprint ({d.prescribedExercises.length} Target Exercises)
                                              </h5>
                                            </div>
                                            <span className="text-[11px] font-mono text-zinc-400">
                                              {d.prescribedExercises.filter((p) => p.isFullyCompleted).length}/{d.prescribedExercises.length} Fully Completed
                                            </span>
                                          </div>

                                          {d.prescribedExercises.length > 0 ? (
                                            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                                              {d.prescribedExercises.map((pex, pIdx) => (
                                                <div
                                                  key={pIdx}
                                                  className={cn(
                                                    'p-2.5 rounded-xl border text-xs transition-all space-y-1.5',
                                                    pex.isFullyCompleted
                                                      ? 'bg-emerald-50/40 border-emerald-200 text-zinc-900 bg-white'
                                                      : (pex.setsCompleted || 0) > 0
                                                        ? 'bg-amber-50/30 border-amber-200 text-zinc-900 bg-white'
                                                        : 'bg-white border-zinc-200/70 text-zinc-600'
                                                  )}
                                                >
                                                  <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                      <span
                                                        className={cn(
                                                          'w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold flex-shrink-0',
                                                          pex.isFullyCompleted
                                                            ? 'bg-emerald-600 text-white'
                                                            : (pex.setsCompleted || 0) > 0
                                                              ? 'bg-amber-500 text-white'
                                                              : 'bg-zinc-200 text-zinc-600'
                                                        )}
                                                      >
                                                        {pex.isFullyCompleted ? '✓' : (pex.setsCompleted || 0) > 0 ? '◐' : pIdx + 1}
                                                      </span>
                                                      <span className="font-bold text-zinc-900 text-xs truncate">{pex.name}</span>
                                                    </div>
                                                    {pex.isFullyCompleted ? (
                                                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] whitespace-nowrap flex-shrink-0">
                                                        Completed ({pex.setsCompleted}/{pex.sets} sets)
                                                      </span>
                                                    ) : (pex.setsCompleted || 0) > 0 ? (
                                                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] whitespace-nowrap flex-shrink-0">
                                                        In Progress ({pex.setsCompleted}/{pex.sets} sets)
                                                      </span>
                                                    ) : (
                                                      <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-500 text-[10px] font-medium border border-zinc-200 whitespace-nowrap flex-shrink-0">
                                                        Prescribed ({pex.sets} sets)
                                                      </span>
                                                    )}
                                                  </div>
                                                  <div className="flex items-center gap-2 flex-wrap font-mono text-[11px] pl-7">
                                                    {pex.sets && (
                                                      <span className="text-zinc-500 font-semibold">
                                                        {pex.sets} sets {pex.reps ? `× ${pex.reps} reps` : ''}
                                                      </span>
                                                    )}
                                                    <span
                                                      className={cn(
                                                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                                        pex.executed
                                                          ? 'bg-rose-50 border-rose-200 text-rose-700 font-black'
                                                          : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                                                      )}
                                                    >
                                                      <Flame className="w-3 h-3 text-rose-500" />
                                                      <span>{pex.executed ? `${pex.completedKcal || 0} kcal` : '0 kcal'}</span>
                                                    </span>
                                                    <span
                                                      className={cn(
                                                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                                        pex.executed
                                                          ? 'bg-blue-50 border-blue-200 text-blue-700 font-black'
                                                          : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                                                      )}
                                                    >
                                                      <Clock className="w-3 h-3 text-blue-600" />
                                                      <span>{pex.executed ? formatDuration(pex.completedDurationSeconds || (pex.completedDurationMinutes ? pex.completedDurationMinutes * 60 : 0)) : '0m'}</span>
                                                    </span>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <p className="text-xs text-zinc-400 py-6 text-center italic bg-white rounded-xl border border-zinc-200">
                                              Freestyle conditioning workout without prescribed blueprint.
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      {/* Bottom: Quick Session History on this Day with Inspect Button */}
                                      {hasSessions && d.sessions.length > 0 && (
                                        <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex items-center gap-2 text-xs text-zinc-600">
                                            <ActivityIcon className="w-3.5 h-3.5 text-[#8B0000]" />
                                            <span className="font-semibold">
                                              {d.sessions.length} Recorded Session{d.sessions.length > 1 ? 's' : ''} on {d.day}:
                                            </span>
                                            <span className="font-mono text-zinc-400 text-[11px]">
                                              {d.sessions.map((s) => s.date).filter(Boolean).slice(-3).join(', ')}
                                            </span>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            <button
                                              onClick={() => setSelectedSession(d.sessions[d.sessions.length - 1].rawSession)}
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#8B0000] bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              Inspect Latest {d.day} Session Telemetry
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── Exercise Mastery & Telemetry Matrix ── */}
              <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                  <div>
                    <h3 className="font-bold text-zinc-900 text-base">
                      Exercise Mastery & Calibration Matrix
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Cumulative performance metrics per exercise with automated progression cues.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-zinc-500">
                    {selectedAthlete.exerciseMastery.length} Recorded Exercises
                  </span>
                </div>

                <div className="overflow-x-auto w-full">
                  <table className="w-full min-w-[860px] text-left text-xs border-collapse">
                    <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                      <tr>
                        <th className="pl-6 py-3.5 whitespace-nowrap">Exercise</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Sets Done</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Reps Done</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Camera Form Precision</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Mastery Status</th>
                        <th className="pr-6 py-3.5 whitespace-nowrap">AI Biomechanical Feedback & Movement Progression ("Suggest More")</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {selectedAthlete.exerciseMastery.map((ex, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50/60 transition-colors">
                          <td className="pl-6 pr-4 py-3.5 font-bold text-zinc-900 text-sm">
                            {ex.name}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-zinc-700 font-semibold">
                            {ex.totalSets} sets
                          </td>
                          <td className="px-4 py-3.5 font-mono text-zinc-700 font-semibold">
                            {ex.totalReps} reps
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'text-xs font-bold px-2.5 py-1 rounded-lg border font-mono inline-block',
                                ex.avgAccuracy >= 90
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : ex.avgAccuracy >= 75
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                              )}
                            >
                              {ex.avgAccuracy}% Accuracy
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'text-[11px] font-bold px-2 py-0.5 rounded-full',
                                ex.status === 'Mastered'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : ex.status === 'Proficient'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-rose-100 text-rose-800'
                              )}
                            >
                              {ex.status}
                            </span>
                          </td>
                          <td className="pr-6 py-3.5 text-zinc-700 font-medium">
                            <div className="flex items-center gap-1.5 text-xs text-[#8B0000]">
                              <ArrowUpRight className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{ex.suggestedProgression}</span>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {selectedAthlete.exerciseMastery.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-center py-12 text-zinc-400">
                            No individual exercise tracking events recorded yet for this athlete.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center text-zinc-400 border border-zinc-200">
              No athlete selected or no workout sessions available yet.
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: RAW CHRONOLOGICAL SESSION STREAM ── */}
      {activeTab === 'stream' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-3.5 sm:p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                placeholder="Search athlete, weekly program, day split, or exercise..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all w-full"
              />
            </div>

            {/* Day Split Filter */}
            <div className="flex items-center gap-1.5 min-w-[130px]">
              <Dumbbell className="w-4 h-4 text-zinc-400 flex-shrink-0" />
              <select
                value={filterDay}
                onChange={(e) => setFilterDay(e.target.value)}
                className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
              >
                <option value="All">All Scheduled Days</option>
                <option value="Monday">Monday Split</option>
                <option value="Tuesday">Tuesday Split</option>
                <option value="Wednesday">Wednesday Split</option>
                <option value="Thursday">Thursday Split</option>
                <option value="Friday">Friday Split</option>
                <option value="Saturday">Saturday Split</option>
                <option value="Sunday">Sunday Split</option>
                <option value="Unscheduled">Quick Start / Unscheduled</option>
              </select>
            </div>

            {/* Camera Accuracy Filter */}
            <div className="flex items-center gap-1.5 min-w-[140px]">
              <Filter className="w-4 h-4 text-zinc-400 flex-shrink-0" />
              <select
                value={filterAccuracy}
                onChange={(e) => setFilterAccuracy(e.target.value)}
                className="text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 px-3 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium w-full"
              >
                <option value="All">All Accuracy Scores</option>
                <option value="high">High Precision (≥90%)</option>
                <option value="good">Good Form (75-89%)</option>
                <option value="low">Needs Attention (&lt;75%)</option>
              </select>
            </div>

            {/* Date Filter */}
            <div className="relative min-w-[140px]">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="pl-9 pr-3 py-2.5 text-xs sm:text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 focus:outline-none focus:border-[#8B0000] transition-all w-full cursor-pointer"
              />
            </div>

            {(search || filterDay !== 'All' || filterAccuracy !== 'All' || filterDate) && (
              <button
                onClick={() => {
                  setSearch('');
                  setFilterDay('All');
                  setFilterAccuracy('All');
                  setFilterDate('');
                }}
                className="text-xs font-semibold text-zinc-400 hover:text-[#8B0000] transition-colors cursor-pointer ml-auto"
              >
                Clear filters
              </button>
            )}
          </div>

          {/* Main Execution Log Table */}
          <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-3.5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2 bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <p className="text-xs text-zinc-500 font-semibold">{filteredStream.length} Executed Sessions</p>
                <span className="text-[10px] font-mono bg-zinc-100 text-zinc-600 px-2.5 py-0.5 rounded-md border border-zinc-200">
                  Telemetry Duration Formula: Σ(Active Sets Duration)
                </span>
              </div>
              <span className="text-[11px] text-zinc-400">Click any session row to inspect camera telemetry</span>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[960px] text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="pl-6 py-3.5 whitespace-nowrap">Athlete</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Prescribed Weekly Plan & Day</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Plan Compliance</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">AI Camera Form</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Duration & Energy</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Executed At</th>
                    <th className="pr-6 py-3.5 text-right whitespace-nowrap">Telemetry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {loading && (
                    <tr>
                      <td colSpan={7} className="text-center py-20">
                        <div className="flex flex-col items-center gap-2 text-zinc-400">
                          <RefreshCw className="w-6 h-6 animate-spin text-[#8B0000]" />
                          <span className="text-sm font-medium">Streaming workout session logs...</span>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    filteredStream.map((row) => {
                      const initials = (row.user || 'A')
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean)
                        .map((n) => n.charAt(0))
                        .slice(0, 2)
                        .join('')
                        .toUpperCase() || 'A';

                      return (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedSession(row)}
                          className="hover:bg-zinc-50/70 transition-colors cursor-pointer group"
                        >
                          {/* Athlete */}
                          <td className="pl-6 pr-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8B0000] to-rose-700 text-white flex items-center justify-center text-xs font-extrabold flex-shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-zinc-900 group-hover:text-[#8B0000] transition-colors truncate">
                                  {row.user}
                                </p>
                                <p className="text-[11px] text-zinc-400 font-mono truncate">{row.email}</p>
                              </div>
                            </div>
                          </td>

                          {/* Prescribed Plan & Day Split */}
                          <td className="px-4 py-3.5 max-w-[240px]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {row.scheduledDay ? (
                                  <span className="px-2 py-0.5 rounded-md bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 font-bold text-[10px]">
                                    {row.scheduledDay} Split
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 border border-zinc-200 font-bold text-[10px]">
                                    Quick Start
                                  </span>
                                )}
                                <span className="text-[11px] text-zinc-400 font-mono truncate">
                                  {row.programName}
                                </span>
                              </div>
                              <p className="font-bold text-zinc-800 text-xs truncate">{row.workout}</p>
                            </div>
                          </td>

                          {/* Plan Compliance */}
                          <td className="px-4 py-3.5">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-zinc-700">
                                  {row.prescribedCount > 0
                                    ? `${row.completedCount} / ${row.prescribedCount} Ex`
                                    : `${row.completedCount} Ex (Freestyle)`}
                                </span>
                                <span className="font-mono text-zinc-500 font-semibold">{row.complianceRate}%</span>
                              </div>
                              <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden border border-zinc-200/60">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-all',
                                    row.complianceRate >= 100
                                      ? 'bg-emerald-500'
                                      : row.complianceRate >= 50
                                        ? 'bg-amber-500'
                                        : 'bg-zinc-400'
                                  )}
                                  style={{ width: `${Math.min(100, Math.max(10, row.complianceRate))}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* AI Camera Form Accuracy */}
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg border',
                                row.accuracy >= 90
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                  : row.accuracy >= 75
                                    ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                                    : 'bg-rose-50 text-rose-700 border-rose-200/80'
                              )}
                            >
                              <Award className="w-3.5 h-3.5" />
                              {row.accuracy}% Form
                            </span>
                          </td>

                          {/* Duration & Energy */}
                          <td className="px-4 py-3.5">
                            <div className="space-y-0.5 text-xs text-zinc-600">
                              <p className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                                <span>{formatDuration(row.durationSecs ?? row.durationMins * 60)}</span>
                              </p>
                              <p className="flex items-center gap-1 font-semibold text-rose-600">
                                <Flame className="w-3.5 h-3.5 text-rose-500" />
                                <span>{row.energyKcal} kcal</span>
                              </p>
                            </div>
                          </td>

                          {/* Timestamp */}
                          <td className="px-4 py-3.5 text-xs text-zinc-500">
                            <p className="font-semibold text-zinc-800">{row.date}</p>
                            <p className="text-[11px] text-zinc-400 font-mono">{row.time}</p>
                          </td>

                          {/* Action */}
                          <td className="pr-6 py-3.5 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedSession(row);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 hover:text-[#8B0000] hover:bg-zinc-100 transition-colors border border-zinc-200 cursor-pointer shadow-xs"
                            >
                              <Eye className="w-3.5 h-3.5" /> Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                  {!loading && filteredStream.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-20 text-zinc-400 text-sm">
                        {rows.length === 0 ? 'No workout sessions recorded yet.' : 'No sessions match your search or filter criteria.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Detailed Session Telemetry Inspection Modal ── */}
      {selectedSession && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#8B0000] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
                  {(selectedSession.user || 'A').trim().charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-zinc-900 text-lg leading-tight">
                      {selectedSession.user}'s Session Telemetry
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      Completed
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {selectedSession.email} · {selectedSession.date} at {selectedSession.time}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Prescribed Plan Context Banner */}
              <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-bold">
                      {selectedSession.scheduledDay ? `${selectedSession.scheduledDay} Split` : 'Quick Start Routine'}
                    </span>
                    <h4 className="font-bold text-zinc-900 text-sm">{selectedSession.workout}</h4>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Linked to: {selectedSession.programName} · Goal: {selectedSession.goal} ({selectedSession.fitnessLevel})
                  </p>
                </div>
                <div className="flex items-center gap-3 border-t sm:border-t-0 sm:border-l border-zinc-200 sm:pl-4 pt-2 sm:pt-0">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-zinc-400">Compliance</p>
                    <p className="text-sm font-bold text-zinc-800">
                      {selectedSession.completedCount} of {selectedSession.prescribedCount} Exercises
                    </p>
                  </div>
                </div>
              </div>

              {/* Execution Biometrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-emerald-50/60 rounded-2xl p-3.5 border border-emerald-100">
                  <p className="text-[10px] text-emerald-700 font-bold uppercase tracking-wider">AI Form Precision</p>
                  <p className="text-xl font-extrabold text-emerald-800 mt-1">{selectedSession.accuracy}%</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Duration</p>
                  <p className="text-xl font-extrabold text-zinc-800 mt-1">{formatDuration(selectedSession.durationSecs ?? selectedSession.durationMins * 60)}</p>
                </div>
                <div className="bg-rose-50/60 rounded-2xl p-3.5 border border-rose-100">
                  <p className="text-[10px] text-rose-700 font-bold uppercase tracking-wider">Energy Expended</p>
                  <p className="text-xl font-extrabold text-rose-800 mt-1">{selectedSession.energyKcal} kcal</p>
                </div>
                <div className="bg-blue-50/60 rounded-2xl p-3.5 border border-blue-100">
                  <p className="text-[10px] text-blue-700 font-bold uppercase tracking-wider">Completion Rate</p>
                  <p className="text-xl font-extrabold text-blue-800 mt-1">{selectedSession.complianceRate}%</p>
                </div>
              </div>

              {/* Telemetry Calculation Formula Reference */}
              <div className="bg-zinc-50 rounded-xl p-3 border border-zinc-200/80 text-[11px] font-mono text-zinc-600 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-zinc-800 flex items-center gap-1">
                  <Calculator className="w-3.5 h-3.5 text-zinc-500" /> Telemetry Formulas:
                </span>
                <span>Active Duration = Σ(Sets Active Seconds)</span>
                <span>Precision = Σ(Rep Accuracies) / Total Reps</span>
                <span>Energy = Σ(MET × Weight × Time)</span>
              </div>

              {/* Executed Exercises Telemetry Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    AI Camera Telemetry (Per-Exercise Breakdown)
                  </h4>
                  <span className="text-xs text-zinc-400">
                    {(selectedSession.exercises || []).length} Recorded Telemetry Events
                  </span>
                </div>

                {selectedSession.exercises && selectedSession.exercises.length > 0 ? (
                  <div className="space-y-2">
                    {selectedSession.exercises.map((ex, idx) => {
                      const matchedPex = (selectedSession.prescribedExercises || []).find(
                        (p) => p.name.toLowerCase().trim() === ex.exerciseName.toLowerCase().trim()
                      );
                      const tSets = ex.targetSets || matchedPex?.sets || null;
                      const tReps = ex.targetReps || matchedPex?.reps || ex.repsCompleted || 12;
                      const completedSets = ex.sets || 1;
                      const exBurn = estimateCompletedBurn(ex.exerciseName, completedSets, tSets, tReps);
                      const exDur = estimateCompletedDuration(ex.exerciseName, completedSets, tSets, tReps);

                      return (
                        <div
                          key={ex.id || idx}
                          className="bg-white rounded-xl p-3.5 border border-zinc-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-zinc-300 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-lg bg-zinc-100 text-zinc-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                              {idx + 1}
                            </span>
                            <div>
                              <h5 className="text-sm font-bold text-zinc-900">{ex.exerciseName}</h5>
                              <p className="text-xs text-zinc-500 font-mono mt-0.5">
                                {ex.repsCompleted} Reps Completed via AI Vision Tracking
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 text-rose-700 font-black text-xs font-mono">
                              <Flame className="w-3.5 h-3.5 text-rose-500" />
                              <span>{exBurn.completedKcal} kcal</span>
                            </span>
                            <span className="inline-flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-lg border border-blue-200 text-blue-700 font-black text-xs font-mono">
                              <Clock className="w-3.5 h-3.5 text-blue-600" />
                              <span>{formatDuration(ex.durationSecs || exDur.completedSeconds || (exDur.completedMinutes ? exDur.completedMinutes * 60 : 0))}</span>
                            </span>
                            <span
                              className={cn(
                                'text-xs font-extrabold px-2.5 py-1 rounded-lg border font-mono',
                                ex.accuracyScore >= 90
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : ex.accuracyScore >= 75
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                              )}
                            >
                              {ex.accuracyScore}% Form
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 bg-zinc-50 rounded-2xl border border-zinc-200/70 text-center text-xs text-zinc-500">
                    Individual exercise telemetry was summarized into overall session accuracy ({selectedSession.accuracy}%).
                  </div>
                )}
              </div>

              {/* Prescribed Plan Comparison */}
              {selectedSession.prescribedExercises && selectedSession.prescribedExercises.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-zinc-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Full Prescribed Routine Blueprint
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedSession.prescribedExercises.map((pex, pIdx) => {
                      const matchedEx = (selectedSession.exercises || []).find(
                        (e) => e.exerciseName.toLowerCase().trim() === pex.name.toLowerCase().trim()
                      );
                      const wasCompleted = !!matchedEx;
                      const tSets = pex.sets || 3;
                      const tReps = pex.reps || 12;
                      const pBurn = estimateCompletedBurn(pex.name, wasCompleted ? (matchedEx?.sets || 1) : 0, tSets, tReps);
                      const pDur = estimateCompletedDuration(pex.name, wasCompleted ? (matchedEx?.sets || 1) : 0, tSets, tReps);
                      const actualPexSecs = wasCompleted && matchedEx && typeof matchedEx.durationSecs === 'number' && matchedEx.durationSecs > 0
                        ? matchedEx.durationSecs
                        : (wasCompleted ? (pDur.completedSeconds || (pDur.completedMinutes ? pDur.completedMinutes * 60 : 0)) : 0);

                      return (
                        <div
                          key={pex.id || pIdx}
                          className={cn(
                            'p-3 rounded-xl border text-xs flex items-center justify-between gap-2',
                            wasCompleted
                              ? 'bg-emerald-50/50 border-emerald-200/60 text-zinc-800'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {wasCompleted ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-zinc-300 flex-shrink-0" />
                            )}
                            <span className="font-semibold truncate">{pex.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap font-mono text-[11px] flex-shrink-0">
                            <span className="text-zinc-500">
                              {pex.sets}×{pex.reps || 10}
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                wasCompleted ? 'bg-rose-50 border-rose-200 text-rose-700 font-black' : 'bg-zinc-100 text-zinc-400 border-zinc-200'
                              )}
                            >
                              <Flame className="w-3 h-3 text-rose-500" />
                              <span>{wasCompleted ? `${pBurn.completedKcal} kcal` : '0 kcal'}</span>
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold',
                                wasCompleted ? 'bg-blue-50 border-blue-200 text-blue-700 font-black' : 'bg-zinc-100 text-zinc-400 border-zinc-200'
                              )}
                            >
                              <Clock className="w-3 h-3 text-blue-600" />
                              <span>{wasCompleted ? formatDuration(actualPexSecs) : '0m'}</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-end">
              <button
                onClick={() => setSelectedSession(null)}
                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm"
              >
                Close Telemetry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

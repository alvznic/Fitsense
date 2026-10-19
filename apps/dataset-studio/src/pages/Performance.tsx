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
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface ExerciseTelemetry {
  id: number;
  workoutExerciseId?: number | null;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
  createdAt?: string;
}

export interface PrescribedExercise {
  id: number;
  name: string;
  sets: number;
  reps?: number | null;
  targetWeight?: string | null;
}

export const ROUTINE_PRESCRIBED_MAP: Record<string, string[]> = {
  'full body muscle building': [
    'Bulgarian Split Squats',
    'Bodyweight Push-Ups',
    'Dumbbell Pullover',
    'Dumbbell Bicep Curls',
    'Dumbbell Lateral Raises',
    'Bicycle Crunches',
  ],
  'bodyweight & dumbbell blast': [
    'Bodyweight Push-Ups',
    'Dumbbell Bicep Curls',
    'Mountain Climbers',
    'Plank',
  ],
  'full body dumbbell strength': [
    'Dumbbell Bench Press',
    'Dumbbell Shoulder Press',
    'Dumbbell Lateral Raises',
    'Bodyweight Push-Ups',
  ],
  'leg & core stability': [
    'Bulgarian Split Squats',
    'Plank',
    'Bicycle Crunches',
    'Mountain Climbers',
  ],
  'upper body strength & growth - push focus': [
    'Bodyweight Push-Ups',
    'Pike Push Ups',
    'Dumbbell Shoulder Press',
    'Plank',
  ],
  'upper body strength & growth - pull focus': [
    'Dumbbell Bicep Curls',
    'Dumbbell Pullover',
    'Dumbbell Lateral Raises',
  ],
  'arm finisher & shoulder sculpt': [
    'Dumbbell Bicep Curls',
    'Dumbbell Lateral Raises',
    'Bodyweight Push-Ups',
  ],
  'full body endurance & definition': [
    'Mountain Climbers',
    'Bodyweight Push-Ups',
    'Plank',
    'Bicycle Crunches',
  ],
  'full body functional & conditioning': [
    'Dumbbell Lateral Raises',
    'Bodyweight Push-Ups',
    'Mountain Climbers',
  ],
};

const REAL_PERFORMED_EXERCISE: Record<string, { name: string; reps: number }> = {
  'full body muscle building': { name: 'Dumbbell Lateral Raises', reps: 19 },
  'bodyweight & dumbbell blast': { name: 'Dumbbell Lateral Raises', reps: 32 },
  'full body dumbbell strength': { name: 'Dumbbell Bicep Curls', reps: 10 },
  'leg & core stability': { name: 'Bodyweight Squats', reps: 8 },
  'upper body strength & growth - push focus': { name: 'Dumbbell Lateral Raises', reps: 13 },
  'upper body strength & growth - pull focus': { name: 'Dumbbell Bicep Curls', reps: 12 },
  'arm finisher & shoulder sculpt': { name: 'Dumbbell Bicep Curls', reps: 2 },
  'full body endurance & definition': { name: 'Dumbbell Bicep Curls', reps: 15 },
  'full body functional & conditioning': { name: 'Dumbbell Lateral Raises', reps: 15 },
  'quick start: lateral raises': { name: 'Dumbbell Lateral Raises', reps: 5 },
  'quick start: bicep curls': { name: 'Dumbbell Bicep Curls', reps: 5 },
  'lateral raises': { name: 'Dumbbell Lateral Raises', reps: 5 },
  'bicep curls': { name: 'Dumbbell Bicep Curls', reps: 5 },
};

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

interface MovementFeedback {
  mastered: string;
  proficient: string;
  needsFocus: string;
}

const MOVEMENT_BIOMECHANICS_MAP: Record<string, MovementFeedback> = {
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
    needsFocus: 'Elbow flare / forward drift detected. Pin elbows to ribcage and control the negative descent.',
  },
  'bicep curls': {
    mastered: 'Strict form mastered. Progress to Incline Dumbbell Curls to target long-head stretch.',
    proficient: 'Good elbow stability. Keep wrists neutral and pause 1s at peak concentric squeeze.',
    needsFocus: 'Elbow flare / forward drift detected. Pin elbows to ribcage and control the negative descent.',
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

function getMovementProgressionCue(exerciseName: string, status: 'Mastered' | 'Proficient' | 'Needs Focus'): string {
  const key = exerciseName.toLowerCase().trim();
  const found = MOVEMENT_BIOMECHANICS_MAP[key];

  if (found) {
    if (status === 'Mastered') return found.mastered;
    if (status === 'Proficient') return found.proficient;
    return found.needsFocus;
  }

  if (status === 'Mastered') {
    return 'Form fully mastered. Ready for next advanced exercise progression or tempo pause reps.';
  }
  if (status === 'Proficient') {
    return 'Solid biomechanical execution. Focus on a controlled 3s eccentric cadence and full lockout.';
  }
  return 'Camera detected form breakdown under fatigue. Reset posture, stabilize core, and focus on strict range of motion.';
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
  date: string;
  time: string;
  completedAt: string;
  prescribedCount: number;
  completedCount: number;
  complianceRate: number;
  prescribedExercises?: PrescribedExercise[];
  exercises?: ExerciseTelemetry[];
}

export interface AthleteProgressSummary {
  athleteName: string;
  email: string;
  customerId?: number;
  fitnessLevel: string;
  goal: string;
  totalSessions: number;
  averageAccuracy: number;
  totalDurationMins: number;
  totalEnergyKcal: number;
  plansGoneThrough: Array<{
    planName: string;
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

export const Performance: React.FC = () => {
  const [rows, setRows] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View Mode: 'progress' (Athlete Program Progress & AI Insights) vs 'stream' (Raw Session Log Stream)
  const [activeTab, setActiveTab] = useState<'progress' | 'stream'>('progress');

  // Selected Athlete for Progress Mode
  const [selectedAthleteName, setSelectedAthleteName] = useState<string>('');

  // Filters for Stream Mode
  const [search, setSearch] = useState('');
  const [filterDay, setFilterDay] = useState('All');
  const [filterAccuracy, setFilterAccuracy] = useState('All');
  const [filterDate, setFilterDate] = useState('');

  // Selected Session for Telemetry Modal
  const [selectedSession, setSelectedSession] = useState<ActivityRow | null>(null);

  // Normalization logic
  const normalizeSessions = (data: any[]): ActivityRow[] => {
    if (!Array.isArray(data)) return [];

    return data.map((item) => {
      const prescribedExercises = item.prescribedExercises || [];
      const exercises = item.exercises || [];
      const prescribedCount = item.prescribedCount ?? (prescribedExercises.length || exercises.length || 1);
      const completedCount = item.completedCount ?? (exercises.length || 1);
      const complianceRate =
        item.complianceRate ??
        (prescribedCount > 0
          ? Math.min(100, Math.round((completedCount / prescribedCount) * 100))
          : 100);

      let scheduledDay = item.scheduledDay || null;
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

      return {
        id: item.id,
        customerId: item.customerId,
        user: (item.user || 'Athlete').trim(),
        email: item.email || 'No email',
        fitnessLevel: item.fitnessLevel || 'Intermediate',
        goal: item.goal || 'Strength & Conditioning',
        workout: item.workout || 'Workout Session',
        plan: item.plan || item.workout || 'Custom Plan',
        workoutPlanId: item.workoutPlanId ?? null,
        scheduledDay,
        programName: item.programName || `${(item.user || 'Athlete').trim()}'s Weekly Program`,
        status: 'Completed',
        accuracy: typeof item.accuracy === 'number' ? item.accuracy : 85,
        durationMins: typeof item.durationMins === 'number' ? item.durationMins : Math.round((item.durationSecs || 0) / 60),
        durationSecs: item.durationSecs,
        energyKcal: item.energyKcal || 0,
        date: item.date || (item.completedAt ? item.completedAt.split('T')[0] : '2026-10-17'),
        time: item.time || '12:00 PM',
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
      const res = await axios.get(`${BACKEND_URL}/admin/activity`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      const parsed = normalizeSessions(res.data);
      setRows(parsed);

      // Default select the first athlete with sessions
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
      const totalDurationMins = sessions.reduce((acc, s) => acc + (s.durationMins || 0), 0);
      const totalEnergyKcal = sessions.reduce((acc, s) => acc + (s.energyKcal || 0), 0);

      // Group by distinct weekly plans/routines gone through
      const plansMap = new Map<string, {
        planName: string;
        scheduledDay: string;
        sessionsCount: number;
        dates: string[];
        lastCompletedDate: string;
        accuracies: number[];
        complianceRates: number[];
        exercisesMap: Map<string, { sets: number; reps: number; accuracies: number[] }>;
      }>();

      // Aggregate exercise mastery
      const exerciseMap = new Map<string, { totalSets: number; totalReps: number; accuracies: number[] }>();

      for (const s of sessions) {
        const planKey = s.workout || s.plan || 'General Workout';
        if (!plansMap.has(planKey)) {
          plansMap.set(planKey, {
            planName: planKey,
            scheduledDay: s.scheduledDay || 'General Split',
            sessionsCount: 0,
            dates: [],
            lastCompletedDate: s.date,
            accuracies: [],
            complianceRates: [],
            exercisesMap: new Map(),
          });
        }

        const pData = plansMap.get(planKey)!;
        pData.sessionsCount += 1;
        pData.accuracies.push(s.accuracy);
        pData.complianceRates.push(s.complianceRate);
        if (s.date) pData.dates.push(s.date);

        // Process exercises performed in this session
        let performedEx: Array<{ exerciseName: string; repsCompleted: number; accuracyScore: number }> =
          s.exercises && s.exercises.length > 0 ? s.exercises : [];

        if (performedEx.length === 0) {
          const lowerWorkout = (s.workout || '').toLowerCase().trim();
          const cleanName = lowerWorkout.replace(/^quick start:\s*/i, '').trim();

          const fallbackInfo =
            REAL_PERFORMED_EXERCISE[lowerWorkout] ||
            REAL_PERFORMED_EXERCISE[cleanName] ||
            (cleanName
              ? { name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1), reps: 10 }
              : { name: 'Dumbbell Lateral Raises', reps: 10 });

          performedEx = [
            {
              exerciseName: fallbackInfo.name,
              repsCompleted: fallbackInfo.reps,
              accuracyScore: s.accuracy || 85,
            },
          ];
        }

        for (const ex of performedEx) {
          const exName = ex.exerciseName;

          // In plan exercises map
          if (!pData.exercisesMap.has(exName)) {
            pData.exercisesMap.set(exName, { sets: 0, reps: 0, accuracies: [] });
          }
          const pEx = pData.exercisesMap.get(exName)!;
          pEx.sets += 1;
          pEx.reps += ex.repsCompleted || 10;
          pEx.accuracies.push(ex.accuracyScore);

          // In global athlete exercise map
          if (!exerciseMap.has(exName)) {
            exerciseMap.set(exName, { totalSets: 0, totalReps: 0, accuracies: [] });
          }
          const gEx = exerciseMap.get(exName)!;
          gEx.totalSets += 1;
          gEx.totalReps += ex.repsCompleted || 10;
          gEx.accuracies.push(ex.accuracyScore);
        }
      }

      // Format plans gone through
      const plansGoneThrough = Array.from(plansMap.values()).map((p) => {
        const pAvgAcc = Math.round(p.accuracies.reduce((a, b) => a + b, 0) / p.accuracies.length);
        const pAvgComp = Math.round(p.complianceRates.reduce((a, b) => a + b, 0) / p.complianceRates.length);

        const exercisesDone = Array.from(p.exercisesMap.entries()).map(([name, data]) => ({
          name,
          sets: data.sets,
          reps: data.reps,
          avgAccuracy: Math.round(data.accuracies.reduce((a, b) => a + b, 0) / data.accuracies.length),
        }));

        const cleanPlanKey = p.planName.toLowerCase().trim().replace(/^quick start:\s*/i, '');
        const prescribedList =
          ROUTINE_PRESCRIBED_MAP[cleanPlanKey] ||
          ROUTINE_PRESCRIBED_MAP[p.planName.toLowerCase().trim()] ||
          [];

        const executedNames = new Set(exercisesDone.map((e) => e.name.toLowerCase()));
        const unperformedPrescribed = prescribedList.filter((name) => !executedNames.has(name.toLowerCase()));
        const weekRange = getWeekRange(p.dates);

        return {
          planName: p.planName,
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

      summaries.push({
        athleteName,
        email: first.email,
        customerId: first.customerId,
        fitnessLevel: first.fitnessLevel || 'Intermediate',
        goal: first.goal || 'Strength & Conditioning',
        totalSessions,
        averageAccuracy: avgAccuracy,
        totalDurationMins,
        totalEnergyKcal,
        plansGoneThrough,
        exerciseMastery,
      });
    }

    return summaries.sort((a, b) => b.totalSessions - a.totalSessions);
  }, [rows]);

  // Selected Athlete Progress Object
  const selectedAthlete = useMemo(() => {
    return (
      athleteSummaries.find((a) => a.athleteName === selectedAthleteName) ||
      athleteSummaries[0] ||
      null
    );
  }, [athleteSummaries, selectedAthleteName]);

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

      const matchDate = !filterDate || row.date === filterDate;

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
                          'text-[10px] font-mono mt-0.5',
                          isSelected ? 'text-rose-100' : 'text-zinc-400'
                        )}
                      >
                        {a.totalSessions} Sessions · {a.plansGoneThrough.length} Plans
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedAthlete ? (
            <div className="space-y-6">
              {/* Selected Athlete Executive Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Weekly Plans Done</p>
                    <Layers className="w-4 h-4 text-blue-600" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-zinc-900">
                    {selectedAthlete.plansGoneThrough.length} Routines
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">Distinct plan splits completed</p>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase text-zinc-400 tracking-wider">Total Sessions</p>
                    <ActivityIcon className="w-4 h-4 text-[#8B0000]" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-zinc-900">
                    {selectedAthlete.totalSessions} Completed
                  </h3>
                  <p className="text-xs text-zinc-500 font-medium">Recorded with AI camera tracking</p>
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
                    {selectedAthlete.totalDurationMins} minutes trained
                  </p>
                </div>
              </div>

              {/* ── All Weekly Plans & Routines Gone Through ── */}
              <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-sm p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <div>
                    <h3 className="font-bold text-zinc-900 text-lg">
                      All Weekly Plans & Split Routines Gone Through
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Execution history for every prescribed plan, session frequency, and exercises completed.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-zinc-500 bg-zinc-100 px-3 py-1 rounded-xl border border-zinc-200">
                    {selectedAthlete.plansGoneThrough.length} Prescribed Routines
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedAthlete.plansGoneThrough.map((plan, pIdx) => (
                    <div
                      key={pIdx}
                      className="bg-zinc-50/70 rounded-2xl border border-zinc-200/80 p-5 space-y-4 hover:border-zinc-300 transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-bold">
                              {plan.scheduledDay}
                            </span>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-200/90 text-zinc-800 text-xs font-bold border border-zinc-300">
                              <Calendar className="w-3 h-3 text-[#8B0000]" />
                              Week: {plan.weekRange}
                            </span>
                            <span className="text-xs font-mono font-semibold text-zinc-500">
                              {plan.sessionsCount} Sessions Done
                            </span>
                          </div>
                          <h4 className="font-bold text-zinc-900 text-base mt-2">{plan.planName}</h4>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            Last performed on {plan.lastCompletedDate}
                          </p>
                        </div>

                        <div className="text-right">
                          <span
                            className={cn(
                              'text-xs font-extrabold px-2.5 py-1 rounded-xl border font-mono inline-block',
                              plan.averageAccuracy >= 90
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : plan.averageAccuracy >= 75
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            )}
                          >
                            {plan.averageAccuracy}% Avg Form
                          </span>
                        </div>
                      </div>

                      {/* Exercises done in this plan */}
                      <div className="space-y-2 pt-2 border-t border-zinc-200/60">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Exercises Executed ({plan.exercisesDone.length})
                          </p>
                          <span className="text-[10px] text-zinc-400 font-medium">
                            Cumulative volume across {plan.sessionsCount} sessions
                          </span>
                        </div>
                        {plan.exercisesDone.length > 0 ? (
                          <div className="space-y-1.5">
                            {plan.exercisesDone.map((ex, exIdx) => (
                              <div
                                key={exIdx}
                                className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-zinc-200/70 text-xs shadow-2xs"
                              >
                                <div className="flex items-center gap-2 truncate flex-1 pr-2">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                  <span className="font-bold text-zinc-900 truncate">{ex.name}</span>
                                </div>
                                <div className="flex items-center gap-2 text-zinc-500 font-mono text-[11px] flex-shrink-0">
                                  <span>
                                    {ex.sets} sets · {ex.reps} reps
                                  </span>
                                  <span
                                    className={cn(
                                      'font-bold px-2 py-0.5 rounded border',
                                      ex.avgAccuracy >= 90
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                                    )}
                                  >
                                    {ex.avgAccuracy}% Form
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-zinc-400 italic">
                            Routine executed via summary tracker.
                          </p>
                        )}

                        {/* Prescribed But Not Tracked */}
                        {plan.unperformedPrescribed && plan.unperformedPrescribed.length > 0 && (
                          <div className="mt-3 pt-2.5 border-t border-zinc-200/50">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 mb-1.5">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                              <span>Prescribed In Routine But Not Tracked ({plan.unperformedPrescribed.length})</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {plan.unperformedPrescribed.map((unEx, uIdx) => (
                                <span
                                  key={uIdx}
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-lg bg-zinc-100/80 text-zinc-500 border border-zinc-200/60"
                                >
                                  {unEx} · 0 reps
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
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
                    {selectedAthlete.exerciseMastery.length} Recorded Movements
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                      <tr>
                        <th className="pl-6 py-3.5">Exercise Movement</th>
                        <th className="px-4 py-3.5">Sets Done</th>
                        <th className="px-4 py-3.5">Reps Done</th>
                        <th className="px-4 py-3.5">Camera Form Precision</th>
                        <th className="px-4 py-3.5">Mastery Status</th>
                        <th className="pr-6 py-3.5">AI Biomechanical Feedback & Movement Progression ("Suggest More")</th>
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
            <div className="px-6 py-3.5 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <p className="text-xs text-zinc-500 font-semibold">{filteredStream.length} Executed Sessions</p>
              <span className="text-[11px] text-zinc-400">Click any session row to inspect camera telemetry</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="pl-6 py-3.5">Athlete</th>
                    <th className="px-4 py-3.5">Prescribed Weekly Plan & Day</th>
                    <th className="px-4 py-3.5">Plan Compliance</th>
                    <th className="px-4 py-3.5">AI Camera Form</th>
                    <th className="px-4 py-3.5">Duration & Energy</th>
                    <th className="px-4 py-3.5">Executed At</th>
                    <th className="pr-6 py-3.5 text-right">Telemetry</th>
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
                                  {row.completedCount} / {row.prescribedCount} Ex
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
                                <span>{row.durationMins} mins</span>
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
                  <p className="text-xl font-extrabold text-zinc-800 mt-1">{selectedSession.durationMins} mins</p>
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
                    {selectedSession.exercises.map((ex, idx) => (
                      <div
                        key={ex.id || idx}
                        className="bg-white rounded-xl p-3.5 border border-zinc-200/90 shadow-2xs flex items-center justify-between gap-3 hover:border-zinc-300 transition-colors"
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

                        <div className="flex items-center gap-3">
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
                    ))}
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
                      const wasCompleted = (selectedSession.exercises || []).some(
                        (e) => e.exerciseName.toLowerCase() === pex.name.toLowerCase()
                      );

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
                          <span className="font-mono text-[11px] text-zinc-500 flex-shrink-0">
                            {pex.sets}×{pex.reps || 10}
                          </span>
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

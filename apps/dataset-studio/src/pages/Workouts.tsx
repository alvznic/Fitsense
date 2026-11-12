import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  X,
  Dumbbell,
  RefreshCw,
  AlertCircle,
  Clock,
  CheckCircle2,
  Layers,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Info,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
  Activity,
  Award,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';

export interface WorkoutExerciseItem {
  id?: number;
  name: string;
  sets: number;
  reps?: number | null;
  durationSecs?: number | null;
  restSecs: number;
  targetWeight?: string | null;
  notes?: string | null;
}

export interface PerformedExerciseLog {
  id?: number;
  exerciseName: string;
  repsCompleted: number;
  accuracyScore: number;
  completedAt?: string | null;
}

export interface CompletedSessionSummary {
  id: number;
  name: string;
  averageAccuracy: number;
  durationMins: number;
  energyKcal: number;
  completedAt: string;
  exercises?: PerformedExerciseLog[];
}

export interface ScheduledDay {
  id: number;
  day: string;
  dayIndex: number;
  name: string;
  programName?: string | null;
  description?: string;
  exerciseCount: number;
  exercises: WorkoutExerciseItem[];
  performedExercises?: PerformedExerciseLog[];
  completedSessions?: CompletedSessionSummary[];
  status?: string;
  createdAt?: string;
}

export interface AthleteWeeklyProgram {
  id: number;
  customerId?: number;
  name: string;
  athleteName: string;
  email: string;
  gender?: string;
  age?: number;
  weight?: string;
  fitnessLevel: 'Beginner' | 'Intermediate' | 'Advanced' | string;
  goal: string;
  equipment: string[];
  availableDays: string[];
  injuries: string[];
  status: 'Active' | 'Inactive';
  days: ScheduledDay[];
  weeklyDayCount: number;
  totalExercises: number;
  totalCompletedSessions: number;
  averageAccuracy: number;
  createdAt?: string;
  unassignedSessions?: CompletedSessionSummary[];
}

const difficultyBadgeStyle: Record<string, string> = {
  Beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  Intermediate: 'bg-amber-50 text-amber-700 border-amber-200/80',
  Advanced: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Elite: 'bg-purple-50 text-purple-700 border-purple-200/80',
};

const COMMON_EXERCISE_SUGGESTIONS = [
  'Barbell Back Squat',
  'Barbell Bench Press',
  'Barbell Deadlift',
  'Bodyweight Push-Ups',
  'Pull-Up Bar Pull-Ups',
  'Dumbbell Bicep Curls',
  'Dumbbell Lateral Raises',
  'Dumbbell Shoulder Press',
  'Kettlebell Russian Twists',
  'Dumbbell Bulgarian Split Squats',
  'Kettlebell Bulgarian Split Squats',
  'Bodyweight Bulgarian Split Squats',
  'Dumbbell Goblet Squats',
  'Goblet Squats Kettlebell',
  'Barbell Bent Over Row',
  'Bodyweight Bicycle Crunches',
  'Bodyweight Burpees',
  'Bodyweight Mountain Climbers',
  'Bodyweight Calf Raises',
  'Dumbbell Forward Lunges',
  'Kettlebell Forward Lunges',
  'Bodyweight Forward Lunges',
  'Kettlebell Swings',
  'Pull-Up Bar Hanging Leg Raises',
];

const emptyDayForm = {
  day: 'Monday',
  name: '',
  description: '',
  exercises: [
    {
      name: 'Dumbbell Shoulder Press',
      sets: 3,
      reps: 10,
      durationSecs: null,
      restSecs: 60,
      targetWeight: '8 kg (18 lbs)',
      notes: 'Control eccentric descent, avoid arching spine.',
    },
    {
      name: 'Bodyweight Push-Ups',
      sets: 3,
      reps: 12,
      durationSecs: null,
      restSecs: 60,
      targetWeight: 'Bodyweight',
      notes: 'Elbows at 45 degrees, full chest depth.',
    },
  ] as WorkoutExerciseItem[],
};

const PROGRAMS_PER_PAGE = 6;

export const Workouts: React.FC = () => {
  const [programs, setPrograms] = useState<AthleteWeeklyProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active selected day per card: Map of athleteId -> dayName
  const [cardSelectedDay, setCardSelectedDay] = useState<Record<number, string>>({});

  // Search & Filters
  const [search, setSearch] = useState('');
  const [dayFilter, setDayFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [goalFilter, setGoalFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'days' | 'name' | 'sessions'>('newest');

  // Popover filter toggle
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // Modals
  const [viewProgram, setViewProgram] = useState<AthleteWeeklyProgram | null>(null);
  const [viewModalActiveDay, setViewModalActiveDay] = useState<string>('all');

  const [editingDay, setEditingDay] = useState<{ athlete: AthleteWeeklyProgram; day: ScheduledDay } | null>(null);
  const [editForm, setEditForm] = useState(emptyDayForm);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingDay, setDeletingDay] = useState<{ athlete: AthleteWeeklyProgram; day: ScheduledDay } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const resolveProgramName = (rawName?: string, _athleteName = '', goal = '', dayCount = 3) => {
    if (rawName && !rawName.toLowerCase().includes("'s weekly program") && !rawName.toLowerCase().includes('weekly program')) {
      return rawName;
    }
    const g = (goal || '').toLowerCase();
    if (g.includes('muscle') || g.includes('hypertrophy') || g.includes('build')) {
      return dayCount >= 4 ? 'Hypertrophy Upper/Lower Split' : 'Full-Body Muscle Growth';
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
    return 'Full-Body Functional Strength Split';
  };

  // Normalize athlete weekly programs from backend response and merge activity session telemetry
  const normalizeAthletePrograms = (data: any[], activityData: any[] = []): AthleteWeeklyProgram[] => {
    if (!Array.isArray(data) || data.length === 0) return [];

    // Index activity telemetry by athlete identifiers
    const activityByAthlete = new Map<string, any[]>();
    for (const session of activityData) {
      const keys = [
        session.customerId ? String(session.customerId) : null,
        session.email ? session.email.toLowerCase().trim() : null,
        session.user ? session.user.toLowerCase().trim() : null,
      ].filter(Boolean) as string[];

      for (const k of keys) {
        if (!activityByAthlete.has(k)) activityByAthlete.set(k, []);
        activityByAthlete.get(k)!.push(session);
      }
    }

    const getAthleteSessions = (athlete: Partial<AthleteWeeklyProgram>): any[] => {
      const candidateList: any[] = [];
      const cId = athlete.customerId || athlete.id;
      if (cId && activityByAthlete.has(String(cId))) {
        candidateList.push(...activityByAthlete.get(String(cId))!);
      }
      if (athlete.email && activityByAthlete.has(athlete.email.toLowerCase().trim())) {
        candidateList.push(...activityByAthlete.get(athlete.email.toLowerCase().trim())!);
      }
      if (athlete.athleteName && activityByAthlete.has(athlete.athleteName.toLowerCase().trim())) {
        candidateList.push(...activityByAthlete.get(athlete.athleteName.toLowerCase().trim())!);
      }
      const unique = new Map<number, any>();
      for (const s of candidateList) {
        if (!unique.has(s.id)) unique.set(s.id, s);
      }
      return Array.from(unique.values());
    };

    const attachActivityToAthlete = (athlete: AthleteWeeklyProgram) => {
      const athleteSessions = getAthleteSessions(athlete);
      let accTotal = 0;
      let accCount = 0;

      athlete.name = resolveProgramName(athlete.name, athlete.athleteName, athlete.goal, athlete.days.length);

      const matchedSessionIds = new Set<number>();

      for (const day of athlete.days) {
        const normDay = (day.day || '').toLowerCase().trim();

        // Match sessions executed on or assigned to this routine day
        const matchingSessions = athleteSessions.filter((s) => {
          if (s.workoutPlanId && s.workoutPlanId === day.id) return true;
          if (s.scheduledDay && s.scheduledDay.toLowerCase().trim() === normDay) return true;
          if (s.completedAt) {
            const dow = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
              new Date(s.completedAt).getDay()
            ];
            if (dow === normDay) return true;
          }
          const sName = (s.workout || s.plan || '').toLowerCase().trim();
          const dName = (day.name || '').toLowerCase().trim();
          if (sName && dName && (sName.includes(dName) || dName.includes(sName))) return true;
          return false;
        });

        for (const s of matchingSessions) matchedSessionIds.add(s.id);

        const performedMap = new Map<string, PerformedExerciseLog>();
        for (const pEx of day.performedExercises || []) {
          const key = `${pEx.id || pEx.exerciseName}_${pEx.completedAt || ''}`;
          performedMap.set(key, pEx);
        }

        for (const s of matchingSessions) {
          if (typeof s.accuracy === 'number' && s.accuracy > 0) {
            accTotal += s.accuracy;
            accCount++;
          }
          for (const ex of s.exercises || []) {
            const key = `${ex.id || ex.exerciseName}_${s.completedAt || ex.createdAt || ''}`;
            if (!performedMap.has(key)) {
              performedMap.set(key, {
                id: ex.id,
                exerciseName: ex.exerciseName || ex.name || 'Exercise',
                repsCompleted: ex.repsCompleted ?? 10,
                accuracyScore: typeof ex.accuracyScore === 'number' ? ex.accuracyScore : (s.accuracy || 85),
                completedAt: s.completedAt || ex.createdAt || s.date || null,
              });
            }
          }
        }

        const performedList = Array.from(performedMap.values());
        performedList.sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime());
        day.performedExercises = performedList;
      }

      // Collect unmatched sessions (e.g. freestyle or off-day workouts)
      const unmatched = athleteSessions.filter((s) => !matchedSessionIds.has(s.id));
      if (unmatched.length > 0) {
        athlete.unassignedSessions = unmatched.map((s) => ({
          id: s.id,
          name: s.workout || s.plan || 'Freestyle Session',
          averageAccuracy: s.accuracy || 85,
          durationMins: s.durationMins || Math.round((s.durationSecs || 0) / 60),
          energyKcal: s.energyKcal || 0,
          completedAt: s.completedAt || s.date || '',
          exercises: (s.exercises || []).map((ex: any) => ({
            id: ex.id,
            exerciseName: ex.exerciseName || ex.name || 'Exercise',
            repsCompleted: ex.repsCompleted ?? 10,
            accuracyScore: typeof ex.accuracyScore === 'number' ? ex.accuracyScore : (s.accuracy || 85),
            completedAt: s.completedAt || ex.createdAt || s.date || null,
          })),
        }));
      }

      if (athleteSessions.length > 0) {
        athlete.totalCompletedSessions = Math.max(athlete.totalCompletedSessions, athleteSessions.length);
        if (accCount > 0) {
          athlete.averageAccuracy = Math.round(accTotal / accCount);
        }
      }
    };

    const isAlreadyNormalized = data.every((item) => item.athleteName && Array.isArray(item.days));
    if (isAlreadyNormalized) {
      return data.map((item) => {
        const uniqueDaysMap = new Map<string, ScheduledDay>();
        for (const d of item.days) {
          const key = (d.day || '').trim().toLowerCase();
          if (!uniqueDaysMap.has(key) || (d.id && d.id > (uniqueDaysMap.get(key)?.id || 0))) {
            uniqueDaysMap.set(key, d);
          }
        }
        const cleanDays = Array.from(uniqueDaysMap.values());
        cleanDays.sort((a, b) => (a.dayIndex ?? 8) - (b.dayIndex ?? 8));
        const normalized = {
          ...item,
          days: cleanDays,
          weeklyDayCount: cleanDays.length,
          totalExercises: cleanDays.reduce((acc: number, d: any) => acc + (d.exerciseCount || d.exercises?.length || 0), 0),
        };
        attachActivityToAthlete(normalized);
        return normalized;
      });
    }

    const DAY_ORDER: Record<string, number> = {
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
      sunday: 7,
    };

    const athleteMap = new Map<string, AthleteWeeklyProgram>();

    for (const item of data) {
      if (item.athleteName && Array.isArray(item.days)) {
        const key = String(item.id || item.athleteName);
        athleteMap.set(key, item);
        continue;
      }

      const users =
        Array.isArray(item.users) && item.users.length > 0
          ? item.users
          : [{ id: item.id, name: item.name, email: 'No email' }];

      for (const u of users) {
        const athleteKey = String(u.id || u.name);
        if (!athleteMap.has(athleteKey)) {
          athleteMap.set(athleteKey, {
            id: u.id || item.id,
            customerId: u.id || item.id,
            name: resolveProgramName(item.programName, u.name, item.category),
            athleteName: (u.name || 'Athlete').trim(),
            email: u.email || 'No email',
            gender: 'Not specified',
            fitnessLevel: item.difficulty || 'Intermediate',
            goal: item.category || 'Strength & Conditioning',
            equipment: [],
            availableDays: [],
            injuries: [],
            status: item.status || 'Active',
            days: [],
            weeklyDayCount: 0,
            totalExercises: 0,
            totalCompletedSessions: u.completedSessions || 0,
            averageAccuracy: 0,
            createdAt: item.createdAt || new Date().toISOString().split('T')[0],
          });
        }

        const athlete = athleteMap.get(athleteKey)!;
        const rawDay = (item.day || 'Monday').trim();
        const normDay = rawDay.toLowerCase();
        const dayIndex = DAY_ORDER[normDay] ?? 8;

        athlete.days.push({
          id: item.id,
          day: rawDay.charAt(0).toUpperCase() + rawDay.slice(1).toLowerCase(),
          dayIndex,
          name: item.name,
          programName: item.programName || null,
          description: item.description || `${item.name} customized for athlete goals.`,
          exerciseCount: (item.exercises || []).length,
          exercises: item.exercises || [],
          performedExercises: [],
          createdAt: item.createdAt || new Date().toISOString().split('T')[0],
          status: item.status || 'Active',
        });

        if (u.completedSessions) {
          athlete.totalCompletedSessions = Math.max(athlete.totalCompletedSessions, u.completedSessions);
        }
      }
    }

    const result: AthleteWeeklyProgram[] = [];
    for (const athlete of athleteMap.values()) {
      athlete.days.sort((a, b) => a.dayIndex - b.dayIndex);
      athlete.weeklyDayCount = athlete.days.length;
      athlete.totalExercises = athlete.days.reduce((acc, d) => acc + (d.exerciseCount || 0), 0);
      attachActivityToAthlete(athlete);
      result.push(athlete);
    }
    return result;
  };

  const fetchPrograms = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const [workoutsRes, activityRes] = await Promise.allSettled([
        axios.get(`${BACKEND_URL}/admin/workouts`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        }),
        axios.get(`${BACKEND_URL}/admin/activity`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        }),
      ]);

      const workoutsData = workoutsRes.status === 'fulfilled' ? workoutsRes.value.data || [] : [];
      const activityData = activityRes.status === 'fulfilled' ? activityRes.value.data || [] : [];

      setPrograms(normalizeAthletePrograms(workoutsData, activityData));
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load athlete weekly programs';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrograms();
  }, []);

  // Close filter popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter & Search Logic
  const filteredPrograms = useMemo(() => {
    return programs
      .filter((p) => {
        if (!p) return false;
        // Search matches athlete name, email, routine name, or exercise name
        const q = (search || '').toLowerCase().trim();
        const matchesAthlete =
          (p.athleteName || '').toLowerCase().includes(q) ||
          (p.email || '').toLowerCase().includes(q) ||
          (p.goal || '').toLowerCase().includes(q);

        const matchesDayOrExercise = (p.days || []).some((d) => {
          return (
            (d.name || '').toLowerCase().includes(q) ||
            (d.day || '').toLowerCase().includes(q) ||
            (d.exercises || []).some((e) => (e.name || '').toLowerCase().includes(q))
          );
        });

        const matchesSearch = !q || matchesAthlete || matchesDayOrExercise;

        // Day of week filter
        const matchesDay =
          dayFilter === 'All' || (p.days || []).some((d) => (d.day || '').toLowerCase() === dayFilter.toLowerCase());

        // Difficulty filter
        const matchesDifficulty =
          difficultyFilter === 'All' ||
          ((p.fitnessLevel || '').toLowerCase() === difficultyFilter.toLowerCase());

        // Goal filter
        const matchesGoal =
          goalFilter === 'All' || (p.goal || '').toLowerCase().includes(goalFilter.toLowerCase());

        // Status filter
        const matchesStatus = statusFilter === 'All' || p.status === statusFilter;

        return matchesSearch && matchesDay && matchesDifficulty && matchesGoal && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return (b.id || 0) - (a.id || 0);
        }
        if (sortBy === 'days') {
          return (b.weeklyDayCount || 0) - (a.weeklyDayCount || 0);
        }
        if (sortBy === 'name') {
          return (a.athleteName || '').localeCompare(b.athleteName || '');
        }
        if (sortBy === 'sessions') {
          return (b.totalCompletedSessions || 0) - (a.totalCompletedSessions || 0);
        }
        return 0;
      });
  }, [programs, search, dayFilter, difficultyFilter, goalFilter, statusFilter, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filteredPrograms.length / PROGRAMS_PER_PAGE) || 1;
  const paginatedPrograms = useMemo(() => {
    const start = (currentPage - 1) * PROGRAMS_PER_PAGE;
    return filteredPrograms.slice(start, start + PROGRAMS_PER_PAGE);
  }, [filteredPrograms, currentPage]);

  const popoverActiveFilterCount =
    (difficultyFilter !== 'All' ? 1 : 0) +
    (goalFilter !== 'All' ? 1 : 0) +
    (statusFilter !== 'All' ? 1 : 0);

  const clearAllFilters = () => {
    setSearch('');
    setDayFilter('All');
    setDifficultyFilter('All');
    setGoalFilter('All');
    setStatusFilter('All');
    setSortBy('newest');
    setIsFilterOpen(false);
  };

  const hasAnyActiveFilters =
    search.trim() !== '' ||
    dayFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    goalFilter !== 'All' ||
    statusFilter !== 'All' ||
    sortBy !== 'newest';

  // Toggle Athlete Program Status (Active / Inactive)
  const handleToggleStatus = async (athlete: AthleteWeeklyProgram, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextStatus = athlete.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      // Update first plan or athlete map
      if (athlete.days && athlete.days[0]) {
        await axios.patch(
          `${BACKEND_URL}/admin/workouts/${athlete.days[0].id}`,
          { status: nextStatus, name: athlete.days[0].name },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      setPrograms((prev) =>
        prev.map((p) => (p.id === athlete.id ? { ...p, status: nextStatus } : p))
      );
      if (viewProgram && viewProgram.id === athlete.id) {
        setViewProgram({ ...viewProgram, status: nextStatus });
      }
      setToastMessage(`${athlete.athleteName}'s program set to ${nextStatus}.`);
    } catch {
      alert('Failed to update status.');
    }
  };

  // Open Full Week Inspector
  const openView = (athlete: AthleteWeeklyProgram, initialDay?: string) => {
    setViewProgram(athlete);
    setViewModalActiveDay(initialDay || 'all');
  };

  // Open Edit Day Routine
  const openEdit = (athlete: AthleteWeeklyProgram, day: ScheduledDay) => {
    setEditingDay({ athlete, day });
    setEditForm({
      day: day.day,
      name: day.name,
      description: day.description || '',
      exercises: day.exercises.map((e) => ({ ...e })),
    });
  };

  // Save Day Routine Changes
  const handleSaveEdit = async () => {
    if (!editingDay) return;
    setIsSaving(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload = {
        name: editForm.name.trim() || editingDay.day.name,
        description: editForm.description.trim(),
        day: editForm.day,
        exercises: editForm.exercises.map((e, idx) => ({
          name: e.name.trim(),
          sets: Number(e.sets) || 3,
          reps: e.reps !== null && e.reps !== undefined ? Number(e.reps) : 10,
          durationSecs: e.durationSecs !== null && e.durationSecs !== undefined ? Number(e.durationSecs) : null,
          restSecs: Number(e.restSecs) || 60,
          targetWeight: e.targetWeight?.trim() || null,
          notes: e.notes?.trim() || null,
          order: idx + 1,
        })),
      };

      await axios.patch(`${BACKEND_URL}/admin/workouts/${editingDay.day.id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setToastMessage(`Updated ${editingDay.day.day} routine for ${editingDay.athlete.athleteName}!`);
      setEditingDay(null);
      fetchPrograms();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update routine';
      alert(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Day Routine
  const confirmDeleteDay = async () => {
    if (!deletingDay) return;
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.delete(`${BACKEND_URL}/admin/workouts/${deletingDay.day.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setToastMessage(`Removed ${deletingDay.day.day} routine from ${deletingDay.athlete.athleteName}'s program.`);
      setDeletingDay(null);
      fetchPrograms();
    } catch {
      alert('Failed to remove routine.');
    }
  };

  // Add Exercise row in edit form
  const handleAddExerciseRow = () => {
    setEditForm((f) => ({
      ...f,
      exercises: [
        ...f.exercises,
        {
          name: COMMON_EXERCISE_SUGGESTIONS[0],
          sets: 3,
          reps: 10,
          durationSecs: null,
          restSecs: 60,
          targetWeight: 'Bodyweight',
          notes: '',
        },
      ],
    }));
  };

  const handleRemoveExerciseRow = (index: number) => {
    setEditForm((f) => ({
      ...f,
      exercises: f.exercises.filter((_, idx) => idx !== index),
    }));
  };

  const handleExerciseChange = (index: number, field: string, value: any) => {
    setEditForm((f) => {
      const copy = [...f.exercises];
      copy[index] = { ...copy[index], [field]: value };
      return { ...f, exercises: copy };
    });
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-zinc-900 text-white rounded-xl shadow-2xl border border-zinc-700 animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Athlete Weekly Programs</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filteredPrograms.length} Active Athlete Programs
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Personalized multi-day weekly regimens generated by AI, daily split schedules, calibrated target weights, and athlete execution progress.
          </p>
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={fetchPrograms}
            disabled={loading}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            Refresh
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
          <button onClick={fetchPrograms} className="font-semibold underline text-red-600 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ── Progressive Search & Filter Control Bar ── */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Primary Search Input */}
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by athlete name, email, goal, routine, or exercise..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
          </div>

          {/* Day of Week Select */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={dayFilter}
                onChange={(e) => setDayFilter(e.target.value)}
                className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 pl-3 pr-8 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium appearance-none shadow-xs"
              >
                <option value="All">All Days</option>
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday</option>
                <option value="Saturday">Saturday</option>
                <option value="Sunday">Sunday</option>
              </select>
              <Calendar className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Filter Popover Button & Panel */}
          <div className="relative" ref={filterRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer shadow-xs',
                isFilterOpen || popoverActiveFilterCount > 0
                  ? 'bg-[#8B0000]/5 border-[#8B0000]/40 text-[#8B0000]'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300'
              )}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters</span>
              {popoverActiveFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#8B0000] text-white text-[11px] font-bold flex items-center justify-center leading-none">
                  {popoverActiveFilterCount}
                </span>
              )}
            </button>

            {/* Filter Popover Panel */}
            {isFilterOpen && (
              <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-sm bg-white rounded-2xl border border-zinc-200 shadow-xl p-4 sm:p-5 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#8B0000]" />
                    <h4 className="text-sm font-bold text-zinc-900">Filter Programs</h4>
                  </div>
                  {popoverActiveFilterCount > 0 && (
                    <button
                      onClick={() => {
                        setDifficultyFilter('All');
                        setGoalFilter('All');
                        setStatusFilter('All');
                      }}
                      className="text-xs font-semibold text-[#8B0000] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto pr-1">
                  {/* Fitness Level */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Fitness Level</label>
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Fitness Levels</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="Elite">Elite</option>
                    </select>
                  </div>

                  {/* Primary Goal */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Goal</label>
                    <select
                      value={goalFilter}
                      onChange={(e) => setGoalFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Goals</option>
                      <option value="Strength">Strength & Muscle</option>
                      <option value="Endurance">Endurance & Cardio</option>
                      <option value="Hypertrophy">Hypertrophy</option>
                      <option value="Weight Loss">Weight Loss & Tone</option>
                    </select>
                  </div>

                  {/* Status */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Program Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive / Paused</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-xs text-zinc-500 font-medium">
                    {filteredPrograms.length} matching
                  </span>
                  <button
                    onClick={() => setIsFilterOpen(false)}
                    className="px-4 py-1.5 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-colors cursor-pointer"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 pl-3 pr-8 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium appearance-none shadow-xs"
              >
                <option value="newest">Sort: Newest</option>
                <option value="days">Sort: Most Days/Week</option>
                <option value="name">Sort: Athlete Name (A-Z)</option>
                <option value="sessions">Sort: Completed Sessions</option>
              </select>
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* ── Active Filter Chips ── */}
        {hasAnyActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-zinc-100 text-xs">
            <span className="text-zinc-400 font-semibold">Active:</span>

            {search.trim() && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Search: "{search}"
                <button onClick={() => setSearch('')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {dayFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Day: {dayFilter}
                <button onClick={() => setDayFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {difficultyFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Level: {difficultyFilter}
                <button onClick={() => setDifficultyFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {goalFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Goal: {goalFilter}
                <button onClick={() => setGoalFilter('All')} className="hover:text-red-600 p-0.5 rounded cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              onClick={clearAllFilters}
              className="font-bold text-[#8B0000] hover:underline cursor-pointer ml-auto text-xs"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {/* Athlete Weekly Programs Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3 bg-white rounded-2xl border border-zinc-100 shadow-sm">
          <RefreshCw className="w-8 h-8 animate-spin text-[#8B0000]" />
          <p className="text-sm font-medium text-zinc-600">Loading athlete weekly programs...</p>
        </div>
      ) : filteredPrograms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-200 p-16 text-center shadow-sm">
          <Dumbbell className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 mb-1">
            {programs.length === 0 ? 'No workout plans in database' : 'No athlete plans match your filters'}
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto mb-5">
            {programs.length === 0
              ? 'When athletes complete onboarding in the mobile app, Gemini generates their multi-day weekly plan automatically.'
              : 'Try clearing your filters or adjusting your search keywords.'}
          </p>
          {hasAnyActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-all cursor-pointer shadow-sm"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {paginatedPrograms.map((p) => {
              // Determine active selected day on this card
              const daysList = p.days || [];
              const activeDayName = cardSelectedDay[p.id] || daysList[0]?.day || 'Monday';
              const activeDayObj = daysList.find((d) => d.day === activeDayName) || daysList[0];

              const athleteInitials = (p.athleteName || 'Athlete')
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((n) => (n ? n.charAt(0) : ''))
                .slice(0, 2)
                .join('')
                .toUpperCase() || 'A';

              return (
                <div
                  key={p.id}
                  onClick={() => openView(p, activeDayObj?.day)}
                  className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm p-6 flex flex-col justify-between gap-5 hover:shadow-lg hover:border-zinc-300 transition-all group relative overflow-hidden cursor-pointer"
                >
                  <div className="space-y-4">
                    {/* Top: Athlete Avatar & Info */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8B0000] to-rose-700 text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                          {athleteInitials}
                        </div>
                        <div>
                          <h3 className="font-bold text-zinc-900 text-base leading-tight group-hover:text-[#8B0000] transition-colors line-clamp-1">
                            {p.athleteName}
                          </h3>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[9px] font-black uppercase tracking-wider text-rose-800 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/60 flex-shrink-0">
                              WEEKLY PLAN
                            </span>
                            <p className="text-xs font-bold text-[#8B0000] line-clamp-1">{p.name}</p>
                          </div>
                          <p className="text-[11px] text-zinc-400 font-mono line-clamp-1 mt-0.5">{p.email}</p>
                          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                            <span
                              className={cn(
                                'text-[11px] font-semibold px-2 py-0.5 rounded-lg border',
                                difficultyBadgeStyle[p.fitnessLevel] || difficultyBadgeStyle.Intermediate
                              )}
                            >
                              {p.fitnessLevel}
                            </span>
                            <span className="text-[11px] font-semibold text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded-lg border border-zinc-200">
                              {p.goal}
                            </span>
                            {p.weight && (
                              <span className="text-[11px] font-semibold text-zinc-500 bg-zinc-50 px-2 py-0.5 rounded-lg border border-zinc-200">
                                {p.weight}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStatus(p, e);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer shadow-2xs hover:scale-105',
                          p.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200'
                        )}
                        title={`Click to set as ${p.status === 'Active' ? 'Inactive' : 'Active'}`}
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            p.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
                          )}
                        />
                        {p.status}
                      </button>
                    </div>

                    {/* Schedule Overview Metrics */}
                    <div className="grid grid-cols-2 gap-2 bg-zinc-50 rounded-xl p-2.5 border border-zinc-100 text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#8B0000]" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-zinc-400">Schedule</p>
                          <p className="font-bold text-zinc-800">{p.weeklyDayCount} Days / Week</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-blue-600" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-zinc-400">Total Volume</p>
                          <p className="font-bold text-zinc-800">{p.totalExercises} Exercises</p>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Day Chips */}
                    <div>
                      <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider mb-2">
                        Weekly Split (Click Day to Preview)
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {daysList.map((d) => {
                          const isSelected = activeDayObj?.day === d.day;
                          return (
                            <button
                              key={d.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCardSelectedDay((prev) => ({ ...prev, [p.id]: d.day }));
                              }}
                              className={cn(
                                'px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border',
                                isSelected
                                  ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-xs scale-102'
                                  : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900'
                              )}
                            >
                              {d.day.substring(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Day Routine Preview */}
                    {activeDayObj && (
                      <div className="bg-zinc-50/80 rounded-2xl p-3.5 border border-zinc-200/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-200/60 pb-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B0000]">
                              {activeDayObj.day} Daily Plan
                            </span>
                            <h4 className="text-xs font-bold text-zinc-900 truncate">
                              {activeDayObj.name}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {activeDayObj.performedExercises && activeDayObj.performedExercises.length > 0 ? (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                ✓ {activeDayObj.performedExercises.length} Performed
                              </span>
                            ) : null}
                            <span className="text-[11px] font-mono text-zinc-500 bg-white px-2 py-0.5 rounded-md border border-zinc-200 font-semibold">
                              {activeDayObj.exerciseCount} Prescribed
                            </span>
                          </div>
                        </div>

                        {/* Performed Exercises in this Day's Plan */}
                        {activeDayObj.performedExercises && activeDayObj.performedExercises.length > 0 && (
                          <div className="bg-emerald-50/70 rounded-xl p-2.5 border border-emerald-200/80 space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                              <span className="flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Performed in this Plan
                              </span>
                              <span className="text-emerald-700 font-mono">
                                {activeDayObj.performedExercises.length} logs
                              </span>
                            </div>
                            <div className="space-y-1">
                              {activeDayObj.performedExercises.slice(0, 2).map((pEx, pIdx) => (
                                <div
                                  key={pEx.id || pIdx}
                                  className="flex items-center justify-between text-xs bg-white px-2 py-1 rounded-lg border border-emerald-100"
                                >
                                  <span className="font-semibold text-zinc-900 truncate">{pEx.exerciseName}</span>
                                  <div className="flex items-center gap-1.5 text-[11px] font-mono flex-shrink-0">
                                    <span className="font-bold text-zinc-700">{pEx.repsCompleted} reps</span>
                                    <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                      {pEx.accuracyScore}% Form
                                    </span>
                                  </div>
                                </div>
                              ))}
                              {activeDayObj.performedExercises.length > 2 && (
                                <p className="text-[10px] text-emerald-700 font-semibold text-center pt-0.5">
                                  +{activeDayObj.performedExercises.length - 2} more performed in {activeDayObj.day} plan
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Exercise Items List (Compact) */}
                        <div className="space-y-1.5">
                          {(activeDayObj.exercises || []).slice(0, 3).map((ex, exIdx) => (
                            <div
                              key={ex.id || exIdx}
                              className="flex items-center justify-between gap-2 text-xs p-1.5 bg-white rounded-lg border border-zinc-100"
                            >
                              <span className="font-semibold text-zinc-800 truncate flex-1">{ex.name}</span>
                              <div className="flex items-center gap-1.5 text-[11px] font-mono flex-shrink-0 text-zinc-600">
                                <span className="bg-zinc-100 px-1.5 py-0.5 rounded">
                                  {ex.sets}×{ex.reps || '10'}
                                </span>
                                {ex.targetWeight && (
                                  <span className="text-amber-700 font-bold bg-amber-50 border border-amber-200/60 px-1.5 py-0.5 rounded">
                                    {ex.targetWeight}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}

                          {activeDayObj.exercises && activeDayObj.exercises.length > 3 && (
                            <p className="text-[11px] text-zinc-400 font-medium text-center pt-1">
                              +{activeDayObj.exercises.length - 3} more exercises on {activeDayObj.day}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Athlete Compliance & Telemetry */}
                    <div className="flex items-center justify-between text-xs text-zinc-500 px-1 pt-1">
                      <span className="flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-emerald-600" />
                        <strong className="text-zinc-800">{p.totalCompletedSessions}</strong> sessions logged
                      </span>
                      {p.averageAccuracy > 0 && (
                        <span className="flex items-center gap-1 text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Award className="w-3 h-3 text-emerald-600" />
                          {p.averageAccuracy}% Avg Form
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Action Buttons & Press Prompt */}
                  <div className="space-y-2 pt-2 border-t border-zinc-100">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 font-medium group-hover:text-[#8B0000] transition-colors">
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> Tap card to view daily plans & performed exercises
                      </span>
                      <span>&rarr;</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openView(p, activeDayObj?.day);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors border border-zinc-200 cursor-pointer shadow-xs"
                        title="Inspect full weekly schedule and exercises"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Full Week
                      </button>
                      {activeDayObj && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openEdit(p, activeDayObj);
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50/60 hover:bg-blue-100/80 transition-colors border border-blue-200 cursor-pointer shadow-xs"
                          title={`Edit ${activeDayObj.day} Routine`}
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit {activeDayObj.day.substring(0, 3)}
                        </button>
                      )}
                      {activeDayObj && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingDay({ athlete: p, day: activeDayObj });
                          }}
                          className="p-2.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-xs"
                          title={`Remove ${activeDayObj.day} Routine`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-zinc-200">
              <p className="text-xs text-zinc-500">
                Showing{' '}
                <strong className="text-zinc-800">
                  {(currentPage - 1) * PROGRAMS_PER_PAGE + 1}
                </strong>{' '}
                to{' '}
                <strong className="text-zinc-800">
                  {Math.min(currentPage * PROGRAMS_PER_PAGE, filteredPrograms.length)}
                </strong>{' '}
                of <strong className="text-zinc-800">{filteredPrograms.length}</strong> athlete programs
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-xs text-zinc-700 transition-all cursor-pointer shadow-xs"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      onClick={() => setCurrentPage(num)}
                      className={cn(
                        'w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer',
                        currentPage === num
                          ? 'bg-[#8B0000] text-white shadow-sm'
                          : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                      )}
                    >
                      {num}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-xs text-zinc-700 transition-all cursor-pointer shadow-xs"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── View Full Week Program Modal ── */}
      {viewProgram && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#8B0000] text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
                  {(viewProgram.athleteName || 'A').trim().charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#8B0000] text-white text-[10px] font-black uppercase tracking-wider">
                      WEEKLY PROGRAM
                    </span>
                    <h2 className="font-extrabold text-zinc-900 text-lg leading-tight">
                      {viewProgram.name || `${viewProgram.athleteName}'s Weekly Program`}
                    </h2>
                    <span
                      className={cn(
                        'text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border',
                        difficultyBadgeStyle[viewProgram.fitnessLevel] || difficultyBadgeStyle.Intermediate
                      )}
                    >
                      {viewProgram.fitnessLevel}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    Athlete: <strong className="text-zinc-800">{viewProgram.athleteName}</strong> ({viewProgram.email}) · Goal: {viewProgram.goal} · {viewProgram.weeklyDayCount} Days / Week ·{' '}
                    {viewProgram.totalExercises} Prescribed Exercises · {viewProgram.totalCompletedSessions} Sessions Logged
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewProgram(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Day Selector Tabs */}
            <div className="flex items-center gap-2 px-6 pt-4 border-b border-zinc-100 bg-zinc-50/60 overflow-x-auto">
              <button
                onClick={() => setViewModalActiveDay('all')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer border-b-2 whitespace-nowrap',
                  viewModalActiveDay === 'all'
                    ? 'border-[#8B0000] text-[#8B0000] bg-white shadow-xs'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                )}
              >
                <Calendar className="w-3.5 h-3.5" />
                All Days (Full Week)
              </button>

              {(viewProgram.days || []).map((d) => (
                <button
                  key={d.id}
                  onClick={() => setViewModalActiveDay(d.day)}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer border-b-2 whitespace-nowrap',
                    viewModalActiveDay === d.day
                      ? 'border-[#8B0000] text-[#8B0000] bg-white shadow-xs'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800'
                  )}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>{d.day}: <strong className="text-zinc-900">{d.name}</strong></span>
                  {d.performedExercises && d.performedExercises.length > 0 && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      ✓ {d.performedExercises.length}
                    </span>
                  )}
                </button>
              ))}

              {viewProgram.unassignedSessions && viewProgram.unassignedSessions.length > 0 && (
                <button
                  onClick={() => setViewModalActiveDay('extra')}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer border-b-2 whitespace-nowrap',
                    viewModalActiveDay === 'extra'
                      ? 'border-blue-600 text-blue-700 bg-white shadow-xs'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800'
                  )}
                >
                  <Activity className="w-3.5 h-3.5 text-blue-600" />
                  Additional Activity ({viewProgram.unassignedSessions.length})
                </button>
              )}
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Athlete Profile Overview Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Goal</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{viewProgram.goal}</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Fitness Level</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{viewProgram.fitnessLevel}</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Sessions Logged</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{viewProgram.totalCompletedSessions} Sessions</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Average Form</p>
                  <p className="text-sm font-bold text-emerald-700 mt-1">
                    {viewProgram.averageAccuracy > 0 ? `${viewProgram.averageAccuracy}% Accuracy` : 'No sessions yet'}
                  </p>
                </div>
              </div>

              {/* Day-by-Day Routine Cards */}
              <div className="space-y-6">
                {(viewProgram.days || [])
                  .filter((d) => viewModalActiveDay === 'all' || viewModalActiveDay === d.day)
                  .map((day) => (
                    <div
                      key={day.id}
                      className="bg-white rounded-2xl border border-zinc-200/90 shadow-xs p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[#8B0000] text-white text-xs font-black">
                              {day.day} Split
                            </span>
                            <h3 className="text-base font-extrabold text-zinc-900">{day.name}</h3>
                            {viewProgram.name && (
                              <span className="text-[11px] font-bold text-[#8B0000] bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80">
                                Part of {viewProgram.name}
                              </span>
                            )}
                          </div>
                          {day.description && (
                            <p className="text-xs text-zinc-500 mt-1">{day.description}</p>
                          )}
                        </div>

                        <button
                          onClick={() => {
                            setViewProgram(null);
                            openEdit(viewProgram, day);
                          }}
                          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit Routine
                        </button>
                      </div>

                      {/* Exercises He/She Performed Inside this Daily Plan */}
                      {day.performedExercises && day.performedExercises.length > 0 ? (
                        <div className="space-y-3 bg-emerald-50/50 rounded-2xl p-4 border border-emerald-200/80">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </div>
                              <h4 className="text-xs font-black uppercase tracking-wider text-emerald-950">
                                Exercises Performed in this Daily Plan ({day.performedExercises.length})
                              </h4>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
                              Completed Workout Telemetry
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {day.performedExercises.map((pEx, pIdx) => (
                              <div
                                key={pEx.id || pIdx}
                                className="p-3 bg-white rounded-xl border border-emerald-200/90 shadow-2xs flex items-center justify-between gap-3 hover:border-emerald-300 transition-colors"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                                    <p className="font-bold text-zinc-900 text-xs truncate">{pEx.exerciseName}</p>
                                  </div>
                                  {pEx.completedAt && (
                                    <p className="text-[10px] text-zinc-400 font-mono mt-0.5 pl-3">
                                      Performed on {pEx.completedAt.split('T')[0]}
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 flex-shrink-0 text-xs font-mono">
                                  <span className="bg-zinc-100 text-zinc-800 font-extrabold px-2 py-0.5 rounded-md border border-zinc-200">
                                    {pEx.repsCompleted} reps
                                  </span>
                                  <span
                                    className={cn(
                                      'font-extrabold px-2 py-0.5 rounded-md border',
                                      pEx.accuracyScore >= 90
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : pEx.accuracyScore >= 75
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    )}
                                  >
                                    {pEx.accuracyScore}% Form
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5 p-3.5 bg-zinc-50 rounded-xl border border-dashed border-zinc-200 text-xs text-zinc-500">
                          <Info className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                          <span>No completed workouts logged yet for {day.day}'s routine. Prescribed exercises are listed below:</span>
                        </div>
                      )}

                      {/* Prescribed Plan Exercises for this Day */}
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            Prescribed Daily Routine Exercises ({day.exercises?.length || 0})
                          </p>
                          <span className="text-[10px] text-zinc-400 font-medium">Target sets, reps & load</span>
                        </div>

                        {(day.exercises || []).map((ex, exIdx) => (
                          <div
                            key={ex.id || exIdx}
                            className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3">
                              <span className="w-6 h-6 rounded-lg bg-zinc-200 text-zinc-700 font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                                {exIdx + 1}
                              </span>
                              <div>
                                <h5 className="text-sm font-bold text-zinc-900">{ex.name}</h5>
                                {ex.notes && (
                                  <p className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1">
                                    <Info className="w-3 h-3 text-zinc-400" />
                                    <span>{ex.notes}</span>
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 text-xs font-mono flex-wrap sm:flex-nowrap">
                              <span className="bg-white px-2.5 py-1 rounded-lg border border-zinc-200 font-bold text-zinc-800 shadow-2xs">
                                {ex.sets} Sets
                              </span>
                              {ex.reps && (
                                <span className="bg-white px-2.5 py-1 rounded-lg border border-zinc-200 text-zinc-700 shadow-2xs">
                                  {ex.reps} Reps
                                </span>
                              )}
                              {ex.targetWeight && (
                                <span className="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-lg border border-amber-200/80 font-bold shadow-2xs">
                                  {ex.targetWeight}
                                </span>
                              )}
                              <span className="flex items-center gap-1 text-zinc-500 bg-white px-2 py-1 rounded-lg border border-zinc-200 shadow-2xs">
                                <Clock className="w-3 h-3 text-zinc-400" />
                                {ex.restSecs}s rest
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                {/* Additional Logged Athlete Activity (e.g. freestyle or off-schedule sessions) */}
                {(viewModalActiveDay === 'all' || viewModalActiveDay === 'extra') &&
                  viewProgram.unassignedSessions &&
                  viewProgram.unassignedSessions.length > 0 && (
                    <div className="bg-zinc-50 rounded-2xl border border-zinc-200/80 p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200/60 pb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                            <Activity className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-zinc-900">
                              Additional Recorded Sessions ({viewProgram.unassignedSessions.length} Off-Split Workouts)
                            </h4>
                            <p className="text-[11px] text-zinc-500">
                              Workouts completed outside the athlete's scheduled days (e.g. freestyle logging or moved days).
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 shrink-0">
                          Completed Session Telemetry
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {viewProgram.unassignedSessions.flatMap((s) => s.exercises || []).map((pEx, pIdx) => (
                          <div
                            key={pEx.id || pIdx}
                            className="p-3 bg-white rounded-xl border border-zinc-200/90 shadow-2xs flex items-center justify-between gap-3 hover:border-zinc-300 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-zinc-900 text-xs truncate">{pEx.exerciseName}</p>
                              {pEx.completedAt && (
                                <p className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                  Logged on {pEx.completedAt.split('T')[0]}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0 text-xs font-mono">
                              <span className="bg-zinc-100 text-zinc-800 font-extrabold px-2 py-0.5 rounded-md border border-zinc-200">
                                {pEx.repsCompleted} reps
                              </span>
                              <span
                                className={cn(
                                  'font-extrabold px-2 py-0.5 rounded-md border',
                                  pEx.accuracyScore >= 90
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : pEx.accuracyScore >= 75
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                )}
                              >
                                {pEx.accuracyScore}% Form
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end px-6 py-4 border-t border-zinc-100 bg-zinc-50/50">
              <button
                onClick={() => setViewProgram(null)}
                className="px-5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Day Routine Modal ── */}
      {editingDay && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div>
                <h3 className="font-bold text-zinc-900 text-lg">
                  Edit {editingDay.day.day} Routine
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Athlete: {editingDay.athlete.athleteName} ({editingDay.athlete.email})
                </p>
              </div>
              <button
                onClick={() => setEditingDay(null)}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Routine Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  placeholder="e.g. Upper Body Strength & Core"
                  className="w-full text-xs text-zinc-900 placeholder-zinc-400 border border-zinc-200 rounded-xl px-3 py-2.5 bg-zinc-50 focus:outline-none focus:border-[#8B0000]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="Focus areas, tempo cues, or guidance..."
                  className="w-full text-xs text-zinc-900 placeholder-zinc-400 border border-zinc-200 rounded-xl px-3 py-2 bg-zinc-50 focus:outline-none focus:border-[#8B0000]"
                />
              </div>

              {/* Exercises Editor List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-zinc-700 uppercase tracking-wider">
                    Exercises ({editForm.exercises.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleAddExerciseRow}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-zinc-100 text-zinc-800 text-xs font-semibold rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Exercise
                  </button>
                </div>

                <div className="space-y-3">
                  {editForm.exercises.map((ex, idx) => (
                    <div key={idx} className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-700">#{idx + 1} Exercise</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExerciseRow(idx)}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="Remove exercise"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={ex.name}
                          onChange={(e) => handleExerciseChange(idx, 'name', e.target.value)}
                          placeholder="Exercise Name"
                          className="text-xs text-zinc-900 placeholder-zinc-400 border border-zinc-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#8B0000]"
                        />
                        <input
                          type="text"
                          value={ex.targetWeight || ''}
                          onChange={(e) => handleExerciseChange(idx, 'targetWeight', e.target.value)}
                          placeholder="Target Weight (e.g. 10 kg / Bodyweight)"
                          className="text-xs placeholder-zinc-400 border border-zinc-200 rounded-lg px-2.5 py-1.5 bg-white text-amber-700 font-semibold focus:outline-none focus:border-[#8B0000]"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="text-[10px] text-zinc-400 font-bold block mb-0.5">Sets</label>
                          <input
                            type="number"
                            value={ex.sets}
                            onChange={(e) => handleExerciseChange(idx, 'sets', Number(e.target.value))}
                            className="w-full border border-zinc-200 rounded-lg px-2 py-1 bg-white text-zinc-900 font-mono focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-zinc-400 font-bold block mb-0.5">Reps</label>
                          <input
                            type="number"
                            value={ex.reps ?? 10}
                            onChange={(e) => handleExerciseChange(idx, 'reps', Number(e.target.value))}
                            className="w-full border border-zinc-200 rounded-lg px-2 py-1 bg-white text-zinc-900 font-mono focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-zinc-400 font-bold block mb-0.5">Rest (sec)</label>
                          <input
                            type="number"
                            value={ex.restSecs}
                            onChange={(e) => handleExerciseChange(idx, 'restSecs', Number(e.target.value))}
                            className="w-full border border-zinc-200 rounded-lg px-2 py-1 bg-white text-zinc-900 font-mono focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        value={ex.notes || ''}
                        onChange={(e) => handleExerciseChange(idx, 'notes', e.target.value)}
                        placeholder="Form cues or notes..."
                        className="w-full text-xs border border-zinc-200 rounded-lg px-2.5 py-1 bg-white text-zinc-600"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-100 bg-zinc-50/50">
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={isSaving}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#8B0000] hover:bg-[#720000] rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Routine'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Day Routine Confirmation Modal ── */}
      {deletingDay && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 border border-zinc-100 animate-in zoom-in-95 duration-150 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900">
                Remove {deletingDay.day.day} Routine?
              </h3>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                Are you sure you want to remove <strong>"{deletingDay.day.name}"</strong> from{' '}
                <strong>{deletingDay.athlete.athleteName}</strong>'s weekly program?
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingDay(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteDay}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all shadow-sm cursor-pointer"
              >
                Delete Routine
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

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
  Users as UsersIcon,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Info,
  Timer,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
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

export interface WorkoutTemplateUser {
  id: number;
  name: string;
  email: string;
  status: string;
  dateStarted: string;
  completedSessions?: number;
  completionProgress: string;
}

export interface WorkoutTemplate {
  id: number;
  name: string;
  category: string;
  day?: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  duration?: string;
  targetMuscle: string;
  exerciseCount: number;
  userCount: number;
  status: 'Active' | 'Inactive';
  description?: string;
  exercises?: WorkoutExerciseItem[];
  users?: WorkoutTemplateUser[];
  createdAt?: string;
}

const difficultyBadgeStyle = {
  Beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  Intermediate: 'bg-amber-50 text-amber-700 border-amber-200/80',
  Advanced: 'bg-rose-50 text-rose-700 border-rose-200/80',
};

const COMMON_EXERCISE_SUGGESTIONS = [
  'Barbell Back Squat',
  'Barbell Bench Press',
  'Barbell Deadlift',
  'Bodyweight Push-Ups',
  'Pull-Up',
  'Dumbbell Bicep Curls',
  'Dumbbell Lateral Raises',
  'Dumbbell Shoulder Press',
  'Kettlebell Russian Twists',
  'Bulgarian Split Squats',
  'Goblet Squats Kettlebell',
  'Barbell Bent-Over Row',
  'Bicycle Crunches',
  'Burpees',
  'Mountain Climbers',
  'Dips',
  'Jumping Jacks',
  'Cat-Cow Mobility Stretch',
  'Hamstring & Hip Flexor Stretch Flow',
];

const emptyWorkoutForm = {
  name: '',
  category: 'Upper Body',
  difficulty: 'Intermediate' as 'Beginner' | 'Intermediate' | 'Advanced',
  duration: '45 mins',
  targetMuscle: 'Chest, Shoulders, Triceps',
  status: 'Active' as 'Active' | 'Inactive',
  description: '',
  exercises: [
    {
      name: 'Barbell Bench Press',
      sets: 4,
      reps: 10,
      durationSecs: null,
      restSecs: 90,
      targetWeight: '60kg',
      notes: 'Full chest contact, elbows at 45-degree angle.',
    },
    {
      name: 'Push-Up',
      sets: 3,
      reps: 15,
      durationSecs: null,
      restSecs: 60,
      targetWeight: 'Bodyweight',
      notes: 'Keep core tight and maintain flat lumbar spine.',
    },
  ] as WorkoutExerciseItem[],
};

const TEMPLATES_PER_PAGE = 6;
const MODAL_USERS_PER_PAGE = 5;

export const Workouts: React.FC = () => {
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter State
  const [search, setSearch] = useState('');
  const [dayFilter, setDayFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [targetMuscleFilter, setTargetMuscleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [usageFilter, setUsageFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'most_used' | 'name' | 'exercises'>('most_used');

  // Filter Popover Open State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Pagination State for Templates
  const [currentPage, setCurrentPage] = useState(1);

  // Modal State
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<WorkoutTemplate | null>(null);
  const [form, setForm] = useState(emptyWorkoutForm);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deletingWorkout, setDeletingWorkout] = useState<WorkoutTemplate | null>(null);

  // Modal Sub-table User Search & Pagination (for View Modal)
  const [modalUserSearch, setModalUserSearch] = useState('');
  const [modalUserPage, setModalUserPage] = useState(1);

  // Active view tab inside View modal: 'exercises' or 'users'
  const [viewTab, setViewTab] = useState<'exercises' | 'users'>('exercises');

  const fetchWorkouts = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/workouts`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      setWorkouts(res.data || []);
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load workout templates';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkouts();
  }, []);

  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  // Click outside to close filter popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    if (isFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFilterOpen]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, dayFilter, categoryFilter, difficultyFilter, targetMuscleFilter, statusFilter, usageFilter, sortBy]);

  // Reset modal user page when selected modal template or search changes
  useEffect(() => {
    setModalUserPage(1);
    setModalUserSearch('');
    setViewTab('exercises');
  }, [selected, modalMode]);

  // Calculate number of active filters in popover
  const popoverActiveFilterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'All') count++;
    if (difficultyFilter !== 'All') count++;
    if (targetMuscleFilter !== 'All') count++;
    if (statusFilter !== 'All') count++;
    if (usageFilter !== 'All') count++;
    return count;
  }, [categoryFilter, difficultyFilter, targetMuscleFilter, statusFilter, usageFilter]);

  // Filter and Sort Workout Templates
  const filteredWorkouts = useMemo(() => {
    return workouts
      .filter((w) => {
        const query = search.toLowerCase().trim();
        const matchSearch =
          !query ||
          w.name.toLowerCase().includes(query) ||
          w.category.toLowerCase().includes(query) ||
          w.targetMuscle.toLowerCase().includes(query) ||
          (w.description && w.description.toLowerCase().includes(query)) ||
          (w.exercises && w.exercises.some((e) => e.name.toLowerCase().includes(query)));

        const matchDay =
          dayFilter === 'All' ||
          (w.day && w.day.toLowerCase() === dayFilter.toLowerCase()) ||
          w.category.toLowerCase() === dayFilter.toLowerCase();

        const matchCategory =
          categoryFilter === 'All' ||
          w.category.toLowerCase() === categoryFilter.toLowerCase() ||
          (w.day && w.day.toLowerCase() === categoryFilter.toLowerCase());

        const matchDifficulty =
          difficultyFilter === 'All' || w.difficulty.toLowerCase() === difficultyFilter.toLowerCase();

        const matchMuscle =
          targetMuscleFilter === 'All' ||
          w.targetMuscle.toLowerCase().includes(targetMuscleFilter.toLowerCase());

        const matchStatus =
          statusFilter === 'All' || (w.status || 'Active').toLowerCase() === statusFilter.toLowerCase();

        const matchUsage =
          usageFilter === 'All' ||
          (usageFilter === 'high' && (w.userCount || 0) >= 50) ||
          (usageFilter === 'moderate' && (w.userCount || 0) >= 10 && (w.userCount || 0) < 50) ||
          (usageFilter === 'low' && (w.userCount || 0) > 0 && (w.userCount || 0) < 10) ||
          (usageFilter === 'unused' && (w.userCount || 0) === 0);

        return matchSearch && matchDay && matchCategory && matchDifficulty && matchMuscle && matchStatus && matchUsage;
      })
      .sort((a, b) => {
        if (sortBy === 'most_used') {
          return (b.userCount || 0) - (a.userCount || 0);
        }
        if (sortBy === 'newest') {
          return (b.id || 0) - (a.id || 0);
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'exercises') {
          return (b.exerciseCount || 0) - (a.exerciseCount || 0);
        }
        return 0;
      });
  }, [workouts, search, dayFilter, categoryFilter, difficultyFilter, targetMuscleFilter, statusFilter, usageFilter, sortBy]);

  // Paginated Templates
  const totalPages = Math.max(1, Math.ceil(filteredWorkouts.length / TEMPLATES_PER_PAGE));
  const paginatedWorkouts = useMemo(() => {
    const start = (currentPage - 1) * TEMPLATES_PER_PAGE;
    return filteredWorkouts.slice(start, start + TEMPLATES_PER_PAGE);
  }, [filteredWorkouts, currentPage]);

  // Modal: Users Using This Workout filtered and paginated
  const filteredModalUsers = useMemo(() => {
    if (!selected || !selected.users) return [];
    const q = modalUserSearch.toLowerCase().trim();
    if (!q) return selected.users;
    return selected.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.status.toLowerCase().includes(q)
    );
  }, [selected, modalUserSearch]);

  const modalUserTotalPages = Math.max(1, Math.ceil(filteredModalUsers.length / MODAL_USERS_PER_PAGE));
  const paginatedModalUsers = useMemo(() => {
    const start = (modalUserPage - 1) * MODAL_USERS_PER_PAGE;
    return filteredModalUsers.slice(start, start + MODAL_USERS_PER_PAGE);
  }, [filteredModalUsers, modalUserPage]);

  // Modal Handlers
  const openAdd = () => {
    setForm({
      name: '',
      category: 'Upper Body',
      difficulty: 'Intermediate',
      duration: '45 mins',
      targetMuscle: 'Chest, Arms, Shoulders',
      status: 'Active',
      description: '',
      exercises: [
        {
          name: 'Barbell Bench Press',
          sets: 4,
          reps: 10,
          durationSecs: null,
          restSecs: 90,
          targetWeight: '50kg',
          notes: 'Lower bar to mid-chest with controlled descent.',
        },
        {
          name: 'Incline Dumbbell Press',
          sets: 3,
          reps: 12,
          durationSecs: null,
          restSecs: 60,
          targetWeight: '20kg',
          notes: 'Focus on upper pectoral squeeze at peak.',
        },
      ],
    });
    setModalMode('add');
  };

  const openEdit = (w: WorkoutTemplate) => {
    setSelected(w);
    setForm({
      name: w.name,
      category: w.category || 'Upper Body',
      difficulty: w.difficulty || 'Intermediate',
      duration: w.duration || '45 mins',
      targetMuscle: w.targetMuscle || 'Full Body',
      status: w.status || 'Active',
      description: w.description || '',
      exercises:
        w.exercises && w.exercises.length > 0
          ? w.exercises.map((e) => ({ ...e }))
          : [
              {
                name: 'Barbell Bench Press',
                sets: 3,
                reps: 10,
                durationSecs: null,
                restSecs: 60,
                targetWeight: '40kg',
                notes: 'Controlled tempo',
              },
            ],
    });
    setModalMode('edit');
  };

  const openView = (w: WorkoutTemplate) => {
    setSelected(w);
    setModalMode('view');
  };

  const closeModal = () => {
    setModalMode(null);
    setSelected(null);
  };

  // Exercise Builder Helpers inside Add/Edit Modal
  const addExerciseRow = () => {
    setForm((f) => ({
      ...f,
      exercises: [
        ...f.exercises,
        {
          name: 'Bicep Curl',
          sets: 3,
          reps: 12,
          durationSecs: null,
          restSecs: 60,
          targetWeight: '12kg',
          notes: 'Keep elbows pinned to ribcage.',
        },
      ],
    }));
  };

  const removeExerciseRow = (idx: number) => {
    if (form.exercises.length <= 1) {
      alert('A workout template must have at least one exercise.');
      return;
    }
    setForm((f) => ({
      ...f,
      exercises: f.exercises.filter((_, i) => i !== idx),
    }));
  };

  const moveExercise = (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= form.exercises.length) return;
    setForm((f) => {
      const copy = [...f.exercises];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return { ...f, exercises: copy };
    });
  };

  const updateExerciseRow = (idx: number, field: keyof WorkoutExerciseItem, value: any) => {
    setForm((f) => {
      const copy = [...f.exercises];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...f, exercises: copy };
    });
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      alert('Please enter a workout template name.');
      return;
    }
    if (form.exercises.length === 0) {
      alert('Please add at least one exercise to the template.');
      return;
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload = {
        name: form.name.trim(),
        category: form.category,
        day: form.category,
        difficulty: form.difficulty,
        duration: form.duration || '45 mins',
        status: form.status,
        targetMuscle: form.targetMuscle.trim(),
        description: form.description.trim(),
        exercises: form.exercises.map((ex) => ({
          name: ex.name.trim() || 'Exercise',
          sets: Number(ex.sets) || 3,
          reps: ex.reps ? Number(ex.reps) : null,
          durationSecs: ex.durationSecs ? Number(ex.durationSecs) : null,
          restSecs: Number(ex.restSecs) || 60,
          targetWeight: ex.targetWeight ? String(ex.targetWeight).trim() : null,
          notes: ex.notes ? String(ex.notes).trim() : null,
        })),
      };

      if (modalMode === 'add') {
        await axios.post(`${BACKEND_URL}/admin/workouts`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setToastMessage(`Workout template "${form.name}" created successfully!`);
      } else if (modalMode === 'edit' && selected) {
        await axios.patch(`${BACKEND_URL}/admin/workouts/${selected.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setWorkouts((prev) =>
          prev.map((item) =>
            item.id === selected.id
              ? {
                  ...item,
                  name: form.name.trim(),
                  category: form.category,
                  day: form.category,
                  difficulty: form.difficulty,
                  duration: form.duration || '45 mins',
                  status: form.status,
                  targetMuscle: form.targetMuscle.trim(),
                  description: form.description.trim(),
                }
              : item
          )
        );
        setToastMessage(`Workout template "${form.name}" updated successfully!`);
      }
      closeModal();
      fetchWorkouts();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save workout template';
      alert(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (w: WorkoutTemplate, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextStatus: 'Active' | 'Inactive' = (w.status || 'Active') === 'Active' ? 'Inactive' : 'Active';

    // Update local state immediately
    setWorkouts((prev) =>
      prev.map((item) => (item.id === w.id ? { ...item, status: nextStatus } : item))
    );
    if (selected && selected.id === w.id) {
      setSelected((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
    setToastMessage(`Workout "${w.name}" marked as ${nextStatus}.`);

    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.patch(
        `${BACKEND_URL}/admin/workouts/${w.id}`,
        { status: nextStatus, name: w.name },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {
      // Revert if network error
      fetchWorkouts();
    }
  };

  const confirmDelete = async () => {
    if (!deletingWorkout) return;
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.delete(`${BACKEND_URL}/admin/workouts/${deletingWorkout.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setWorkouts((prev) => prev.filter((w) => w.id !== deletingWorkout.id));
      setToastMessage(`Workout template "${deletingWorkout.name}" deleted.`);
      setDeletingWorkout(null);
    } catch (err: any) {
      alert('Failed to delete workout template.');
    }
  };

  const clearAllFilters = () => {
    setSearch('');
    setDayFilter('All');
    setCategoryFilter('All');
    setDifficultyFilter('All');
    setTargetMuscleFilter('All');
    setStatusFilter('All');
    setUsageFilter('All');
    setSortBy('most_used');
    setIsFilterOpen(false);
  };

  const hasAnyActiveFilters =
    search.trim() !== '' ||
    dayFilter !== 'All' ||
    categoryFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    targetMuscleFilter !== 'All' ||
    statusFilter !== 'All' ||
    usageFilter !== 'All' ||
    sortBy !== 'most_used';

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
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Workouts & Routines</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filteredWorkouts.length} Workout Templates
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Manage reusable workout blueprints, exercise sequences, and athlete program adoption.
          </p>
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={fetchWorkouts}
            disabled={loading}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            Refresh
          </button>
          <button
            onClick={openAdd}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 bg-[#8B0000] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#720000] active:scale-[0.98] transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Workout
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
          <button onClick={fetchWorkouts} className="font-semibold underline text-red-600 cursor-pointer">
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
              placeholder="Search by workout name, target muscle, or exercise..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
          </div>

          {/* Schedule / Day Compact Select */}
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
                <option value="Daily">Daily</option>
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
                    <h4 className="text-sm font-bold text-zinc-900">Filter Workouts</h4>
                  </div>
                  {popoverActiveFilterCount > 0 && (
                    <button
                      onClick={() => {
                        setCategoryFilter('All');
                        setTargetMuscleFilter('All');
                        setDifficultyFilter('All');
                        setStatusFilter('All');
                        setUsageFilter('All');
                      }}
                      className="text-xs font-semibold text-[#8B0000] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto pr-1">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Category</label>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Categories</option>
                      <option value="Upper Body">Upper Body</option>
                      <option value="Lower Body">Lower Body</option>
                      <option value="Core & Abs">Core & Abs</option>
                      <option value="HIIT / Cardio">HIIT / Cardio</option>
                      <option value="Full Body">Full Body</option>
                      <option value="Strength">Strength</option>
                    </select>
                  </div>

                  {/* Target Muscle Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Target Muscle</label>
                    <select
                      value={targetMuscleFilter}
                      onChange={(e) => setTargetMuscleFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Target Muscles</option>
                      <option value="Chest">Chest Focus</option>
                      <option value="Arm">Arms / Biceps / Triceps</option>
                      <option value="Leg">Legs / Quads / Hamstrings</option>
                      <option value="Back">Back / Lats</option>
                      <option value="Core">Core / Abs</option>
                      <option value="Shoulder">Shoulders / Delts</option>
                    </select>
                  </div>

                  {/* Difficulty Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Difficulty</label>
                    <select
                      value={difficultyFilter}
                      onChange={(e) => setDifficultyFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Difficulties</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>

                  {/* Status Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>

                  {/* Usage Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Usage / Adoption</label>
                    <select
                      value={usageFilter}
                      onChange={(e) => setUsageFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Usage Levels</option>
                      <option value="high">High Adoption (50+ Athletes)</option>
                      <option value="moderate">Moderate Adoption (10 - 49 Athletes)</option>
                      <option value="low">Low Adoption (1 - 9 Athletes)</option>
                      <option value="unused">Unused / New (0 Athletes)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-xs text-zinc-400">
                    {filteredWorkouts.length} matching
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
                <option value="most_used">Sort: Most Used</option>
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: Name (A-Z)</option>
                <option value="exercises">Sort: Exercise Count</option>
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
                <button
                  onClick={() => setSearch('')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {dayFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Day: {dayFilter}
                <button
                  onClick={() => setDayFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {categoryFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Category: {categoryFilter}
                <button
                  onClick={() => setCategoryFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {targetMuscleFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Target: {targetMuscleFilter}
                <button
                  onClick={() => setTargetMuscleFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {difficultyFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Difficulty: {difficultyFilter}
                <button
                  onClick={() => setDifficultyFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {statusFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Status: {statusFilter}
                <button
                  onClick={() => setStatusFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {usageFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Usage:{' '}
                {usageFilter === 'high'
                  ? '50+ Athletes'
                  : usageFilter === 'moderate'
                  ? '10-49 Athletes'
                  : usageFilter === 'low'
                  ? '1-9 Athletes'
                  : 'Unused'}
                <button
                  onClick={() => setUsageFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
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

      {/* Workout Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3 bg-white rounded-2xl border border-zinc-100 shadow-sm">
          <RefreshCw className="w-8 h-8 animate-spin text-[#8B0000]" />
          <p className="text-sm font-medium text-zinc-600">Loading workout templates...</p>
        </div>
      ) : filteredWorkouts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-200 p-16 text-center shadow-sm">
          <Dumbbell className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 mb-1">
            {workouts.length === 0
              ? 'No workout templates in database'
              : 'No workout templates match your criteria'}
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto mb-5">
            {workouts.length === 0
              ? 'Create standard reusable workout routines that your athletes can train with.'
              : 'Try clearing your filters or adjusting search keywords.'}
          </p>
          <button
            onClick={workouts.length === 0 ? openAdd : clearAllFilters}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-all cursor-pointer shadow-sm"
          >
            {workouts.length === 0 ? (
              <>
                <Plus className="w-3.5 h-3.5" /> Create First Workout Template
              </>
            ) : (
              'Reset Filters'
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {paginatedWorkouts.map((w) => (
              <div
                key={w.id}
                className="bg-white rounded-2xl border border-zinc-100 shadow-sm p-6 flex flex-col justify-between gap-5 hover:shadow-md hover:border-zinc-200 transition-all group relative overflow-hidden"
              >
                <div>
                  {/* Top Status & Difficulty Tags */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[#8B0000]/10 flex items-center justify-center text-[#8B0000] flex-shrink-0 group-hover:scale-105 transition-transform">
                        <Dumbbell className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-zinc-900 text-base leading-tight group-hover:text-[#8B0000] transition-colors line-clamp-1">
                          {w.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs font-semibold text-zinc-600 bg-zinc-100 px-2.5 py-0.5 rounded-lg">
                            {w.category}
                          </span>
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border',
                              difficultyBadgeStyle[w.difficulty] || difficultyBadgeStyle.Intermediate
                            )}
                          >
                            {w.difficulty}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleToggleStatus(w, e)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95',
                        (w.status || 'Active') === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100'
                          : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200'
                      )}
                      title={`Click to set as ${(w.status || 'Active') === 'Active' ? 'Inactive' : 'Active'}`}
                    >
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full',
                          (w.status || 'Active') === 'Active'
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-zinc-400'
                        )}
                      />
                      {w.status || 'Active'}
                    </button>
                  </div>

                  {/* Target Muscle & Duration */}
                  <div className="space-y-1 mb-3">
                    {w.targetMuscle && (
                      <div className="text-xs text-zinc-600 font-medium flex items-center gap-1.5">
                        <span className="text-zinc-400 font-semibold">Target:</span>
                        <span className="text-zinc-800 line-clamp-1">{w.targetMuscle}</span>
                      </div>
                    )}
                    <div className="text-xs text-zinc-500 font-medium flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Duration: {w.duration || '45 mins'}</span>
                    </div>
                  </div>

                  {w.description && (
                    <p className="text-xs text-zinc-500 line-clamp-2 mb-4 leading-relaxed">
                      {w.description}
                    </p>
                  )}

                  {/* Metrics Badges: Exercises Count & Users Using This Workout */}
                  <div className="grid grid-cols-2 gap-2.5 bg-zinc-50 rounded-xl p-3 border border-zinc-100">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-white border border-zinc-200/80 flex items-center justify-center text-zinc-600 shadow-xs">
                        <Layers className="w-3.5 h-3.5 text-[#8B0000]" />
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider">Exercises</p>
                        <p className="text-xs font-bold text-zinc-800">{w.exerciseCount} Exercises</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-white border border-zinc-200/80 flex items-center justify-center text-zinc-600 shadow-xs">
                        <UsersIcon className="w-3.5 h-3.5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider">Adoption</p>
                        <p className="text-xs font-bold text-zinc-800">
                          {w.userCount} {w.userCount === 1 ? 'User' : 'Users'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="flex items-center gap-2 pt-3 border-t border-zinc-100">
                  <button
                    onClick={() => openView(w)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors border border-zinc-200 cursor-pointer shadow-xs"
                    title="View Workout Details & User Table"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  <button
                    onClick={() => openEdit(w)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50/60 hover:bg-blue-100/80 transition-colors border border-blue-200 cursor-pointer shadow-xs"
                    title="Edit Routine & Exercises"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => setDeletingWorkout(w)}
                    className="p-2.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-xs"
                    title="Delete Workout Template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Main Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 px-2 text-sm text-zinc-500">
              <p>
                Showing{' '}
                <strong className="text-zinc-800">
                  {(currentPage - 1) * TEMPLATES_PER_PAGE + 1}
                </strong>{' '}
                to{' '}
                <strong className="text-zinc-800">
                  {Math.min(currentPage * TEMPLATES_PER_PAGE, filteredWorkouts.length)}
                </strong>{' '}
                of <strong className="text-zinc-800">{filteredWorkouts.length}</strong> workout templates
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

      {/* ── View Workout Modal ── */}
      {modalMode === 'view' && selected && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center flex-shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-bold text-zinc-900 text-lg leading-tight">{selected.name}</h2>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(selected)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer shadow-2xs hover:scale-105',
                        (selected.status || 'Active') === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100'
                          : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200'
                      )}
                      title={`Click to switch to ${(selected.status || 'Active') === 'Active' ? 'Inactive' : 'Active'}`}
                    >
                      <span
                        className={cn(
                          'w-1.5 h-1.5 rounded-full',
                          (selected.status || 'Active') === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'
                        )}
                      />
                      {selected.status || 'Active'}
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {selected.category} · {selected.difficulty} · {selected.duration || '45 mins'} · {selected.exerciseCount} Exercises ·{' '}
                    {selected.userCount} {selected.userCount === 1 ? 'User' : 'Users'}
                  </p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* View Modal Navigation Tabs */}
            <div className="flex items-center gap-2 px-6 pt-4 border-b border-zinc-100 bg-zinc-50/60">
              <button
                onClick={() => setViewTab('exercises')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer border-b-2',
                  viewTab === 'exercises'
                    ? 'border-[#8B0000] text-[#8B0000] bg-white shadow-xs'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                Exercise Routine ({selected.exercises?.length || 0})
              </button>
              <button
                onClick={() => setViewTab('users')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-t-xl transition-all cursor-pointer border-b-2',
                  viewTab === 'users'
                    ? 'border-[#8B0000] text-[#8B0000] bg-white shadow-xs'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                )}
              >
                <UsersIcon className="w-3.5 h-3.5" />
                View Users ({selected.users?.length || 0})
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {viewTab === 'exercises' ? (
                <>
                  {/* Overview Stat Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                      <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Category</p>
                      <p className="text-sm font-bold text-zinc-800 mt-1">{selected.category}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                      <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Difficulty</p>
                      <p className="text-sm font-bold text-zinc-800 mt-1">{selected.difficulty}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                      <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Duration</p>
                      <p className="text-sm font-bold text-zinc-800 mt-1">{selected.duration || '45 mins'}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-2xl p-3.5 border border-zinc-100">
                      <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Target Muscle</p>
                      <p className="text-sm font-bold text-zinc-800 mt-1 truncate">{selected.targetMuscle}</p>
                    </div>
                  </div>

                  {/* Description */}
                  {selected.description && (
                    <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-100">
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-wide mb-1">Description</p>
                      <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">{selected.description}</p>
                    </div>
                  )}

                  {/* Exercise Breakdown */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#8B0000]" />
                        Exercise List ({selected.exercises?.length || 0})
                      </h4>
                    </div>

                    <div className="space-y-2.5">
                      {selected.exercises && selected.exercises.length > 0 ? (
                        selected.exercises.map((ex, idx) => (
                          <div
                            key={ex.id || idx}
                            className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-100/60 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <span className="w-7 h-7 rounded-xl bg-[#8B0000]/10 text-[#8B0000] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div>
                                <h5 className="text-sm font-bold text-zinc-900">{ex.name}</h5>
                                {ex.notes && (
                                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                                    <Info className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                                    <span>{ex.notes}</span>
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 text-xs font-mono flex-wrap sm:flex-nowrap">
                              <span className="bg-white px-3 py-1 rounded-lg border border-zinc-200 font-bold text-zinc-800 shadow-xs">
                                {ex.sets} Sets
                              </span>
                              {ex.reps && (
                                <span className="bg-white px-3 py-1 rounded-lg border border-zinc-200 text-zinc-700 shadow-xs">
                                  {ex.reps} Reps
                                </span>
                              )}
                              {ex.targetWeight && (
                                <span className="bg-white px-3 py-1 rounded-lg border border-zinc-200 text-amber-700 font-bold shadow-xs">
                                  {ex.targetWeight}
                                </span>
                              )}
                              <span className="flex items-center gap-1 text-zinc-500 bg-white px-2.5 py-1 rounded-lg border border-zinc-200 shadow-xs">
                                <Clock className="w-3 h-3 text-zinc-400" />
                                {ex.restSecs}s rest
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-zinc-400 italic">No exercises configured for this workout.</p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                /* ── Users Using This Workout Table ── */
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
                        <UsersIcon className="w-4 h-4 text-blue-600" />
                        Users Using This Workout ({selected.users?.length || 0})
                      </h4>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Athletes currently assigned or actively training with this template.
                      </p>
                    </div>

                    {selected.users && selected.users.length > 0 && (
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="Search assigned users..."
                          value={modalUserSearch}
                          onChange={(e) => {
                            setModalUserSearch(e.target.value);
                            setModalUserPage(1);
                          }}
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:outline-none focus:border-[#8B0000]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Users Table */}
                  <div className="overflow-x-auto border border-zinc-200 rounded-2xl bg-white shadow-xs">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                        <tr>
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Date Started</th>
                          <th className="px-4 py-3 text-right">Completion Progress</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 text-zinc-700">
                        {paginatedModalUsers.length > 0 ? (
                          paginatedModalUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-zinc-50/80 transition-colors">
                              <td className="px-4 py-3 font-bold text-zinc-900 flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-600 font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                                  {u.name.charAt(0)}
                                </div>
                                <span className="truncate">{u.name}</span>
                              </td>
                              <td className="px-4 py-3 text-zinc-500 truncate font-mono text-[11px]">
                                {u.email}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={cn(
                                    'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                    u.status === 'Active'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : u.status === 'Completed'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                                  )}
                                >
                                  {u.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-zinc-500 font-mono text-[11px]">
                                {u.dateStarted}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold text-zinc-800">
                                {u.completionProgress}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                              {selected.users && selected.users.length > 0
                                ? 'No users match your search query.'
                                : 'No athlete users have been assigned to this workout template yet.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Modal User Pagination */}
                  {modalUserTotalPages > 1 && (
                    <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
                      <span>
                        Page {modalUserPage} of {modalUserTotalPages} ({filteredModalUsers.length} total users)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setModalUserPage((p) => Math.max(1, p - 1))}
                          disabled={modalUserPage === 1}
                          className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setModalUserPage((p) => Math.min(modalUserTotalPages, p + 1))}
                          disabled={modalUserPage === modalUserTotalPages}
                          className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-100 bg-zinc-50/50">
              <button
                onClick={() => {
                  closeModal();
                  openEdit(selected);
                }}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100 transition-all cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Template
              </button>
              <button
                type="button"
                onClick={closeModal}
                className="px-5 py-2 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add / Edit Workout Template Modal ── */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-zinc-900 text-lg">
                    {modalMode === 'add' ? 'Create Workout Template' : `Edit "${selected?.name}"`}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Define reusable training routines, target muscles, and exercises.
                  </p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Template Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Workout Template Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Upper Body & Arm Builder"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all font-medium cursor-pointer"
                  >
                    <option value="Upper Body">Upper Body</option>
                    <option value="Lower Body">Lower Body</option>
                    <option value="Core & Abs">Core & Abs</option>
                    <option value="HIIT / Cardio">HIIT / Cardio</option>
                    <option value="Full Body">Full Body</option>
                    <option value="Strength">Strength</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Difficulty</label>
                  <select
                    value={form.difficulty}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        difficulty: e.target.value as 'Beginner' | 'Intermediate' | 'Advanced',
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all font-medium cursor-pointer"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Recommended Duration</label>
                  <input
                    type="text"
                    placeholder="e.g. 45 mins"
                    value={form.duration}
                    onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as 'Active' | 'Inactive' }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all font-medium cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Target Muscle Focus</label>
                  <input
                    type="text"
                    placeholder="e.g. Chest, Biceps, Shoulders"
                    value={form.targetMuscle}
                    onChange={(e) => setForm((f) => ({ ...f, targetMuscle: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Description & Objectives
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Brief overview of the routine goals, form cues, and training recommendations..."
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
                  />
                </div>
              </div>

              {/* ── Interactive Exercise Builder ── */}
              <div className="pt-3 border-t border-zinc-100">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#8B0000]" />
                      Manage Workout Exercises ({form.exercises.length})
                    </h4>
                    <p className="text-[11px] text-zinc-400">Search, add, reorder, and configure sets, reps, and cues.</p>
                  </div>
                  <button
                    type="button"
                    onClick={addExerciseRow}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0000]/10 text-[#8B0000] hover:bg-[#8B0000]/20 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Exercise
                  </button>
                </div>

                <div className="space-y-3">
                  {form.exercises.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200/80 space-y-3 relative group"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-1">
                          <span className="w-6 h-6 rounded-lg bg-zinc-200 text-zinc-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            list="exercise-suggestions"
                            placeholder="Exercise Name (e.g. Barbell Back Squat)"
                            value={ex.name}
                            onChange={(e) => updateExerciseRow(idx, 'name', e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>

                        {/* Reorder Buttons & Delete */}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveExercise(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200 rounded disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveExercise(idx, 'down')}
                            disabled={idx === form.exercises.length - 1}
                            className="p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200 rounded disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeExerciseRow(idx)}
                            className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer ml-1"
                            title="Remove exercise"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase">Sets</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={ex.sets}
                            onChange={(e) => updateExerciseRow(idx, 'sets', Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono font-bold text-zinc-800 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase">Reps</label>
                          <input
                            type="number"
                            min={1}
                            placeholder="Reps"
                            value={ex.reps ?? ''}
                            onChange={(e) =>
                              updateExerciseRow(idx, 'reps', e.target.value ? Number(e.target.value) : null)
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono text-zinc-800 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase">Rest (Secs)</label>
                          <input
                            type="number"
                            min={0}
                            step={5}
                            value={ex.restSecs}
                            onChange={(e) => updateExerciseRow(idx, 'restSecs', Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono text-zinc-800 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-500 uppercase">Target Weight</label>
                          <input
                            type="text"
                            placeholder="e.g. 40kg"
                            value={ex.targetWeight || ''}
                            onChange={(e) => updateExerciseRow(idx, 'targetWeight', e.target.value || null)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono text-zinc-800 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          placeholder="Form cues & instructions (e.g. Maintain neutral spine, brace core)"
                          value={ex.notes || ''}
                          onChange={(e) => updateExerciseRow(idx, 'notes', e.target.value || null)}
                          className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-600 focus:outline-none focus:border-[#8B0000]"
                        />
                      </div>
                    </div>
                  ))}

                  {/* Suggestion datalist */}
                  <datalist id="exercise-suggestions">
                    {COMMON_EXERCISE_SUGGESTIONS.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-100 bg-zinc-50/50">
              <button
                type="button"
                onClick={closeModal}
                className="px-5 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#8B0000] hover:bg-[#720000] active:scale-[0.98] rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {isSaving && <RefreshCw className="w-4 h-4 animate-spin" />}
                {isSaving
                  ? 'Saving...'
                  : modalMode === 'add'
                  ? 'Create Workout Template'
                  : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deletingWorkout && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 text-center border border-zinc-100 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-zinc-900 mb-1">Delete Workout Template?</h3>
            <p className="text-sm text-zinc-500 mb-2 leading-relaxed">
              Are you sure you want to delete <strong className="text-zinc-800">"{deletingWorkout.name}"</strong>?
            </p>
            <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 text-left mb-6 text-xs text-amber-800 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                <strong>Note:</strong> Deleting a workout template removes the blueprint from the catalog, but will <strong>not delete existing user workout history or completed sessions</strong>.
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setDeletingWorkout(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-zinc-300 text-zinc-700 font-semibold text-sm hover:bg-zinc-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm shadow-md hover:shadow-red-600/20 transition-all cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

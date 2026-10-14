import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  X,
  Zap,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Layers,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Info,
  SlidersHorizontal,
  RotateCcw,
  Database,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';
import type { PageKey } from '../components/Sidebar';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';
const AI_ENGINE_URL = import.meta.env.VITE_AI_ENGINE_URL || 'https://fit-sense-mobile-app.onrender.com';

export const normalizeExerciseKey = (str: string | number = ''): string => {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
};

export const getExerciseSlug = (name: string): string => {
  const norm = normalizeExerciseKey(name);
  if (norm === 'bicepcurl') return 'dumbbell_bicep_curls';
  if (norm === 'lateralraise') return 'dumbbell_lateral_raises';
  if (norm === 'shoulderpress' || norm === 'shoulderpres') return 'dumbbell_shoulder_press';
  if (norm === 'deadlift') return 'barbell_deadlift';
  if (norm === 'squat' || norm === 'squats') return 'bodyweight_squats';
  if (norm === 'pushup' || norm === 'pushups') return 'bodyweight_push_ups';
  if (norm === 'calfraise' || norm === 'calfraises') return 'bodyweight_calf_raises';
  if (norm === 'legraise' || norm === 'legraises') return 'hanging_leg_raises';
  if (norm === 'russiantwist' || norm === 'russiantwists') return 'kettlebell_russian_twists';
  if (norm === 'glutebridge' || norm === 'glutebridges') return 'banded_glute_bridges';
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

export interface AiViolationTrigger {
  name: string;
  description: string;
  severity: 'Low' | 'Medium' | 'High';
  detectionStatus: 'Active' | 'Testing' | 'Disabled';
}

export interface Exercise {
  id: number;
  name: string;
  category: 'Strength' | 'Bodyweight' | 'Core' | 'Cardio' | 'Mobility' | 'Flexibility' | string;
  targetMuscle?: string;
  primaryMuscles?: string;
  secondaryMuscles?: string;
  equipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  aiStatus: 'Active' | 'Training' | 'No Model' | 'Failed';
  description?: string;
  instructions?: string;
  formCues?: string[];
  commonMistakes?: AiViolationTrigger[] | string[];
  usageCount?: number;
  datasetCount?: number;
}

const difficultyBadgeStyle = {
  Beginner: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  Intermediate: 'bg-amber-50 text-amber-700 border-amber-200/80',
  Advanced: 'bg-rose-50 text-rose-700 border-rose-200/80',
};

const aiStatusConfig = {
  Active: {
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
    icon: <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />,
  },
  Training: {
    color: 'bg-amber-50 text-amber-700 border-amber-200/80',
    dot: 'bg-amber-500',
    icon: <RefreshCw className="w-3.5 h-3.5 text-amber-600 animate-spin" />,
  },
  'No Model': {
    color: 'bg-zinc-100 text-zinc-600 border-zinc-200',
    dot: 'bg-zinc-400',
    icon: <AlertCircle className="w-3.5 h-3.5 text-zinc-500" />,
  },
  Failed: {
    color: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />,
  },
};

const severityBadgeStyle = {
  Low: 'bg-blue-50 text-blue-700 border-blue-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200',
};

const emptyExerciseForm = {
  name: '',
  category: 'Strength',
  primaryMuscles: 'Chest, Triceps',
  secondaryMuscles: 'Anterior Deltoids, Core',
  equipment: 'Dumbbells',
  difficulty: 'Beginner' as 'Beginner' | 'Intermediate' | 'Advanced',
  aiStatus: 'Active' as 'Active' | 'Training' | 'No Model' | 'Failed',
  description: '',
  instructions: '1. Position body with spine aligned.\n2. Inhale and initiate movement with control.\n3. Complete full range of motion.\n4. Exhale upon exertion and return to start.',
  formCues: [
    'Maintain neutral spine and tight core',
    'Control the movement on the eccentric lowering phase',
    'Achieve full range of motion without momentum',
  ],
  commonMistakes: [
    {
      name: 'Excessive Body Swinging',
      description: 'Using torso momentum to cheat the resistance',
      severity: 'High' as const,
      detectionStatus: 'Active' as const,
    },
    {
      name: 'Restricted Range of Motion',
      description: 'Cutting reps short and failing to reach extension',
      severity: 'Medium' as const,
      detectionStatus: 'Active' as const,
    },
  ] as AiViolationTrigger[],
};

const EXERCISES_PER_PAGE = 8;

export interface ExercisesProps {
  onNavigate?: (page: PageKey, exerciseId?: string | number) => void;
}

export const Exercises: React.FC<ExercisesProps> = ({ onNavigate }) => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dynamic Dataset Counts per Exercise
  const [datasetCountMap, setDatasetCountMap] = useState<Record<string, number>>(() => {
    try {
      const cached = localStorage.getItem('fitsense_cached_dataset_counts');
      return cached ? JSON.parse(cached) : {};
    } catch {
      return {};
    }
  });

  const getDatasetCount = (exercise: Exercise | null): number => {
    if (!exercise) return 0;
    const slug = getExerciseSlug(exercise.name);
    const norm = normalizeExerciseKey(exercise.name);
    return (
      datasetCountMap[slug] ??
      datasetCountMap[norm] ??
      datasetCountMap[String(exercise.id)] ??
      exercise.datasetCount ??
      0
    );
  };

  const handleRowClick = (exercise: Exercise) => {
    const slug = getExerciseSlug(exercise.name);
    try {
      localStorage.setItem('fitsense_admin_page', 'datasets');
      localStorage.setItem('fitsense_admin_selected_exercise', slug);
      window.location.hash = `datasets?exercise=${encodeURIComponent(slug)}`;
    } catch {}
    if (onNavigate) {
      onNavigate('datasets', slug);
    }
  };

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [equipmentFilter, setEquipmentFilter] = useState('All');
  const [targetMuscleFilter, setTargetMuscleFilter] = useState('All');
  const [aiStatusFilter, setAiStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'usage' | 'datasets' | 'name' | 'difficulty'>('usage');

  // Filter Popover Open State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Modals state
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [form, setForm] = useState(emptyExerciseForm);
  const [newCueText, setNewCueText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deletingExercise, setDeletingExercise] = useState<Exercise | null>(null);

  const fetchDatasetCounts = async () => {
    const token = localStorage.getItem('fitsense_admin_token');
    const newCounts: Record<string, number> = {};
    const seenFp = new Set<string>();

    const record = (rawName: string, fpKey: string) => {
      let ex = String(rawName || '');
      if (ex === 'bicep_curl' || ex === 'bicep_curls') ex = 'dumbbell_bicep_curls';
      if (ex === 'lateral_raise' || ex === 'lateral_raises') ex = 'dumbbell_lateral_raises';
      if (ex === 'shoulder_press') ex = 'dumbbell_shoulder_press';
      if (ex === 'deadlift') ex = 'barbell_deadlift';
      if (ex === 'squat' || ex === 'squats') ex = 'bodyweight_squats';
      if (ex === 'push_ups' || ex === 'pushup') ex = 'bodyweight_push_ups';
      if (ex === 'calf_raises' || ex === 'calfraise') ex = 'bodyweight_calf_raises';
      if (ex === 'leg_raises' || ex === 'legraise') ex = 'hanging_leg_raises';

      const slug = getExerciseSlug(ex);
      const norm = normalizeExerciseKey(ex);
      const uniqueId = `${slug}_${fpKey}`;

      if (!seenFp.has(uniqueId)) {
        seenFp.add(uniqueId);
        if (slug) newCounts[slug] = (newCounts[slug] || 0) + 1;
        if (norm && norm !== slug) newCounts[norm] = (newCounts[norm] || 0) + 1;
      }
    };

    // 1. Local Storage user uploads
    try {
      const localRaw = localStorage.getItem('fitsense_uploaded_datasets');
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach((item: any) => {
            const ex = item.exerciseName || item.exerciseId || '';
            if (item.samples && item.samples.length > 0) {
              item.samples.forEach((s: any, idx: number) => {
                record(ex, s.url || s.id || `${item.id}-${idx}`);
              });
            } else {
              record(ex, String(item.id || item.name));
            }
          });
        }
      }
    } catch {}

    if (Object.keys(newCounts).length > 0) {
      setDatasetCountMap((prev) => ({ ...prev, ...newCounts }));
    }

    // 2. Fetch from Backend and AI Engine
    try {
      const [bRes, aiRes] = await Promise.allSettled([
        axios.get(`${BACKEND_URL}/admin/datasets`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        }),
        axios.get(`${AI_ENGINE_URL}/dataset/list`, { timeout: 45000 }),
      ]);

      if (bRes.status === 'fulfilled' && Array.isArray(bRes.value.data)) {
        bRes.value.data.forEach((item: any) => {
          const ex = item.exerciseName || item.exerciseId || '';
          if (item.samples && item.samples.length > 0) {
            item.samples.forEach((s: any, idx: number) => {
              record(ex, s.url || s.id || `${item.id}-${idx}`);
            });
          } else {
            record(ex, String(item.id || item.name));
          }
        });
      }

      if (
        aiRes.status === 'fulfilled' &&
        aiRes.value.data?.status === 'success' &&
        Array.isArray(aiRes.value.data.videos)
      ) {
        aiRes.value.data.videos.forEach((v: any) => {
          const ex = v.exercise_name || v.exercise_id || '';
          record(ex, v.url || v.public_id || v.id || v.filename || Math.random());
        });
      }

      if (Object.keys(newCounts).length > 0) {
        setDatasetCountMap(newCounts);
        try {
          localStorage.setItem('fitsense_cached_dataset_counts', JSON.stringify(newCounts));
        } catch {}
      }
    } catch {}
  };

  const fetchExercises = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const res = await axios.get(`${BACKEND_URL}/admin/exercises`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 45000,
      });
      let list: Exercise[] = res.data || [];

      // 1. Filter out client-side deleted exercises
      try {
        const deletedRaw = localStorage.getItem('fitsense_deleted_exercises');
        if (deletedRaw) {
          const deletedKeys = new Set(
            JSON.parse(deletedRaw).map((k: string) => normalizeExerciseKey(k))
          );
          list = list.filter(
            (e) =>
              !deletedKeys.has(normalizeExerciseKey(e.name)) &&
              !deletedKeys.has(normalizeExerciseKey(String(e.id))) &&
              !deletedKeys.has(String(e.id))
          );
        }
      } catch {}

      // 2. Strictly deduplicate exercises by canonical normalized key
      const seen = new Set<string>();
      const deduped: Exercise[] = [];
      list.forEach((e) => {
        let name = e.name;
        const norm = normalizeExerciseKey(name);
        if (norm === 'bicepcurl') {
          name = 'Dumbbell Bicep Curls';
        } else if (norm === 'lateralraise') {
          name = 'Dumbbell Lateral Raises';
        } else if (norm === 'shoulderpress' || norm === 'shoulderpres') {
          name = 'Dumbbell Shoulder Press';
        } else if (norm === 'deadlift') {
          name = 'Barbell Deadlift';
        } else if (norm === 'squat' || norm === 'squats') {
          name = 'Bodyweight Squats';
        } else if (norm === 'pushup' || norm === 'pushups') {
          name = 'Bodyweight Push-Ups';
        } else if (norm === 'calfraise' || norm === 'calfraises') {
          name = 'Bodyweight Calf Raises';
        } else if (norm === 'legraise' || norm === 'legraises') {
          name = 'Hanging Leg Raises';
        } else if (norm === 'russiantwist' || norm === 'russiantwists') {
          name = 'Kettlebell Russian Twists';
        } else if (norm === 'glutebridge' || norm === 'glutebridges') {
          name = 'Banded Glute Bridges';
        }
        const updated = { ...e, name };
        const key = normalizeExerciseKey(updated.name);
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(updated);
        }
      });
      setExercises(deduped);
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Authentication expired or unauthorized. Please log out and log in again.');
      } else {
        const msg = err.response?.data?.message || err.message || 'Failed to load exercises';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises();
    fetchDatasetCounts();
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

  // Reset pagination when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, difficultyFilter, equipmentFilter, targetMuscleFilter, aiStatusFilter, sortBy]);

  // Calculate active filter count for popover badge
  const popoverActiveFilterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'All') count++;
    if (difficultyFilter !== 'All') count++;
    if (equipmentFilter !== 'All') count++;
    if (targetMuscleFilter !== 'All') count++;
    if (aiStatusFilter !== 'All') count++;
    return count;
  }, [categoryFilter, difficultyFilter, equipmentFilter, targetMuscleFilter, aiStatusFilter]);

  // Normalize mistakes helper
  const normalizeMistakes = (mistakes: any): AiViolationTrigger[] => {
    if (!mistakes || !Array.isArray(mistakes)) return [];
    return mistakes.map((m: any) => {
      if (typeof m === 'string') {
        return {
          name: m,
          description: 'Incorrect form detected by pose estimation model',
          severity: 'Medium',
          detectionStatus: 'Active',
        };
      }
      return {
        name: m.name || 'Form Violation',
        description: m.description || '',
        severity: m.severity || 'Medium',
        detectionStatus: m.detectionStatus || 'Active',
      };
    });
  };

  // Filter and Sort Exercises
  const filteredExercises = useMemo(() => {
    return exercises
      .filter((e) => {
        const query = search.toLowerCase().trim();
        const matchSearch =
          !query ||
          e.name.toLowerCase().includes(query) ||
          (e.primaryMuscles && e.primaryMuscles.toLowerCase().includes(query)) ||
          (e.secondaryMuscles && e.secondaryMuscles.toLowerCase().includes(query)) ||
          (e.targetMuscle && e.targetMuscle.toLowerCase().includes(query)) ||
          e.category.toLowerCase().includes(query) ||
          e.equipment.toLowerCase().includes(query);

        const matchCategory =
          categoryFilter === 'All' || e.category.toLowerCase() === categoryFilter.toLowerCase();

        const matchDifficulty =
          difficultyFilter === 'All' || e.difficulty.toLowerCase() === difficultyFilter.toLowerCase();

        const matchEquip =
          equipmentFilter === 'All' ||
          e.equipment.toLowerCase().includes(equipmentFilter.toLowerCase());

        const matchMuscle =
          targetMuscleFilter === 'All' ||
          (e.primaryMuscles && e.primaryMuscles.toLowerCase().includes(targetMuscleFilter.toLowerCase())) ||
          (e.secondaryMuscles && e.secondaryMuscles.toLowerCase().includes(targetMuscleFilter.toLowerCase())) ||
          (e.targetMuscle && e.targetMuscle.toLowerCase().includes(targetMuscleFilter.toLowerCase()));

        const matchAi =
          aiStatusFilter === 'All' || e.aiStatus.toLowerCase() === aiStatusFilter.toLowerCase();

        return matchSearch && matchCategory && matchDifficulty && matchEquip && matchMuscle && matchAi;
      })
      .sort((a, b) => {
        if (sortBy === 'usage') {
          return (b.usageCount || 0) - (a.usageCount || 0);
        }
        if (sortBy === 'datasets') {
          return getDatasetCount(b) - getDatasetCount(a);
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'difficulty') {
          const diffRank = { Beginner: 1, Intermediate: 2, Advanced: 3 };
          return (diffRank[a.difficulty] || 2) - (diffRank[b.difficulty] || 2);
        }
        return 0;
      });
  }, [exercises, search, categoryFilter, difficultyFilter, equipmentFilter, targetMuscleFilter, aiStatusFilter, sortBy]);

  // Paginated Exercises
  const totalPages = Math.max(1, Math.ceil(filteredExercises.length / EXERCISES_PER_PAGE));
  const paginatedExercises = useMemo(() => {
    const start = (currentPage - 1) * EXERCISES_PER_PAGE;
    return filteredExercises.slice(start, start + EXERCISES_PER_PAGE);
  }, [filteredExercises, currentPage]);

  // Modal Handlers
  const openAdd = () => {
    setForm(emptyExerciseForm);
    setNewCueText('');
    setModalMode('add');
  };

  const openEdit = (e: Exercise) => {
    setSelected(e);
    setForm({
      name: e.name,
      category: e.category,
      primaryMuscles: e.primaryMuscles || e.targetMuscle || 'Chest',
      secondaryMuscles: e.secondaryMuscles || 'Stabilizers',
      equipment: e.equipment,
      difficulty: e.difficulty,
      aiStatus: e.aiStatus,
      description: e.description || '',
      instructions: e.instructions || '',
      formCues: e.formCues ? [...e.formCues] : ['Maintain neutral spine'],
      commonMistakes: normalizeMistakes(e.commonMistakes),
    });
    setNewCueText('');
    setModalMode('edit');
  };

  const openView = (e: Exercise) => {
    setSelected(e);
    setModalMode('view');
  };

  const closeModal = () => {
    setModalMode(null);
    setSelected(null);
  };

  // Form Checkpoints Helpers
  const addFormCue = () => {
    if (!newCueText.trim()) return;
    setForm((f) => ({ ...f, formCues: [...f.formCues, newCueText.trim()] }));
    setNewCueText('');
  };

  const removeFormCue = (index: number) => {
    setForm((f) => ({ ...f, formCues: f.formCues.filter((_, i) => i !== index) }));
  };

  // AI Mistake Triggers Helpers
  const addMistakeRow = () => {
    setForm((f) => ({
      ...f,
      commonMistakes: [
        ...f.commonMistakes,
        {
          name: 'Incorrect Joint Path',
          description: 'Joint trajectory deviation exceeding tolerance threshold',
          severity: 'Medium',
          detectionStatus: 'Active',
        },
      ],
    }));
  };

  const removeMistakeRow = (index: number) => {
    setForm((f) => ({
      ...f,
      commonMistakes: f.commonMistakes.filter((_, i) => i !== index),
    }));
  };

  const updateMistakeRow = (index: number, field: keyof AiViolationTrigger, val: any) => {
    setForm((f) => {
      const copy = [...f.commonMistakes];
      copy[index] = { ...copy[index], [field]: val };
      return { ...f, commonMistakes: copy };
    });
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      alert('Please enter an exercise name.');
      return;
    }

    setIsSaving(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const payload = {
        name: form.name.trim(),
        category: form.category,
        primaryMuscles: form.primaryMuscles.trim(),
        secondaryMuscles: form.secondaryMuscles.trim(),
        equipment: form.equipment.trim(),
        difficulty: form.difficulty,
        aiStatus: form.aiStatus,
        description: form.description.trim(),
        instructions: form.instructions.trim(),
        formCues: form.formCues,
        commonMistakes: form.commonMistakes,
      };

      if (modalMode === 'add') {
        await axios.post(`${BACKEND_URL}/admin/exercises`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setToastMessage(`Exercise "${form.name}" added to master library!`);
      } else if (modalMode === 'edit' && selected) {
        await axios.patch(`${BACKEND_URL}/admin/exercises/${selected.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setToastMessage(`Exercise "${form.name}" updated successfully!`);
      }
      closeModal();
      fetchExercises();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save exercise';
      alert(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deletingExercise) return;
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      await axios.delete(`${BACKEND_URL}/admin/exercises/${deletingExercise.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // Store deleted exercise identifiers in localStorage so it never resurrects
      try {
        const stored = JSON.parse(localStorage.getItem('fitsense_deleted_exercises') || '[]');
        stored.push(
          String(deletingExercise.id),
          deletingExercise.name,
          normalizeExerciseKey(deletingExercise.name)
        );
        if (normalizeExerciseKey(deletingExercise.name).includes('lateralraise')) {
          stored.push('lateralraise', 'lateralraises', 'lateral_raise', 'lateral_raises', 'Lateral Raise', 'Lateral Raises');
        }
        localStorage.setItem('fitsense_deleted_exercises', JSON.stringify(stored));
      } catch {}

      const targetKey = normalizeExerciseKey(deletingExercise.name);
      setExercises((prev) =>
        prev.filter(
          (e) =>
            e.id !== deletingExercise.id &&
            normalizeExerciseKey(e.name) !== targetKey
        )
      );
      setToastMessage(`Exercise "${deletingExercise.name}" removed from library.`);
      setDeletingExercise(null);
    } catch (err: any) {
      alert('Failed to delete exercise.');
    }
  };

  const clearAllFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setDifficultyFilter('All');
    setEquipmentFilter('All');
    setTargetMuscleFilter('All');
    setAiStatusFilter('All');
    setSortBy('usage');
    setIsFilterOpen(false);
  };

  const hasAnyActiveFilters =
    search.trim() !== '' ||
    categoryFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    equipmentFilter !== 'All' ||
    targetMuscleFilter !== 'All' ||
    aiStatusFilter !== 'All' ||
    sortBy !== 'usage';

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
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Exercises & AI Detection</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filteredExercises.length} Exercises
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Master exercise library, form checkpoints, execution cues, and real-time AI mistake violation models.
          </p>
        </div>
        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={fetchExercises}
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
            <Plus className="w-4 h-4" /> Add Exercise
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
          <button onClick={fetchExercises} className="font-semibold underline text-red-600 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ── Progressive Search & Filter Control Bar ── */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Primary Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by exercise name, target muscle, category, or equipment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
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
                    <h4 className="text-sm font-bold text-zinc-900">Filter Exercises</h4>
                  </div>
                  {popoverActiveFilterCount > 0 && (
                    <button
                      onClick={() => {
                        setCategoryFilter('All');
                        setTargetMuscleFilter('All');
                        setDifficultyFilter('All');
                        setEquipmentFilter('All');
                        setAiStatusFilter('All');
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
                      <option value="Strength">Strength</option>
                      <option value="Bodyweight">Bodyweight</option>
                      <option value="Core">Core</option>
                      <option value="Cardio">Cardio</option>
                      <option value="Mobility">Mobility</option>
                      <option value="Flexibility">Flexibility</option>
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
                      <option value="Shoulder">Shoulders / Delts</option>
                      <option value="Core">Core / Abs</option>
                      <option value="Glutes">Glutes</option>
                      <option value="Full Body">Full Body</option>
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

                  {/* Equipment Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">Equipment</label>
                    <select
                      value={equipmentFilter}
                      onChange={(e) => setEquipmentFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All Equipment</option>
                      <option value="Bodyweight">Bodyweight</option>
                      <option value="Dumbbell">Dumbbells</option>
                      <option value="Barbell">Barbell</option>
                      <option value="Cable">Cable Machine</option>
                      <option value="Kettlebell">Kettlebell</option>
                      <option value="Band">Resistance Bands</option>
                      <option value="Machine">Machine</option>
                      <option value="Bench">Bench</option>
                      <option value="Pull-up">Pull-Up Bar</option>
                      <option value="Mat">Exercise Mat</option>
                    </select>
                  </div>

                  {/* AI Detection Status */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">AI Detection Status</label>
                    <select
                      value={aiStatusFilter}
                      onChange={(e) => setAiStatusFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All AI Statuses</option>
                      <option value="Active">Active Model</option>
                      <option value="Training">Training</option>
                      <option value="No Model">No Model</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-xs text-zinc-400">
                    {filteredExercises.length} matching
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
                <option value="usage">Sort: Most Used</option>
                <option value="datasets">Sort: Most Datasets</option>
                <option value="name">Sort: Name (A-Z)</option>
                <option value="difficulty">Sort: Difficulty</option>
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

            {equipmentFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                Equipment: {equipmentFilter}
                <button
                  onClick={() => setEquipmentFilter('All')}
                  className="hover:text-red-600 p-0.5 rounded cursor-pointer"
                  title="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {aiStatusFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                AI Status: {aiStatusFilter}
                <button
                  onClick={() => setAiStatusFilter('All')}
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

      {/* Exercise Scalable Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3 bg-white rounded-2xl border border-zinc-100 shadow-sm">
          <RefreshCw className="w-8 h-8 animate-spin text-[#8B0000]" />
          <p className="text-sm font-medium text-zinc-600">Loading master exercise library...</p>
        </div>
      ) : filteredExercises.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-zinc-200 p-16 text-center shadow-sm">
          <Zap className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 mb-1">
            {exercises.length === 0 ? 'No exercises in library' : 'No exercises match your search criteria'}
          </h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto mb-5">
            {exercises.length === 0
              ? 'Add master exercises with AI detection checkpoints and cues.'
              : 'Try clearing your active filters or changing your search terms.'}
          </p>
          <button
            onClick={exercises.length === 0 ? openAdd : clearAllFilters}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-all cursor-pointer shadow-sm"
          >
            {exercises.length === 0 ? (
              <>
                <Plus className="w-3.5 h-3.5" /> Add First Master Exercise
              </>
            ) : (
              'Reset Filters'
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden border border-zinc-100 rounded-2xl bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="px-5 py-3.5">Exercise Name</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Target Muscles</th>
                    <th className="px-4 py-3.5">Equipment</th>
                    <th className="px-4 py-3.5">Difficulty</th>
                    <th className="px-4 py-3.5">AI Detection</th>
                    <th className="px-4 py-3.5">Datasets</th>
                    <th className="px-4 py-3.5">Workout Usage</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {paginatedExercises.map((e) => {
                    const aiConfig = aiStatusConfig[e.aiStatus] || aiStatusConfig.Active;
                    return (
                      <tr
                        key={e.id}
                        onClick={() => handleRowClick(e)}
                        className="hover:bg-red-50/40 transition-colors group cursor-pointer"
                        title={`Click to view datasets for ${e.name}`}
                      >
                        {/* Name */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center font-bold text-xs flex-shrink-0 group-hover:scale-105 transition-transform">
                              <Zap className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="font-bold text-zinc-900 text-sm leading-tight group-hover:text-[#8B0000] transition-colors flex items-center gap-1.5">
                                {e.name}
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-[#8B0000] font-normal">
                                  View Datasets &rarr;
                                </span>
                              </p>
                              {e.description && (
                                <p className="text-[11px] text-zinc-400 line-clamp-1 max-w-xs mt-0.5">
                                  {e.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-4 py-4 font-semibold text-zinc-800">
                          <span className="bg-zinc-100 px-2.5 py-1 rounded-lg text-zinc-700">
                            {e.category}
                          </span>
                        </td>

                        {/* Target Muscles */}
                        <td className="px-4 py-4 text-zinc-600 max-w-xs">
                          <p className="font-medium truncate">
                            {e.primaryMuscles || e.targetMuscle || 'General'}
                          </p>
                          {e.secondaryMuscles && (
                            <p className="text-[10px] text-zinc-400 truncate">
                              Sec: {e.secondaryMuscles}
                            </p>
                          )}
                        </td>

                        {/* Equipment */}
                        <td className="px-4 py-4 text-zinc-600 font-medium">
                          <span className="bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded-md">
                            {e.equipment}
                          </span>
                        </td>

                        {/* Difficulty */}
                        <td className="px-4 py-4">
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border',
                              difficultyBadgeStyle[e.difficulty] || difficultyBadgeStyle.Beginner
                            )}
                          >
                            {e.difficulty}
                          </span>
                        </td>

                        {/* AI Detection Status */}
                        <td className="px-4 py-4">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border',
                              aiConfig.color
                            )}
                          >
                            <span className={cn('w-1.5 h-1.5 rounded-full', aiConfig.dot)} />
                            {e.aiStatus}
                          </span>
                        </td>

                        {/* Datasets */}
                        <td className="px-4 py-4">
                          {(() => {
                            const count = getDatasetCount(e);
                            return (
                              <button
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  handleRowClick(e);
                                }}
                                className={cn(
                                  'font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 transition-all text-xs cursor-pointer',
                                  count > 0
                                    ? 'bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 hover:bg-[#8B0000]/15 shadow-xs'
                                    : 'bg-zinc-50 text-zinc-400 border border-dashed border-zinc-200 hover:bg-zinc-100 hover:text-zinc-600'
                                )}
                                title={`View ${count} datasets for ${e.name}`}
                              >
                                <Database className={cn('w-3 h-3', count > 0 ? 'text-[#8B0000]' : 'text-zinc-400')} />
                                <span>
                                  {count} {count === 1 ? 'dataset' : 'datasets'}
                                </span>
                              </button>
                            );
                          })()}
                        </td>

                        {/* Usage */}
                        <td className="px-4 py-4">
                          <span className="font-bold text-zinc-800 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 shadow-xs">
                            <Layers className="w-3 h-3 text-[#8B0000]" />
                            {e.usageCount || 0} {(e.usageCount || 0) === 1 ? 'workout' : 'workouts'}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right" onClick={(ev) => ev.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={(ev) => {
                                ev.stopPropagation();
                                openView(e);
                              }}
                              className="p-1.5 rounded-lg text-zinc-600 hover:bg-zinc-100 transition-colors border border-zinc-200 cursor-pointer shadow-xs"
                              title="View Exercise Details & AI Triggers"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(ev) => {
                                ev.stopPropagation();
                                openEdit(e);
                              }}
                              className="p-1.5 rounded-lg text-blue-700 bg-blue-50/60 hover:bg-blue-100 transition-colors border border-blue-200 cursor-pointer shadow-xs"
                              title="Edit Exercise Information"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setDeletingExercise(e);
                              }}
                              className="p-1.5 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200 cursor-pointer shadow-xs"
                              title="Delete Exercise"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 px-2 text-sm text-zinc-500">
              <p>
                Showing{' '}
                <strong className="text-zinc-800">
                  {(currentPage - 1) * EXERCISES_PER_PAGE + 1}
                </strong>{' '}
                to{' '}
                <strong className="text-zinc-800">
                  {Math.min(currentPage * EXERCISES_PER_PAGE, filteredExercises.length)}
                </strong>{' '}
                of <strong className="text-zinc-800">{filteredExercises.length}</strong> master exercises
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

      {/* ── View Exercise Modal ── */}
      {modalMode === 'view' && selected && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center flex-shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-zinc-900 text-lg leading-tight">{selected.name}</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {selected.category} · {selected.equipment} · {selected.difficulty}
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

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Overview Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-zinc-50 rounded-2xl p-3 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Category</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{selected.category}</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Difficulty</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{selected.difficulty}</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Equipment</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{selected.equipment}</p>
                </div>
                <div className="bg-zinc-50 rounded-2xl p-3 border border-zinc-100">
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">AI Status</p>
                  <p className="text-sm font-bold text-zinc-800 mt-1">{selected.aiStatus}</p>
                </div>
              </div>

              {/* Muscles Details */}
              <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-100 space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-zinc-600 uppercase text-[10px] tracking-wider w-28">
                    Primary Muscles:
                  </span>
                  <span className="font-semibold text-zinc-900">
                    {selected.primaryMuscles || selected.targetMuscle || 'Target Muscle Group'}
                  </span>
                </div>
                {selected.secondaryMuscles && (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-zinc-600 uppercase text-[10px] tracking-wider w-28">
                      Secondary:
                    </span>
                    <span className="text-zinc-700">{selected.secondaryMuscles}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 pt-1 border-t border-zinc-200/60">
                  <span className="font-bold text-zinc-600 uppercase text-[10px] tracking-wider w-28">
                    Datasets:
                  </span>
                  <span className="font-bold text-[#8B0000] flex items-center gap-1.5 text-xs">
                    <Database className="w-3.5 h-3.5" />
                    {getDatasetCount(selected)} training {getDatasetCount(selected) === 1 ? 'dataset' : 'datasets'} available
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-zinc-200/60">
                  <span className="font-bold text-zinc-600 uppercase text-[10px] tracking-wider w-28">
                    Workout Adoption:
                  </span>
                  <span className="font-bold text-zinc-800">
                    Used in {selected.usageCount || 0} workout templates
                  </span>
                </div>
              </div>

              {/* Description */}
              {selected.description && (
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#8B0000]" />
                    Exercise Overview
                  </h4>
                  <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed bg-zinc-50 p-3.5 rounded-2xl border border-zinc-100">
                    {selected.description}
                  </p>
                </div>
              )}

              {/* Step-by-Step Execution Instructions */}
              {selected.instructions && (
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#8B0000]" />
                    Step-by-Step Execution Instructions
                  </h4>
                  <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-100 text-xs text-zinc-700 space-y-2 whitespace-pre-line leading-relaxed font-sans">
                    {selected.instructions}
                  </div>
                </div>
              )}

              {/* Correct Form Checkpoints */}
              <div>
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Correct Form Checkpoints ({selected.formCues?.length || 0})
                </h4>
                <div className="space-y-2">
                  {selected.formCues && selected.formCues.length > 0 ? (
                    selected.formCues.map((cue, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-xs text-zinc-800"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span className="font-medium">{cue}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-400 italic">No checkpoints configured.</p>
                  )}
                </div>
              </div>

              {/* Common Mistakes / AI Violation Triggers */}
              <div>
                <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Common Mistakes / AI Violation Triggers ({normalizeMistakes(selected.commonMistakes).length})
                </h4>
                <div className="space-y-2.5">
                  {normalizeMistakes(selected.commonMistakes).length > 0 ? (
                    normalizeMistakes(selected.commonMistakes).map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div>
                          <p className="text-xs font-bold text-zinc-900">{m.name}</p>
                          {m.description && (
                            <p className="text-[11px] text-zinc-500 mt-0.5">{m.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-[10px] font-bold px-2 py-0.5 rounded-md border',
                              severityBadgeStyle[m.severity] || severityBadgeStyle.Medium
                            )}
                          >
                            Severity: {m.severity}
                          </span>
                          <span className="text-[10px] font-semibold bg-white border border-zinc-200 px-2 py-0.5 rounded-md text-zinc-700">
                            Detection: {m.detectionStatus}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-400 italic">No AI triggers registered.</p>
                  )}
                </div>
              </div>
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
                <Edit2 className="w-3.5 h-3.5" /> Edit Exercise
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

      {/* ── Add / Edit Exercise Modal ── */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-zinc-900 text-lg">
                    {modalMode === 'add' ? 'Add Master Exercise' : `Edit "${selected?.name}"`}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Define exercise mechanics, correct form checkpoints, and AI mistake triggers.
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
              {/* Exercise Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Exercise Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Incline Dumbbell Press"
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
                    <option value="Strength">Strength</option>
                    <option value="Bodyweight">Bodyweight</option>
                    <option value="Core">Core</option>
                    <option value="Cardio">Cardio</option>
                    <option value="Mobility">Mobility</option>
                    <option value="Flexibility">Flexibility</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Equipment</label>
                  <select
                    value={form.equipment}
                    onChange={(e) => setForm((f) => ({ ...f, equipment: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all font-medium cursor-pointer"
                  >
                    <option value="Dumbbells">Dumbbells</option>
                    <option value="Barbell">Barbell</option>
                    <option value="Bodyweight">Bodyweight</option>
                    <option value="Cable">Cable Machine</option>
                    <option value="Machine">Gym Machine</option>
                    <option value="Resistance Band">Resistance Band</option>
                    <option value="Pull-Up Bar">Pull-Up Bar</option>
                    <option value="Dip Station">Dip Station</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Primary Target Muscles</label>
                  <input
                    type="text"
                    placeholder="e.g. Pectoralis Major, Anterior Deltoids"
                    value={form.primaryMuscles}
                    onChange={(e) => setForm((f) => ({ ...f, primaryMuscles: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Secondary Muscles</label>
                  <input
                    type="text"
                    placeholder="e.g. Triceps Brachii, Core"
                    value={form.secondaryMuscles}
                    onChange={(e) => setForm((f) => ({ ...f, secondaryMuscles: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Difficulty Level</label>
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
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">AI Detection Status</label>
                  <select
                    value={form.aiStatus}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        aiStatus: e.target.value as 'Active' | 'Training' | 'No Model' | 'Failed',
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] transition-all font-medium cursor-pointer"
                  >
                    <option value="Active">Active Model</option>
                    <option value="Training">Training in Dataset Studio</option>
                    <option value="No Model">No Model Attached</option>
                    <option value="Failed">Failed / Retrain</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Description & Purpose</label>
                  <textarea
                    rows={2}
                    placeholder="Brief description of the exercise mechanics and target movement pattern..."
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Step-by-Step Execution Instructions
                  </label>
                  <textarea
                    rows={3}
                    placeholder="1. Setup body position...\n2. Inhale and start eccentric phase...\n3. Drive upward..."
                    value={form.instructions}
                    onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] font-mono text-xs leading-relaxed"
                  />
                </div>
              </div>

              {/* ── Correct Form Checkpoints Builder ── */}
              <div className="pt-3 border-t border-zinc-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Correct Form Checkpoints ({form.formCues.length})
                    </h4>
                    <p className="text-[11px] text-zinc-400">Key biomechanical criteria the athlete must maintain.</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Add a new form checkpoint (e.g. Keep knees aligned with toes)..."
                    value={newCueText}
                    onChange={(e) => setNewCueText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addFormCue();
                      }
                    }}
                    className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-zinc-200 bg-zinc-50 focus:outline-none focus:border-[#8B0000]"
                  />
                  <button
                    type="button"
                    onClick={addFormCue}
                    className="px-3 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>

                <div className="space-y-2">
                  {form.formCues.map((cue, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 bg-zinc-50 rounded-xl border border-zinc-200 text-xs text-zinc-800"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                        <span>{cue}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFormCue(idx)}
                        className="text-zinc-400 hover:text-red-600 p-1 transition-colors cursor-pointer"
                        title="Remove checkpoint"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Common Mistakes / AI Violation Triggers Builder ── */}
              <div className="pt-3 border-t border-zinc-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Common Mistakes & AI Violation Triggers ({form.commonMistakes.length})
                    </h4>
                    <p className="text-[11px] text-zinc-400">
                      Define incorrect movement patterns detected in real-time by AI models.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addMistakeRow}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0000]/10 text-[#8B0000] hover:bg-[#8B0000]/20 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add AI Trigger
                  </button>
                </div>

                <div className="space-y-3">
                  {form.commonMistakes.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-zinc-50 rounded-2xl border border-zinc-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          placeholder="Mistake / Trigger Name (e.g. Knees caving inward)"
                          value={m.name}
                          onChange={(e) => updateMistakeRow(idx, 'name', e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-bold text-zinc-900 focus:outline-none focus:border-[#8B0000]"
                        />
                        <button
                          type="button"
                          onClick={() => removeMistakeRow(idx)}
                          className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Remove AI mistake trigger"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            placeholder="Description of violation (e.g. Valgus collapse during squat ascent)"
                            value={m.description}
                            onChange={(e) => updateMistakeRow(idx, 'description', e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-600 focus:outline-none focus:border-[#8B0000]"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={m.severity}
                            onChange={(e) => updateMistakeRow(idx, 'severity', e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-bold text-zinc-800 focus:outline-none focus:border-[#8B0000] cursor-pointer"
                          >
                            <option value="Low">Low Severity</option>
                            <option value="Medium">Medium Severity</option>
                            <option value="High">High Severity</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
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
                  ? 'Add Exercise to Library'
                  : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deletingExercise && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 text-center border border-zinc-100 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-zinc-900 mb-1">Delete Master Exercise?</h3>
            <p className="text-sm text-zinc-500 mb-3 leading-relaxed">
              Are you sure you want to remove <strong className="text-zinc-800">"{deletingExercise.name}"</strong> from the master library?
            </p>

            {(deletingExercise.usageCount || 0) > 0 && (
              <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 text-left mb-4 text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Warning:</strong> This exercise is currently referenced in{' '}
                  <strong>{deletingExercise.usageCount} workout templates</strong>. Deleting it will remove it from the master library without deleting existing athlete session history.
                </span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={() => setDeletingExercise(null)}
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

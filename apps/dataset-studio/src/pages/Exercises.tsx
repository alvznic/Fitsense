import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  X,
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
  Camera,
  UploadCloud,
  Upload,
  Image as ImageIcon,
  Dumbbell,
  Link as LinkIcon,
  Star,
  Smartphone,
  Video,
  Download,
  Loader2,
} from 'lucide-react';
import { cn } from '../utils/cn';
import axios from 'axios';
import type { PageKey } from '../components/Sidebar';
import {
  getExerciseImageUrl,
  saveExerciseImage,
  removeExerciseImage,
  fileToDataUrl,
} from '../utils/exerciseImages';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';
const AI_ENGINE_URL = import.meta.env.VITE_AI_ENGINE_URL || 'https://fit-sense-mobile-app.onrender.com';

export const normalizeExerciseKey = (str: string | number = ''): string => {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
};

export const getExerciseSlug = (name: string | number = ''): string => {
  const norm = normalizeExerciseKey(name);
  if (norm === 'bicepcurl') return 'dumbbell_bicep_curls';
  if (norm === 'lateralraise') return 'dumbbell_lateral_raises';
  if (norm === 'shoulderpress' || norm === 'shoulderpres') return 'dumbbell_shoulder_press';
  if (norm === 'deadlift') return 'barbell_deadlift';
  if (norm === 'squat' || norm === 'squats') return 'bodyweight_squats';
  if (norm === 'pushup' || norm === 'pushups') return 'bodyweight_push_ups';
  if (norm === 'calfraise' || norm === 'calfraises') return 'bodyweight_calf_raises';
  if (norm === 'legraise' || norm === 'legraises' || norm.includes('hanginglegraise')) return 'pull_up_bar_hanging_leg_raises';
  if (norm === 'pullup' || norm === 'pullups' || norm.includes('pullupbarpullup')) return 'pull_up_bar_pull_ups';
  if (norm === 'russiantwist' || norm === 'russiantwists') return 'kettlebell_russian_twists';
  if (norm === 'glutebridge' || norm === 'glutebridges') return 'banded_glute_bridges';
  if (norm === 'plank') return 'bodyweight_plank';
  if (norm === 'burpee' || norm === 'burpees') return 'bodyweight_burpees';
  if (norm === 'jumpingjack' || norm === 'jumpingjacks') return 'bodyweight_jumping_jacks';
  if (norm === 'highknee' || norm === 'highknees') return 'bodyweight_high_knees';
  if (norm === 'mountainclimber' || norm === 'mountainclimbers') return 'bodyweight_mountain_climbers';
  if (norm === 'bicyclecrunch' || norm === 'bicyclecrunches') return 'bodyweight_bicycle_crunches';
  if (norm === 'hollowbodyhold') return 'bodyweight_hollow_body_hold';
  if (norm === 'superman') return 'bodyweight_superman';
  if (norm === 'crunch' || norm === 'crunches') return 'bodyweight_crunches';
  if (norm === 'pikepushup' || norm === 'pikepushups') return 'bodyweight_pike_push_ups';
  if (norm === 'hammercurl' || norm === 'hammercurls') return 'dumbbell_hammer_curls';
  if (norm === 'skullcrusher' || norm === 'skullcrushers') return 'dumbbell_skull_crushers';
  if (norm === 'tricepextension' || norm === 'tricepextensions') return 'dumbbell_tricep_extensions';
  if (norm === 'forwardlunge' || norm === 'forwardlunges') return 'bodyweight_forward_lunges';
  if (norm === 'dumbbelllunge' || norm === 'dumbbelllunges') return 'dumbbell_forward_lunges';
  if (norm === 'kettlebelllunge' || norm === 'kettlebelllunges') return 'kettlebell_forward_lunges';
  if (norm === 'walkinglunge' || norm === 'walkinglunges') return 'bodyweight_walking_lunges';
  if (norm === 'reverselunge' || norm === 'reverselunges') return 'bodyweight_reverse_lunges';
  if (norm === 'bulgariansplitsquat' || norm === 'bulgariansplitsquats') return 'dumbbell_bulgarian_split_squats';
  if (norm.includes('gobletsquatkettlebell') || (norm.includes('gobletsquat') && norm.includes('kettlebell'))) return 'goblet_squats_kettlebell';
  if (norm.includes('dumbbellgobletsquat') || norm.includes('gobletsquatdumbbell') || norm.includes('gobletsquat')) return 'dumbbell_goblet_squats';
  if (norm.includes('dumbbellromaniandeadlift')) return 'dumbbell_romanian_deadlifts';
  if (norm.includes('kettlebellromaniandeadlift')) return 'kettlebell_romanian_deadlift';
  if (norm.includes('barbellromaniandeadlift') || norm === 'romaniandeadlift' || norm === 'romaniandeadlifts') return 'barbell_romanian_deadlift';
  // triceps_dips canonical slug mapping
  if (
    norm === 'dip' ||
    norm === 'dips' ||
    (norm.includes('tricep') && norm.includes('dip')) ||
    norm.includes('chairbench') ||
    norm.includes('sturdychair')
  ) {
    return 'bodyweight_triceps_dips';
  }
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

const ALIAS_CLUSTER_LIST: string[][] = [
  ['bodyweight_triceps_dips', 'triceps_dips', 'tricep_dips', 'triceps_dips_using_a_sturdy_chair_bench', 'tricepsdips', 'tricepdips', 'tricepsdip', 'tricepdip', 'dip', 'dips'],
  ['bodyweight_pike_push_ups', 'pike_push_ups', 'pike_push_up', 'pike_pushups', 'bodyweightpikepushups', 'pikepushups', 'pikepushup'],
  ['bodyweight_incline_push_ups', 'incline_push_ups', 'bodyweightinclinepushups', 'inclinepushups'],
  ['bodyweight_diamond_push_ups', 'diamond_push_ups', 'bodyweightdiamondpushups', 'diamondpushups'],
  ['bodyweight_push_ups', 'push_ups', 'pushup', 'pushups', 'bodyweightpushups'],
  ['dumbbell_bulgarian_split_squats', 'bulgarian_split_squats', 'bulgarian_split_squats_dumbbell', 'dumbbellbulgariansplitsquats', 'bulgariansplitsquats'],
  ['bodyweight_bulgarian_split_squats', 'bodyweightbulgariansplitsquats'],
  ['kettlebell_bulgarian_split_squats', 'kettlebellbulgariansplitsquats'],
  ['dumbbell_hammer_curls', 'hammer_curls', 'hammer_curl', 'dumbbellhammercurls', 'hammercurls'],
  ['dumbbell_skull_crushers', 'skull_crushers', 'skull_crusher', 'dumbbellskullcrushers', 'skullcrushers'],
  ['dumbbell_tricep_extensions', 'tricep_extensions', 'triceps_extensions', 'tricep_extension', 'dumbbelltricepextensions', 'tricepextensions'],
  ['kettlebell_tricep_extensions', 'kettlebelltricepextensions'],
  ['bodyweight_forward_lunges', 'forward_lunges', 'forward_lunge', 'bodyweight_lunges', 'lunges', 'bodyweightforwardlunges', 'forwardlunges'],
  ['dumbbell_forward_lunges', 'dumbbell_lunges', 'dumbbell_lunge', 'dumbbellforwardlunges', 'dumbbelllunges'],
  ['kettlebell_forward_lunges', 'kettlebell_lunges', 'kettlebell_lunge', 'kettlebellforwardlunges', 'kettlebelllunges'],
  ['bodyweight_walking_lunges', 'walking_lunges', 'walking_lunge', 'bodyweightwalkinglunges', 'walkinglunges'],
  ['bodyweight_reverse_lunges', 'reverse_lunges', 'reverse_lunge', 'reverse_lunges_alternating_legs', 'bodyweightreverselunges', 'reverselunges'],
  ['bodyweight_burpees', 'burpees', 'burpee', 'burpees_no_push_up_if_preferred', 'bodyweightburpees'],
  ['bodyweight_jumping_jacks', 'jumping_jacks', 'jumping_jack', 'bodyweightjumpingjacks', 'jumpingjacks'],
  ['bodyweight_high_knees', 'high_knees', 'high_knee', 'bodyweighthighknees', 'highknees'],
  ['bodyweight_mountain_climbers', 'mountain_climbers', 'mountain_climber', 'bodyweightmountainclimbers', 'mountainclimbers'],
  ['bodyweight_bicycle_crunches', 'bicycle_crunches', 'bicycle_crunch', 'bodyweightbicyclecrunches', 'bicyclecrunches'],
  ['pull_up_bar_hanging_leg_raises', 'hanging_leg_raises', 'leg_raises', 'leg_raise', 'pullupbarhanginglegraises', 'hanginglegraises', 'legraises'],
  ['pull_up_bar_pull_ups', 'pull_ups', 'pull_up', 'pullup', 'pullups', 'pullupbarpullups'],
  ['pull_up_bar_chin_ups', 'chin_ups', 'chin_up', 'pullupbarchinups', 'chinups'],
  ['bodyweight_plank', 'plank', 'plank_hold', 'bodyweightplank'],
  ['bodyweight_side_plank', 'side_plank', 'bodyweightsideplank', 'sideplank'],
  ['bodyweight_crunches', 'crunches', 'crunch', 'bodyweightcrunches'],
  ['bodyweight_hollow_body_hold', 'hollow_body_hold', 'hollow_hold', 'bodyweighthollowbodyhold', 'hollowbodyhold'],
  ['bodyweight_superman', 'superman', 'bodyweightsuperman'],
  ['bodyweight_calf_raises', 'calf_raises', 'calf_raise', 'calfraise', 'bodyweightcalfraises', 'calfraises'],
  ['dumbbell_calf_raises', 'dumbbellcalfraises'],
  ['kettlebell_calf_raises', 'kettlebellcalfraises'],
  ['kettlebell_swings', 'kettlebellswings'],
];

export const getCanonicalExerciseAliases = (raw: string | number = ''): string[] => {
  const norm = normalizeExerciseKey(raw);
  const slug = getExerciseSlug(raw);
  const rawStr = String(raw).trim().toLowerCase();

  const aliases = new Set<string>();
  if (norm) aliases.add(norm);
  if (slug) aliases.add(slug);
  if (rawStr) aliases.add(rawStr);

  for (const cluster of ALIAS_CLUSTER_LIST) {
    if (cluster.includes(slug) || cluster.includes(norm) || cluster.includes(rawStr)) {
      cluster.forEach((entry) => aliases.add(entry));
    }
  }

  // Banded Resistance Exercises
  if (norm.includes('bandedpullapart') || slug.includes('banded_pull_apart')) {
    aliases.add('banded_pull_aparts');
    aliases.add('bandedpullapart');
    aliases.add('bandedpullaparts');
  } else if (norm.includes('bandedlateralwalk') || slug.includes('banded_lateral_walk')) {
    aliases.add('banded_lateral_walks');
    aliases.add('bandedlateralwalks');
  } else if (norm.includes('bandedfacepull') || slug.includes('banded_face_pull')) {
    aliases.add('banded_face_pulls');
    aliases.add('bandedfacepulls');
  } else if (norm.includes('bandedpushdown') || slug.includes('banded_push_down')) {
    aliases.add('banded_push_downs');
    aliases.add('bandedpushdowns');
  } else if (
    norm.includes('resistancebandlateralraise') ||
    slug.includes('resistance_band_lateral_raise') ||
    (norm.includes('lateralraise') && (norm.includes('resistanceband') || norm.includes('band')))
  ) {
    aliases.add('resistance_band_lateral_raises');
    aliases.add('resistancebandlateralraises');
  } else if (
    norm.includes('resistancebandshoulderpress') ||
    slug.includes('resistance_band_shoulder_press') ||
    ((norm.includes('shoulderpress') || norm.includes('overheadpress')) && (norm.includes('resistanceband') || norm.includes('band')))
  ) {
    aliases.add('resistance_band_shoulder_press');
    aliases.add('resistancebandshoulderpress');
  } else if (
    norm.includes('resistancebandbicepcurl') ||
    slug.includes('resistance_band_bicep_curl') ||
    (norm.includes('bicepcurl') && (norm.includes('resistanceband') || norm.includes('band')))
  ) {
    aliases.add('resistance_band_bicep_curls');
    aliases.add('resistancebandbicepcurls');
  } else if (norm.includes('bandedglutebridge') || slug.includes('banded_glute_bridge')) {
    aliases.add('banded_glute_bridges');
    aliases.add('bandedglutebridges');
  } else if (norm.includes('dumbbellromaniandeadlift') || slug.includes('dumbbell_romanian_deadlift')) {
    aliases.add('dumbbell_romanian_deadlifts');
    aliases.add('dumbbellromaniandeadlifts');
    aliases.add('dumbbell_romanian_deadlift');
    aliases.add('dumbbellromaniandeadlift');
  } else if (norm.includes('kettlebellromaniandeadlift') || slug.includes('kettlebell_romanian_deadlift')) {
    aliases.add('kettlebell_romanian_deadlift');
    aliases.add('kettlebellromaniandeadlift');
  } else if (norm.includes('barbellromaniandeadlift') || slug.includes('barbell_romanian_deadlift')) {
    aliases.add('barbell_romanian_deadlift');
    aliases.add('barbellromaniandeadlift');
  } else if (norm.includes('barbelldeadlift') || slug === 'barbell_deadlift' || slug === 'deadlift' || norm === 'deadlift') {
    aliases.add('barbell_deadlift');
    aliases.add('barbelldeadlift');
    aliases.add('deadlift');
    aliases.add('deadlifts');
  } else if (norm.includes('pikepushup') || slug.includes('pike_push_up')) {
    aliases.add('pike_push_ups');
    aliases.add('pikepushups');
  } else if (norm.includes('inclinepushup') || slug.includes('incline_push_up')) {
    aliases.add('incline_push_ups');
    aliases.add('inclinepushups');
  } else if (norm.includes('diamondpushup') || slug.includes('diamond_push_up')) {
    aliases.add('diamond_push_ups');
    aliases.add('diamondpushups');
  } else if (norm.includes('bodyweightpushup') || slug === 'push_ups' || slug === 'pushup' || norm === 'pushup') {
    aliases.add('bodyweight_push_ups');
    aliases.add('bodyweightpushups');
    aliases.add('push_ups');
    aliases.add('pushup');
    aliases.add('pushups');
  } else if (norm.includes('barbellbacksquat') || slug.includes('barbell_back_squat')) {
    aliases.add('barbell_back_squat');
    aliases.add('barbellbacksquat');
  } else if (
    norm.includes('gobletsquatkettlebell') ||
    slug.includes('goblet_squats_kettlebell') ||
    (norm.includes('gobletsquat') && norm.includes('kettlebell'))
  ) {
    aliases.add('goblet_squats_kettlebell');
    aliases.add('gobletsquatskettlebell');
  } else if (
    norm.includes('dumbbellgobletsquat') ||
    norm.includes('gobletsquatdumbbell') ||
    norm.includes('gobletsquat') ||
    slug.includes('dumbbell_goblet_squat') ||
    slug.includes('goblet_squats_dumbbell') ||
    slug.includes('goblet_squats')
  ) {
    aliases.add('dumbbell_goblet_squats');
    aliases.add('dumbbell_goblet_squat');
    aliases.add('dumbbellgobletsquats');
    aliases.add('dumbbellgobletsquat');
    aliases.add('goblet_squats_dumbbell');
    aliases.add('gobletsquatdumbbell');
    aliases.add('goblet_squats');
    aliases.add('gobletsquats');
    aliases.add('goblet_squat');
    aliases.add('gobletsquat');
  } else if (norm.includes('bulgariansplit') || slug.includes('bulgarian_split')) {
    aliases.add('bulgarian_split_squats');
    aliases.add('bulgariansplitsquats');
  } else if (norm.includes('jumpsquat') || slug.includes('jump_squat')) {
    aliases.add('jump_squats');
    aliases.add('jumpsquats');
  } else if (norm.includes('bodyweightsquat') || slug === 'squat' || slug === 'squats' || norm === 'squat') {
    aliases.add('bodyweight_squats');
    aliases.add('bodyweightsquats');
    aliases.add('squat');
    aliases.add('squats');
  } else if (norm.includes('dumbbellbenchpress') || slug.includes('dumbbell_bench_press')) {
    aliases.add('dumbbell_bench_press');
    aliases.add('dumbbellbenchpress');
  } else if (norm.includes('inclinebarbellbenchpress') || slug.includes('incline_barbell_bench_press')) {
    aliases.add('incline_barbell_bench_press');
    aliases.add('inclinebarbellbenchpress');
  } else if (norm.includes('declinebarbellbenchpress') || slug.includes('decline_barbell_bench_press')) {
    aliases.add('decline_barbell_bench_press');
    aliases.add('declinebarbellbenchpress');
  } else if (norm.includes('barbellbenchpress') || slug === 'bench_press' || norm === 'benchpress') {
    aliases.add('barbell_bench_press');
    aliases.add('barbellbenchpress');
  } else if (norm.includes('barbellbicepcurl') || slug.includes('barbell_bicep_curl')) {
    aliases.add('barbell_bicep_curls');
    aliases.add('barbellbicepcurls');
  } else if (norm.includes('hammercurl') || slug.includes('hammer_curl')) {
    aliases.add('hammer_curls');
    aliases.add('hammercurls');
  } else if (norm.includes('bicepcurl') || slug.includes('bicep_curl') || slug === 'bicep_curl' || slug === 'bicep_curls') {
    aliases.add('dumbbell_bicep_curls');
    aliases.add('dumbbellbicepcurls');
    aliases.add('dumbbellbicepcurl');
    aliases.add('bicep_curl');
    aliases.add('bicep_curls');
    aliases.add('bicepcurl');
    aliases.add('bicepcurls');
  } else if (
    norm.includes('lateralraise') ||
    slug.includes('lateral_raise') ||
    slug === 'lateral_raises' ||
    slug === 'lateral_raise'
  ) {
    aliases.add('dumbbell_lateral_raises');
    aliases.add('dumbbelllateralraises');
    aliases.add('dumbbelllateralraise');
    aliases.add('lateral_raise');
    aliases.add('lateral_raises');
    aliases.add('lateralraise');
    aliases.add('lateralraises');
    aliases.add('dumbbell_lateral_raise');
  } else if (norm.includes('shoulderpress') || slug.includes('shoulder_press')) {
    aliases.add('dumbbell_shoulder_press');
    aliases.add('dumbbellshoulderpress');
    aliases.add('shoulder_press');
    aliases.add('shoulderpress');
  } else if (norm.includes('calfraise') || slug.includes('calf_raise') || norm.includes('calfraises')) {
    aliases.add('bodyweight_calf_raises');
    aliases.add('bodyweightcalfraises');
    aliases.add('calf_raises');
    aliases.add('calfraise');
  } else if (norm.includes('legraise') || slug.includes('leg_raise') || norm.includes('legraises')) {
    aliases.add('hanging_leg_raises');
    aliases.add('hanginglegraises');
    aliases.add('leg_raises');
    aliases.add('legraise');
  } else if (norm.includes('russiantwist') || slug.includes('russian_twist')) {
    aliases.add('kettlebell_russian_twists');
    aliases.add('kettlebellrussiantwists');
    aliases.add('russian_twist');
    aliases.add('russian_twists');
  } else if (norm.includes('glutebridge') || slug.includes('glute_bridge')) {
    aliases.add('banded_glute_bridges');
    aliases.add('bandedglutebridges');
    aliases.add('glute_bridge');
    aliases.add('glute_bridges');
  }

  return Array.from(aliases);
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
  imageUrl?: string;
  videoUrl?: string;
  referenceVideo?: {
    url: string;
    publicId?: string;
    label?: string;
    exerciseName?: string;
    setAt?: string;
  };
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
  imageUrl: '',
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
let memoryCachedBackendDatasets: any[] = [];

type ExerciseSortKey = 'usage' | 'datasets' | 'name' | 'difficulty';

interface ExercisesViewState {
  search: string;
  categoryFilter: string;
  difficultyFilter: string;
  equipmentFilter: string;
  targetMuscleFilter: string;
  aiStatusFilter: string;
  sortBy: ExerciseSortKey;
  currentPage: number;
  lastOpenedSlug: string | null;
  scrollTop: number;
}

const EXERCISES_VIEW_STATE_KEY = 'fitsense_admin_exercises_view_state';
const EXERCISE_SORT_KEYS: ExerciseSortKey[] = ['usage', 'datasets', 'name', 'difficulty'];

const readExercisesViewState = (): Partial<ExercisesViewState> => {
  try {
    const raw = sessionStorage.getItem(EXERCISES_VIEW_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeExercisesViewState = (patch: Partial<ExercisesViewState>) => {
  try {
    sessionStorage.setItem(
      EXERCISES_VIEW_STATE_KEY,
      JSON.stringify({ ...readExercisesViewState(), ...patch })
    );
  } catch {}
};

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
    writeExercisesViewState({
      lastOpenedSlug: slug,
      scrollTop: document.querySelector('main')?.scrollTop ?? 0,
    });
    setLastOpenedSlug(slug);
    try {
      localStorage.setItem('fitsense_admin_page', 'datasets');
      localStorage.setItem('fitsense_admin_selected_exercise', slug);
      window.location.hash = `datasets?exercise=${encodeURIComponent(slug)}`;
    } catch {}
    if (onNavigate) {
      onNavigate('datasets', slug);
    }
  };

  // Search & Filter state (restored from the last visit so returning from Datasets keeps the list view)
  const [savedView] = useState<Partial<ExercisesViewState>>(readExercisesViewState);
  const [search, setSearch] = useState(savedView.search ?? '');
  const [categoryFilter, setCategoryFilter] = useState(savedView.categoryFilter ?? 'All');
  const [difficultyFilter, setDifficultyFilter] = useState(savedView.difficultyFilter ?? 'All');
  const [equipmentFilter, setEquipmentFilter] = useState(savedView.equipmentFilter ?? 'All');
  const [targetMuscleFilter, setTargetMuscleFilter] = useState(savedView.targetMuscleFilter ?? 'All');
  const [aiStatusFilter, setAiStatusFilter] = useState(savedView.aiStatusFilter ?? 'All');
  const [sortBy, setSortBy] = useState<ExerciseSortKey>(
    EXERCISE_SORT_KEYS.includes(savedView.sortBy as ExerciseSortKey)
      ? (savedView.sortBy as ExerciseSortKey)
      : 'usage'
  );
  const [lastOpenedSlug, setLastOpenedSlug] = useState<string | null>(savedView.lastOpenedSlug ?? null);
  const pendingViewRestoreRef = useRef<boolean>(Boolean(savedView.lastOpenedSlug));

  // Filter Popover Open State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(
    typeof savedView.currentPage === 'number' && savedView.currentPage >= 1 ? savedView.currentPage : 1
  );

  // Modals state
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | null>(null);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [form, setForm] = useState(emptyExerciseForm);
  const [newCueText, setNewCueText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deletingExercise, setDeletingExercise] = useState<Exercise | null>(null);

  // Exercise Picture Upload Modal State
  const [uploadingPictureEx, setUploadingPictureEx] = useState<Exercise | null>(null);
  const [picturePreview, setPicturePreview] = useState<string>('');
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [pictureUrlInput, setPictureUrlInput] = useState<string>('');
  const [isSavingPicture, setIsSavingPicture] = useState<boolean>(false);
  const [, setImageRefreshKey] = useState<number>(0);
  const pictureFileInputRef = useRef<HTMLInputElement>(null);

  // Mobile Reference Video States
  const [referenceVideos, setReferenceVideos] = useState<Record<string, any>>(() => {
    try {
      const cached = localStorage.getItem('fitsense_reference_videos');
      if (cached) return JSON.parse(cached);
    } catch {}
    return {};
  });
  const [selectingRefEx, setSelectingRefEx] = useState<Exercise | null>(null);
  const [availableRefVideos, setAvailableRefVideos] = useState<Array<{ id: string; url: string; label: string; createdAt?: string }>>([]);
  const [loadingRefVideos, setLoadingRefVideos] = useState<boolean>(false);
  const [previewingRefVideo, setPreviewingRefVideo] = useState<{ url: string; title: string; label: string } | null>(null);
  const [isDownloadingRef, setIsDownloadingRef] = useState(false);

  const cleanVideoUrl = (u?: string): string => {
    if (!u) return '';
    return u.split('?')[0].replace(/^https?:\/\//, '').trim();
  };

  const getExerciseRefVideo = (e: { id: string | number; name: string; referenceVideo?: any }) => {
    const keys = Array.from(new Set([
      ...getCanonicalExerciseAliases(e.name),
      ...getCanonicalExerciseAliases(e.id),
      normalizeExerciseKey(e.name),
      getExerciseSlug(e.name),
      String(e.id),
      normalizeExerciseKey(String(e.id)),
      e.name,
    ])).filter(Boolean);

    for (const k of keys) {
      const found = referenceVideos[k];
      if (found && (found.url || found.video_url)) {
        return {
          ...found,
          url: found.url || found.video_url,
        };
      }
    }

    if (e.referenceVideo && (e.referenceVideo.url || e.referenceVideo.video_url)) {
      return {
        ...e.referenceVideo,
        url: e.referenceVideo.url || e.referenceVideo.video_url,
      };
    }

    return null;
  };

  const isCurrentVideo = (itemUrl: string) => {
    if (!selectingRefEx) return false;
    const currentRef = getExerciseRefVideo(selectingRefEx);
    if (!currentRef?.url) return false;
    return cleanVideoUrl(currentRef.url) === cleanVideoUrl(itemUrl);
  };

  const openSelectRefVideo = async (exercise: Exercise) => {
    setSelectingRefEx(exercise);

    const targetAliases = new Set([
      ...getCanonicalExerciseAliases(exercise.name),
      ...getCanonicalExerciseAliases(exercise.id),
      String(exercise.id).toLowerCase(),
      normalizeExerciseKey(exercise.name),
      getExerciseSlug(exercise.name),
      exercise.name.toLowerCase().trim(),
    ]);

    const collectedVideos: Array<{ id: string; url: string; label: string; createdAt?: string }> = [];
    const seenUrls = new Set<string>();

    const addVideo = (vItem: { id: string; url: string; label: string; createdAt?: string }) => {
      if (!vItem.url) return;
      const cleanUrl = cleanVideoUrl(vItem.url);
      if (!seenUrls.has(cleanUrl)) {
        seenUrls.add(cleanUrl);
        collectedVideos.push(vItem);
      }
    };

    const isMatch = (itemFields: any[]): boolean => {
      return itemFields.some((f) => {
        if (!f) return false;
        const aliases = getCanonicalExerciseAliases(f);
        return aliases.some((a) => targetAliases.has(a)) || targetAliases.has(String(f).toLowerCase().trim());
      });
    };

    const unpackDatasets = (datasetList: any[]) => {
      if (!Array.isArray(datasetList)) return;
      datasetList.forEach((item: any, idx: number) => {
        const matches = isMatch([
          item.exerciseId,
          item.exercise_id,
          item.exerciseName,
          item.exercise_name,
          item.name,
        ]);
        if (!matches) return;

        if (Array.isArray(item.samples) && item.samples.length > 0) {
          item.samples.forEach((sample: any, sIdx: number) => {
            const sampleUrl = sample.url?.startsWith('http://')
              ? sample.url.replace('http://', 'https://')
              : sample.url;
            if (sampleUrl && !sampleUrl.startsWith('blob:') && !sampleUrl.includes('localhost')) {
              addVideo({
                id: sample.id || `${item.id || 'dataset'}-${sIdx}`,
                url: sampleUrl,
                label:
                  sample.label === 'form_violation' || sample.label === 'Form Violation'
                    ? 'Form Violation'
                    : 'Good Form',
                createdAt: sample.createdAt
                  ? String(sample.createdAt).split('T')[0]
                  : item.uploadDate
                    ? String(item.uploadDate).split('T')[0]
                    : undefined,
              });
            }
          });
        } else if (item.videoUrl || item.url) {
          const directUrl = (item.videoUrl || item.url)?.startsWith('http://')
            ? (item.videoUrl || item.url).replace('http://', 'https://')
            : item.videoUrl || item.url;
          if (directUrl && !directUrl.startsWith('blob:') && !directUrl.includes('localhost')) {
            addVideo({
              id: String(item.id || `dataset-${idx}`),
              url: directUrl,
              label:
                item.label === 'form_violation' || item.label === 'Form Violation'
                  ? 'Form Violation'
                  : 'Good Form',
              createdAt: item.uploadDate ? String(item.uploadDate).split('T')[0] : undefined,
            });
          }
        }
      });
    };

    // 1. Instantly unpack from localStorage user uploads/recordings
    try {
      const localRaw = localStorage.getItem('fitsense_uploaded_datasets');
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        unpackDatasets(parsed);
      }
    } catch (err) {
      console.warn('Error reading local datasets:', err);
    }

    // 2. Instantly unpack from memory and session-cached backend datasets
    if (memoryCachedBackendDatasets.length === 0) {
      try {
        const sessRaw = sessionStorage.getItem('fitsense_cached_backend_datasets');
        if (sessRaw) memoryCachedBackendDatasets = JSON.parse(sessRaw);
      } catch {}
    }
    if (memoryCachedBackendDatasets.length > 0) {
      unpackDatasets(memoryCachedBackendDatasets);
    }

    // Set whatever we have immediately (0ms latency)
    setAvailableRefVideos([...collectedVideos]);
    setLoadingRefVideos(collectedVideos.length === 0);

    // 3. Asynchronously refresh from Backend and AI Engine
    const token = localStorage.getItem('fitsense_admin_token');

    // Fetch Backend Datasets (fast 15s timeout)
    axios
      .get(`${BACKEND_URL}/admin/datasets`, {
        headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
        timeout: 15000,
      })
      .then((res) => {
        if (Array.isArray(res.data)) {
          memoryCachedBackendDatasets = res.data;
          try {
            sessionStorage.setItem('fitsense_cached_backend_datasets', JSON.stringify(res.data));
          } catch {}
          unpackDatasets(res.data);
          setAvailableRefVideos([...collectedVideos]);
          setLoadingRefVideos(false);
        }
      })
      .catch((err) => {
        console.warn('Backend datasets refresh error:', err);
      });

    // Fetch AI Engine Cloudinary Videos (fast 15s timeout)
    axios
      .get(`${AI_ENGINE_URL}/dataset/list`, { timeout: 15000 })
      .then((aiRes) => {
        if (aiRes.data?.status === 'success' && Array.isArray(aiRes.data.videos)) {
          aiRes.data.videos.forEach((v: any, idx: number) => {
            const matches = isMatch([
              v.exercise_id,
              v.exercise_name,
              v.exerciseId,
              v.exerciseName,
              v.filename,
              v.public_id,
            ]);
            if (!matches) return;

            const vUrl = v.url?.startsWith('http://') ? v.url.replace('http://', 'https://') : v.url;
            if (vUrl && !vUrl.startsWith('blob:')) {
              addVideo({
                id: v.public_id || v.id || `ai-${idx}`,
                url: vUrl,
                label:
                  v.label === 'form_violation' || v.label === 'Form Violation'
                    ? 'Form Violation'
                    : 'Good Form',
                createdAt: v.created_at ? String(v.created_at).split('T')[0] : undefined,
              });
            }
          });
          setAvailableRefVideos([...collectedVideos]);
        }
      })
      .catch((err) => {
        console.warn('AI engine list fetch error:', err);
      })
      .finally(() => {
        setLoadingRefVideos(false);
      });
  };

  const handleSetRefVideoFromList = (videoUrl: string, label: string, publicId?: string) => {
    if (!selectingRefEx) return;
    const targetEx = selectingRefEx;
    const cleanUrlStr = videoUrl.startsWith('http://') ? videoUrl.replace('http://', 'https://') : videoUrl;

    const keys = Array.from(new Set([
      ...getCanonicalExerciseAliases(targetEx.name),
      ...getCanonicalExerciseAliases(targetEx.id),
      normalizeExerciseKey(targetEx.name),
      getExerciseSlug(targetEx.name),
      String(targetEx.id),
      normalizeExerciseKey(String(targetEx.id)),
      targetEx.name,
    ])).filter(Boolean);

    const videoEntry = {
      url: cleanUrlStr,
      video_url: cleanUrlStr,
      publicId: publicId || '',
      public_id: publicId || '',
      label: label || 'Good Form',
      exerciseName: targetEx.name,
      exercise_name: targetEx.name,
      exerciseId: targetEx.id,
      exercise_id: targetEx.id,
      updatedAt: new Date().toISOString(),
    };

    // 1. Instant optimistic update across state, exercises list, and localStorage
    setReferenceVideos((prev) => {
      const next = { ...prev };
      keys.forEach((k) => { next[k] = videoEntry; });
      return next;
    });

    setExercises((prev) =>
      prev.map((item) =>
        item.id === targetEx.id || normalizeExerciseKey(item.name) === normalizeExerciseKey(targetEx.name)
          ? { ...item, referenceVideo: videoEntry }
          : item
      )
    );

    try {
      const stored = JSON.parse(localStorage.getItem('fitsense_reference_videos') || '{}');
      keys.forEach((k) => { stored[k] = videoEntry; });
      localStorage.setItem('fitsense_reference_videos', JSON.stringify(stored));
    } catch {}

    window.dispatchEvent(new CustomEvent('fitsense_ref_video_updated', {
      detail: { keys, entry: videoEntry }
    }));

    setToastMessage(`Assigned mobile reference video for ${targetEx.name}!`);

    // 2. Background non-blocking persistence
    const token = localStorage.getItem('fitsense_admin_token');
    const slug = getExerciseSlug(targetEx.name || targetEx.id);
    const aiPayload = {
      exercise_id: slug,
      raw_exercise_id: String(targetEx.id),
      exercise_name: targetEx.name,
      video_url: cleanUrlStr,
      public_id: publicId,
      label,
    };
    const backendPayload = {
      videoUrl: cleanUrlStr,
      publicId,
      label,
      name: targetEx.name,
      exercise_id: slug,
      id: String(targetEx.id),
    };

    Promise.allSettled([
      axios.post(`${AI_ENGINE_URL}/dataset/reference_video`, aiPayload, { timeout: 35000 }),
      axios.post(`${BACKEND_URL}/datasets/reference-video`, backendPayload, { timeout: 35000 }),
      axios.post(`${BACKEND_URL}/admin/exercises/${targetEx.id}/reference-video`, backendPayload, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 35000,
      }),
    ]).catch((err) => {
      console.warn('Background sync warning for reference video:', err);
    });
  };

  const handleUnsetRefVideoFromList = () => {
    if (!selectingRefEx) return;
    const targetEx = selectingRefEx;
    const slug = getExerciseSlug(targetEx.name || targetEx.id);

    const keys = Array.from(new Set([
      ...getCanonicalExerciseAliases(targetEx.name),
      ...getCanonicalExerciseAliases(targetEx.id),
      normalizeExerciseKey(targetEx.name),
      slug,
      getExerciseSlug(targetEx.name),
      String(targetEx.id),
      normalizeExerciseKey(String(targetEx.id)),
      targetEx.name,
    ])).filter(Boolean);

    // 1. Instant optimistic removal
    setReferenceVideos((prev) => {
      const next = { ...prev };
      keys.forEach((k) => { delete next[k]; });
      return next;
    });

    setExercises((prev) =>
      prev.map((item) =>
        item.id === targetEx.id || normalizeExerciseKey(item.name) === normalizeExerciseKey(targetEx.name)
          ? { ...item, referenceVideo: undefined }
          : item
      )
    );

    try {
      const stored = JSON.parse(localStorage.getItem('fitsense_reference_videos') || '{}');
      keys.forEach((k) => { delete stored[k]; });
      localStorage.setItem('fitsense_reference_videos', JSON.stringify(stored));
    } catch {}

    window.dispatchEvent(new CustomEvent('fitsense_ref_video_removed', {
      detail: { keys }
    }));

    setToastMessage(`Removed mobile reference video for ${targetEx.name}.`);

    // 2. Background non-blocking deletion
    const token = localStorage.getItem('fitsense_admin_token');
    Promise.allSettled([
      axios.delete(`${AI_ENGINE_URL}/dataset/reference_video`, {
        params: { exercise_id: slug },
        timeout: 35000,
      }),
      axios.delete(`${AI_ENGINE_URL}/dataset/reference_video`, {
        params: { exercise_id: String(targetEx.id) },
        timeout: 35000,
      }),
      axios.delete(`${BACKEND_URL}/datasets/reference-video`, {
        params: { exercise_id: String(targetEx.id), name: targetEx.name },
        timeout: 35000,
      }),
      axios.delete(`${BACKEND_URL}/admin/exercises/${targetEx.id}/reference-video`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { name: targetEx.name },
        timeout: 35000,
      }),
    ]).catch((err) => {
      console.warn('Background delete warning for reference video:', err);
    });
  };

  const fetchDatasetCounts = async () => {
    const token = localStorage.getItem('fitsense_admin_token');
    const newCounts: Record<string, number> = {};
    const seenFp = new Set<string>();

    const LEGACY_RECORD_SLUG_MAP: Record<string, string> = {
      bicep_curl: 'dumbbell_bicep_curls',
      bicep_curls: 'dumbbell_bicep_curls',
      lateral_raise: 'dumbbell_lateral_raises',
      lateral_raises: 'dumbbell_lateral_raises',
      shoulder_press: 'dumbbell_shoulder_press',
      deadlift: 'barbell_deadlift',
      squat: 'bodyweight_squats',
      squats: 'bodyweight_squats',
      push_ups: 'bodyweight_push_ups',
      pushup: 'bodyweight_push_ups',
      pushups: 'bodyweight_push_ups',
      calf_raises: 'bodyweight_calf_raises',
      calfraise: 'bodyweight_calf_raises',
      leg_raises: 'pull_up_bar_hanging_leg_raises',
      legraise: 'pull_up_bar_hanging_leg_raises',
      hanging_leg_raises: 'pull_up_bar_hanging_leg_raises',
      forward_lunges: 'bodyweight_forward_lunges',
      forward_lunge: 'bodyweight_forward_lunges',
      dumbbell_lunges: 'dumbbell_forward_lunges',
      kettlebell_lunges: 'kettlebell_forward_lunges',
      bulgarian_split_squats: 'dumbbell_bulgarian_split_squats',
      hammer_curls: 'dumbbell_hammer_curls',
      skull_crushers: 'dumbbell_skull_crushers',
      tricep_extensions: 'dumbbell_tricep_extensions',
      pike_push_ups: 'bodyweight_pike_push_ups',
      burpees: 'bodyweight_burpees',
      jumping_jacks: 'bodyweight_jumping_jacks',
      high_knees: 'bodyweight_high_knees',
      mountain_climbers: 'bodyweight_mountain_climbers',
      bicycle_crunches: 'bodyweight_bicycle_crunches',
      plank: 'bodyweight_plank',
      pull_up: 'pull_up_bar_pull_ups',
      pull_ups: 'pull_up_bar_pull_ups',
      triceps_dips: 'bodyweight_triceps_dips',
      triceps_dips_using_a_sturdy_chair_bench: 'bodyweight_triceps_dips',
      walking_lunges: 'bodyweight_walking_lunges',
      reverse_lunges: 'bodyweight_reverse_lunges',
      reverse_lunges_alternating_legs: 'bodyweight_reverse_lunges',
      crunches: 'bodyweight_crunches',
      hollow_body_hold: 'bodyweight_hollow_body_hold',
      superman: 'bodyweight_superman',
    };

    const record = (rawName: string, fpKey: string) => {
      const rawLower = String(rawName || '').trim().toLowerCase();
      const ex = LEGACY_RECORD_SLUG_MAP[rawLower] || String(rawName || '');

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
        memoryCachedBackendDatasets = bRes.value.data;
        try {
          sessionStorage.setItem('fitsense_cached_backend_datasets', JSON.stringify(bRes.value.data));
        } catch {}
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

      // Backend PostgreSQL catalog is the single source of truth; clear legacy local hides
      try {
        localStorage.removeItem('fitsense_deleted_exercises');
      } catch {}

      // 1. Strictly deduplicate exercises by canonical normalized key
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
        } else if (norm === 'legraise' || norm === 'legraises' || norm === 'hanginglegraise' || norm === 'hanginglegraises') {
          name = 'Pull-Up Bar Hanging Leg Raises';
        } else if (norm === 'pullup' || norm === 'pullups') {
          name = 'Pull-Up Bar Pull-Ups';
        } else if (norm === 'plank') {
          name = 'Bodyweight Plank';
        } else if (norm === 'bulgariansplitsquat' || norm === 'bulgariansplitsquats') {
          name = 'Dumbbell Bulgarian Split Squats';
        } else if (norm === 'hammercurl' || norm === 'hammercurls') {
          name = 'Dumbbell Hammer Curls';
        } else if (norm === 'skullcrusher' || norm === 'skullcrushers') {
          name = 'Dumbbell Skull Crushers';
        } else if (norm === 'tricepextension' || norm === 'tricepextensions') {
          name = 'Dumbbell Tricep Extensions';
        } else if (norm === 'forwardlunge' || norm === 'forwardlunges') {
          name = 'Bodyweight Forward Lunges';
        } else if (norm === 'dumbbelllunge' || norm === 'dumbbelllunges') {
          name = 'Dumbbell Forward Lunges';
        } else if (norm === 'kettlebelllunge' || norm === 'kettlebelllunges') {
          name = 'Kettlebell Forward Lunges';
        } else if (norm === 'russiantwist' || norm === 'russiantwists') {
          name = 'Kettlebell Russian Twists';
        } else if (norm === 'glutebridge' || norm === 'glutebridges') {
          name = 'Banded Glute Bridges';
        } else if (norm === 'reverselunge' || norm === 'reverselunges') {
          name = 'Bodyweight Reverse Lunges';
        } else if (norm === 'walkinglunge' || norm === 'walkinglunges') {
          name = 'Bodyweight Walking Lunges';
        } else if (norm === 'pikepushup' || norm === 'pikepushups') {
          name = 'Bodyweight Pike Push-Ups';
        } else if (norm === 'burpee' || norm === 'burpees') {
          name = 'Bodyweight Burpees';
        } else if (norm === 'jumpingjack' || norm === 'jumpingjacks') {
          name = 'Bodyweight Jumping Jacks';
        } else if (norm === 'highknee' || norm === 'highknees') {
          name = 'Bodyweight High Knees';
        } else if (norm === 'mountainclimber' || norm === 'mountainclimbers') {
          name = 'Bodyweight Mountain Climbers';
        } else if (norm === 'bicyclecrunch' || norm === 'bicyclecrunches') {
          name = 'Bodyweight Bicycle Crunches';
        } else if (norm === 'tricepsdip' || norm === 'tricepsdips' || norm === 'tricepdip' || norm === 'tricepdips') {
          name = 'Bodyweight Triceps Dips';
        } else if (norm === 'crunch' || norm === 'crunches') {
          name = 'Bodyweight Crunches';
        } else if (norm === 'hollowbodyhold') {
          name = 'Bodyweight Hollow Body Hold';
        } else if (norm === 'superman') {
          name = 'Bodyweight Superman';
        } else if (
          norm === 'gobletsquat' ||
          norm === 'gobletsquats' ||
          norm === 'dumbbellgobletsquat' ||
          norm === 'dumbbellgobletsquats' ||
          norm.includes('gobletsquatdumbbell') ||
          (norm.includes('gobletsquat') && norm.includes('dumbbell'))
        ) {
          name = 'Dumbbell Goblet Squats';
        } else if (norm.includes('dumbbellromaniandeadlift')) {
          name = 'Dumbbell Romanian Deadlifts';
        } else if (norm.includes('kettlebellromaniandeadlift')) {
          name = 'Kettlebell Romanian Deadlift';
        } else if (norm.includes('barbellromaniandeadlift') || norm === 'romaniandeadlift' || norm === 'romaniandeadlifts') {
          name = 'Barbell Romanian Deadlift';
        }
        let equipment = e.equipment;
        if (name === 'Dumbbell Goblet Squats' && (!equipment || equipment === 'General')) {
          equipment = 'Dumbbells';
        }
        const updated = { ...e, name, equipment };
        const imageUrl = (e as any).imageUrl || getExerciseImageUrl(updated);
        const updatedWithImage = { ...updated, imageUrl };
        const key = normalizeExerciseKey(updatedWithImage.name);
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(updatedWithImage);
        }
      });
      // 3. Fetch Reference Videos mapping with localStorage caching & normalization
      let loadedRefMap: Record<string, any> = {};
      try {
        const cached = localStorage.getItem('fitsense_reference_videos');
        if (cached) loadedRefMap = JSON.parse(cached);
      } catch {}

      try {
        const refRes = await axios.get(`${AI_ENGINE_URL}/dataset/reference_videos`, { timeout: 15000 });
        if (refRes.data?.status === 'success' && refRes.data?.reference_videos) {
          Object.entries(refRes.data.reference_videos).forEach(([k, item]: [string, any]) => {
            const url = item?.url || item?.video_url;
            if (url) {
              const normItem = { ...item, url, video_url: url };
              loadedRefMap[k] = normItem;
              loadedRefMap[normalizeExerciseKey(k)] = normItem;
              if (item.exercise_name) {
                loadedRefMap[normalizeExerciseKey(item.exercise_name)] = normItem;
                loadedRefMap[getExerciseSlug(item.exercise_name)] = normItem;
              }
            }
          });
        }
      } catch {}
      try {
        const token = localStorage.getItem('fitsense_admin_token');
        const bRefRes = await axios.get(`${BACKEND_URL}/admin/exercises/reference-videos`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000,
        });
        if (bRefRes.data?.success && bRefRes.data?.referenceVideos) {
          Object.entries(bRefRes.data.referenceVideos).forEach(([k, item]: [string, any]) => {
            const url = item?.url || item?.video_url;
            if (url) {
              const normItem = { ...item, url, video_url: url };
              loadedRefMap[k] = normItem;
              loadedRefMap[normalizeExerciseKey(k)] = normItem;
              if (item.exerciseName) {
                loadedRefMap[normalizeExerciseKey(item.exerciseName)] = normItem;
                loadedRefMap[getExerciseSlug(item.exerciseName)] = normItem;
              }
            }
          });
        }
      } catch {}

      if (Object.keys(loadedRefMap).length > 0) {
        setReferenceVideos((prev) => ({ ...loadedRefMap, ...prev }));
        try {
          localStorage.setItem('fitsense_reference_videos', JSON.stringify(loadedRefMap));
        } catch {}
      }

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

    const handleImagesUpdated = () => {
      setImageRefreshKey((k) => k + 1);
    };

    const handleRefVideoUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail?.entry && Array.isArray(detail?.keys)) {
        setReferenceVideos((prev) => {
          const next = { ...prev };
          detail.keys.forEach((k: string) => {
            next[k] = detail.entry;
          });
          return next;
        });
        if (detail.exerciseId || detail.exerciseName) {
          setExercises((prev) =>
            prev.map((item) =>
              item.id === detail.exerciseId || normalizeExerciseKey(item.name) === normalizeExerciseKey(detail.exerciseName || '')
                ? { ...item, referenceVideo: detail.entry }
                : item
            )
          );
        }
      }
    };

    const handleRefVideoRemoved = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (Array.isArray(detail?.keys)) {
        setReferenceVideos((prev) => {
          const next = { ...prev };
          detail.keys.forEach((k: string) => {
            delete next[k];
          });
          return next;
        });
        if (detail.exerciseId || detail.exerciseName) {
          setExercises((prev) =>
            prev.map((item) =>
              item.id === detail.exerciseId || normalizeExerciseKey(item.name) === normalizeExerciseKey(detail.exerciseName || '')
                ? { ...item, referenceVideo: undefined }
                : item
            )
          );
        }
      }
    };

    window.addEventListener('fitsense_exercise_images_updated', handleImagesUpdated);
    window.addEventListener('fitsense_ref_video_updated', handleRefVideoUpdated);
    window.addEventListener('fitsense_ref_video_removed', handleRefVideoRemoved);
    return () => {
      window.removeEventListener('fitsense_exercise_images_updated', handleImagesUpdated);
      window.removeEventListener('fitsense_ref_video_updated', handleRefVideoUpdated);
      window.removeEventListener('fitsense_ref_video_removed', handleRefVideoRemoved);
    };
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

  // Reset pagination only when a filter value really changes (not on first mount, so a restored page survives)
  const filterSignature = [
    search,
    categoryFilter,
    difficultyFilter,
    equipmentFilter,
    targetMuscleFilter,
    aiStatusFilter,
    sortBy,
  ].join('\u0001');
  const filterSignatureRef = useRef(filterSignature);
  useEffect(() => {
    if (filterSignatureRef.current === filterSignature) return;
    filterSignatureRef.current = filterSignature;
    setCurrentPage(1);
  }, [filterSignature]);

  // Persist the list view so coming back from Datasets lands on the same page, filters, and sort
  useEffect(() => {
    writeExercisesViewState({
      search,
      categoryFilter,
      difficultyFilter,
      equipmentFilter,
      targetMuscleFilter,
      aiStatusFilter,
      sortBy,
      currentPage,
    });
  }, [search, categoryFilter, difficultyFilter, equipmentFilter, targetMuscleFilter, aiStatusFilter, sortBy, currentPage]);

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

  const availableCategories = useMemo(() => {
    const preferredOrder = ['Upper Body', 'Lower Body', 'Core', 'Cardio'];
    const set = new Set<string>(preferredOrder);
    exercises.forEach((e) => {
      if (e.category && e.category.trim()) set.add(e.category.trim());
    });
    return Array.from(set).sort((a, b) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [exercises]);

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

        const muscleFilterTerms: Record<string, string[]> = {
          chest: ['chest', 'pectoral', 'pec'],
          arm: ['arm', 'bicep', 'tricep', 'brachial', 'forearm'],
          leg: ['leg', 'quad', 'hamstring', 'calf', 'calves', 'gastrocnemius', 'soleus', 'glute'],
          back: ['back', 'latissimus', 'lat', 'rhomboid', 'trapezius', 'erector', 'rear delt'],
          shoulder: ['shoulder', 'delt', 'rotator cuff'],
          core: ['core', 'abdom', 'oblique', 'transverse'],
          glutes: ['glute'],
          'full body': ['full body', 'cardiovascular'],
        };
        const muscleHaystack = `${e.primaryMuscles || ''} ${e.secondaryMuscles || ''} ${e.targetMuscle || ''}`.toLowerCase();
        const muscleTerms = muscleFilterTerms[targetMuscleFilter.toLowerCase()] || [targetMuscleFilter.toLowerCase()];
        const matchMuscle =
          targetMuscleFilter === 'All' ||
          muscleTerms.some((term) => muscleHaystack.includes(term));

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

  // Once the library has loaded, keep the page valid and bring the last opened exercise back into view
  const scrollRestoreRef = useRef<{ exactScrollTop: number | null } | null>(null);
  useEffect(() => {
    if (loading) return;
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
      return;
    }
    if (!pendingViewRestoreRef.current) return;
    pendingViewRestoreRef.current = false;

    const idx = lastOpenedSlug
      ? filteredExercises.findIndex((ex) => getExerciseSlug(ex.name) === lastOpenedSlug)
      : -1;
    if (idx < 0) return;
    const pageOfExercise = Math.floor(idx / EXERCISES_PER_PAGE) + 1;
    scrollRestoreRef.current = {
      exactScrollTop:
        pageOfExercise === currentPage && typeof savedView.scrollTop === 'number' ? savedView.scrollTop : null,
    };
    if (pageOfExercise !== currentPage) setCurrentPage(pageOfExercise);
  }, [loading, currentPage, totalPages, filteredExercises, lastOpenedSlug, savedView.scrollTop]);

  useEffect(() => {
    const pending = scrollRestoreRef.current;
    if (loading || !pending || !lastOpenedSlug) return;
    const row = document.querySelector<HTMLElement>(`tr[data-exercise-slug="${lastOpenedSlug}"]`);
    if (!row) return;
    scrollRestoreRef.current = null;
    const scroller = document.querySelector('main');
    if (pending.exactScrollTop !== null && scroller) {
      scroller.scrollTop = pending.exactScrollTop;
    } else {
      row.scrollIntoView({ block: 'center' });
    }
  }, [loading, paginatedExercises, lastOpenedSlug]);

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
      imageUrl: e.imageUrl || getExerciseImageUrl(e),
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

  // Picture Upload Modal Handlers
  const openUploadPictureModal = (ex: Exercise) => {
    setUploadingPictureEx(ex);
    setPicturePreview(getExerciseImageUrl(ex));
    setPictureFile(null);
    setPictureUrlInput(ex.imageUrl || '');
  };

  const closeUploadPictureModal = () => {
    setUploadingPictureEx(null);
    setPicturePreview('');
    setPictureFile(null);
    setPictureUrlInput('');
    setIsSavingPicture(false);
  };

  const handlePictureFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPictureFile(file);
    try {
      const dataUrl = await fileToDataUrl(file);
      setPicturePreview(dataUrl);
    } catch (err) {
      console.error('Failed to preview image file:', err);
    }
  };

  const handleSavePictureModal = async () => {
    if (!uploadingPictureEx) return;
    setIsSavingPicture(true);
    let finalImageUrl = picturePreview;
    let cloudUploadFailed = false;

    try {
      const token = localStorage.getItem('fitsense_admin_token');

      // 1. If a local file was chosen, try uploading to Cloudinary via AI engine
      if (pictureFile) {
        try {
          const formData = new FormData();
          formData.append('exercise_id', getExerciseSlug(uploadingPictureEx.name));
          formData.append('image', pictureFile);

          const uploadRes = await axios.post(`${AI_ENGINE_URL}/dataset/upload_image`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
          });

          if (uploadRes.data?.url) {
            finalImageUrl = uploadRes.data.url;
          }
        } catch (uploadErr) {
          console.warn('Cloudinary upload via AI engine failed or offline, saving image locally:', uploadErr);
          cloudUploadFailed = true;
          if (!finalImageUrl && picturePreview) {
            finalImageUrl = picturePreview;
          }
        }
      } else if (pictureUrlInput.trim()) {
        finalImageUrl = pictureUrlInput.trim();
      }

      if (!finalImageUrl) {
        alert('Please choose an image file or enter an image web URL.');
        setIsSavingPicture(false);
        return;
      }

      // 2. Persist locally in browser cache
      saveExerciseImage(uploadingPictureEx.id, finalImageUrl);
      saveExerciseImage(uploadingPictureEx.name, finalImageUrl);

      // 3. Persist in shared backend database
      let backendFailed = false;
      let backendErrMsg = '';
      try {
        await axios.post(
          `${BACKEND_URL}/admin/exercises/${uploadingPictureEx.id}/image`,
          { imageUrl: finalImageUrl, name: uploadingPictureEx.name },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch (beErr: any) {
        backendFailed = true;
        backendErrMsg = beErr.response?.data?.message || beErr.message || 'Server sync error';
        console.warn('Backend image sync warning:', beErr);
      }

      // 4. Update in memory state
      setExercises((prev) =>
        prev.map((item) =>
          item.id === uploadingPictureEx.id || normalizeExerciseKey(item.name) === normalizeExerciseKey(uploadingPictureEx.name)
            ? { ...item, imageUrl: finalImageUrl }
            : item
        )
      );

      if (selected && (selected.id === uploadingPictureEx.id || normalizeExerciseKey(selected.name) === normalizeExerciseKey(uploadingPictureEx.name))) {
        setSelected({ ...selected, imageUrl: finalImageUrl });
      }

      if (backendFailed) {
        alert(
          `Image was saved in your local browser cache, but could not be synced to the shared database (${backendErrMsg}). Other team members will not see this image until the backend sync succeeds.`
        );
      } else if (cloudUploadFailed) {
        setToastMessage(`Picture synced directly to shared database for "${uploadingPictureEx.name}".`);
      } else {
        setToastMessage(`Picture updated and synced for "${uploadingPictureEx.name}"!`);
      }
      closeUploadPictureModal();
    } catch (err: any) {
      alert(`Failed to save exercise picture: ${err.message || 'Unknown error'}`);
    } finally {
      setIsSavingPicture(false);
    }
  };

  const handleResetPictureDefault = async () => {
    if (!uploadingPictureEx) return;
    setIsSavingPicture(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      removeExerciseImage(uploadingPictureEx.id);
      removeExerciseImage(uploadingPictureEx.name);
      removeExerciseImage(getExerciseSlug(uploadingPictureEx.name));

      try {
        await axios.post(
          `${BACKEND_URL}/admin/exercises/${uploadingPictureEx.id}/image`,
          { imageUrl: '', name: uploadingPictureEx.name },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch {}

      const defaultUrl = getExerciseImageUrl({
        id: uploadingPictureEx.id,
        name: uploadingPictureEx.name,
        imageUrl: '',
      });
      setExercises((prev) =>
        prev.map((item) =>
          item.id === uploadingPictureEx.id || normalizeExerciseKey(item.name) === normalizeExerciseKey(uploadingPictureEx.name)
            ? { ...item, imageUrl: defaultUrl }
            : item
        )
      );

      if (selected && selected.id === uploadingPictureEx.id) {
        setSelected({ ...selected, imageUrl: defaultUrl });
      }

      setToastMessage(`Restored default picture for "${uploadingPictureEx.name}".`);
      closeUploadPictureModal();
    } catch (err: any) {
      alert(`Failed to reset picture: ${err.message}`);
    } finally {
      setIsSavingPicture(false);
    }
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
        hasAiTracking: form.aiStatus === 'Active',
        description: form.description.trim(),
        instructions: form.instructions.trim(),
        imageUrl: form.imageUrl?.trim() || undefined,
        formCues: form.formCues,
        commonMistakes: form.commonMistakes,
      };

      if (modalMode === 'add') {
        const createRes = await axios.post(`${BACKEND_URL}/admin/exercises`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (form.imageUrl && form.imageUrl.trim()) {
          saveExerciseImage(form.name, form.imageUrl.trim());
          if (createRes.data?.id) {
            saveExerciseImage(createRes.data.id, form.imageUrl.trim());
          }
        }
        setToastMessage(`Exercise "${form.name}" added to master library!`);
      } else if (modalMode === 'edit' && selected) {
        await axios.patch(`${BACKEND_URL}/admin/exercises/${selected.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (form.imageUrl && form.imageUrl.trim()) {
          saveExerciseImage(selected.id, form.imageUrl.trim());
          saveExerciseImage(form.name, form.imageUrl.trim());
        }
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
    const targetEx = deletingExercise;
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const slug = getExerciseSlug(targetEx.name);
      const key = normalizeExerciseKey(targetEx.name);
      const exIdStr = String(targetEx.id);

      // 1. Permanently delete exercise record from PostgreSQL Database
      await axios.delete(`${BACKEND_URL}/admin/exercises/${targetEx.id}`, {
        params: { name: targetEx.name },
        headers: { Authorization: `Bearer ${token}` },
      });

      // 2. Cascade delete datasets on backend and AI engine (Cloudinary + disk + persistence)
      Promise.allSettled([
        axios.delete(`${BACKEND_URL}/admin/exercises/${targetEx.id}/datasets`, {
          params: { name: targetEx.name },
          headers: { Authorization: `Bearer ${token}` },
          timeout: 35000,
        }),
        axios.delete(`${AI_ENGINE_URL}/dataset/exercise_datasets`, {
          params: { exercise_id: slug, exercise_name: targetEx.name },
          timeout: 35000,
        }),
        axios.delete(`${AI_ENGINE_URL}/dataset/reference_video`, {
          params: { exercise_id: slug },
          timeout: 35000,
        }),
      ]).catch((e) => console.warn('Background dataset cleanup note:', e));

      // 3. Immediately purge all local storage datasets for the deleted exercise
      try {
        const localRaw = localStorage.getItem('fitsense_uploaded_datasets');
        if (localRaw) {
          const parsed = JSON.parse(localRaw);
          if (Array.isArray(parsed)) {
            const filtered = parsed.filter((item: any) => {
              const itemExId = String(item.exerciseId || '');
              const itemExName = String(item.exerciseName || '');
              const itemNorm = normalizeExerciseKey(itemExName);
              const itemSlug = getExerciseSlug(itemExName);

              const isMatch =
                itemExId === exIdStr ||
                normalizeExerciseKey(itemExId) === key ||
                getExerciseSlug(itemExId) === slug ||
                itemNorm === key ||
                itemSlug === slug;

              return !isMatch;
            });
            localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify(filtered));
          }
        }
      } catch {}

      // 4. Record deleted exercise in fitsense_deleted_exercises to ensure instant UI sync across all tabs
      try {
        const delStored = JSON.parse(localStorage.getItem('fitsense_deleted_exercises') || '[]');
        const updatedDel = Array.from(new Set([...delStored, exIdStr, slug, key, normalizeExerciseKey(exIdStr)]));
        localStorage.setItem('fitsense_deleted_exercises', JSON.stringify(updatedDel));
      } catch {}

      // 5. Clean up cached dataset counts
      setDatasetCountMap((prev) => {
        const next = { ...prev };
        delete next[slug];
        delete next[key];
        delete next[exIdStr];
        try {
          localStorage.setItem('fitsense_cached_dataset_counts', JSON.stringify(next));
        } catch {}
        return next;
      });

      // 6. Clean up reference video
      setReferenceVideos((prev) => {
        const next = { ...prev };
        delete next[slug];
        delete next[key];
        delete next[exIdStr];
        try {
          localStorage.setItem('fitsense_reference_videos', JSON.stringify(next));
        } catch {}
        return next;
      });

      // 7. Update local exercises state
      setExercises((prev) =>
        prev.filter(
          (e) =>
            e.id !== targetEx.id &&
            normalizeExerciseKey(e.name) !== key
        )
      );

      // 8. Dispatch events so Datasets page updates immediately without stale counts
      window.dispatchEvent(
        new CustomEvent('fitsense_exercise_deleted', {
          detail: { id: targetEx.id, name: targetEx.name, slug, key },
        })
      );
      window.dispatchEvent(new CustomEvent('fitsense_datasets_updated'));

      setToastMessage(`Exercise "${targetEx.name}" and its datasets removed.`);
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
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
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
          <Dumbbell className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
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
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[1080px] text-left text-xs border-collapse">
                <thead className="bg-zinc-50 text-zinc-500 font-bold uppercase tracking-wider border-b border-zinc-200 text-[10px]">
                  <tr>
                    <th className="px-5 py-3.5 whitespace-nowrap min-w-[260px]">Exercise Name</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Category</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Target Muscles</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Equipment</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Difficulty</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">AI Detection</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Datasets</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Show on Mobile</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Workout Usage</th>
                    <th className="px-5 py-3.5 text-right whitespace-nowrap min-w-[150px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700">
                  {paginatedExercises.map((e) => {
                    const aiConfig = aiStatusConfig[e.aiStatus] || aiStatusConfig.Active;
                    const rowSlug = getExerciseSlug(e.name);
                    const isLastOpened = rowSlug === lastOpenedSlug;
                    return (
                      <tr
                        key={e.id}
                        data-exercise-slug={rowSlug}
                        onClick={() => handleRowClick(e)}
                        className={cn(
                          'hover:bg-red-50/40 transition-colors group cursor-pointer',
                          isLastOpened && 'bg-red-50/60'
                        )}
                        title={`Click to view datasets for ${e.name}`}
                      >
                        {/* Name */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {/* Exercise Picture Thumbnail with Camera Trigger */}
                            <div
                              onClick={(ev) => {
                                ev.stopPropagation();
                                openUploadPictureModal(e);
                              }}
                              className="relative w-10 h-10 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200/80 flex-shrink-0 shadow-xs cursor-pointer group/thumb transition-transform group-hover:scale-105"
                              title="Click to view or upload exercise picture"
                            >
                              <img
                                src={e.imageUrl || getExerciseImageUrl(e)}
                                alt={e.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                onError={(ev) => {
                                  (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                                }}
                              />
                              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity text-white">
                                <Camera className="w-3.5 h-3.5" />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-zinc-900 text-sm leading-tight group-hover:text-[#8B0000] transition-colors flex items-center gap-1.5">
                                <span className="truncate">{e.name}</span>
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-[#8B0000] font-normal shrink-0">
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
                        <td className="px-4 py-4 font-semibold text-zinc-800 whitespace-nowrap">
                          <span className="bg-zinc-100 px-2.5 py-1 rounded-lg text-zinc-700 whitespace-nowrap inline-block">
                            {e.category}
                          </span>
                        </td>

                        {/* Target Muscles */}
                        <td className="px-4 py-4 text-zinc-600 max-w-[200px]">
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
                        <td className="px-4 py-4 text-zinc-600 font-medium whitespace-nowrap">
                          <span className="bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-md whitespace-nowrap inline-block text-xs">
                            {e.equipment}
                          </span>
                        </td>

                        {/* Difficulty */}
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border whitespace-nowrap inline-block',
                              difficultyBadgeStyle[e.difficulty] || difficultyBadgeStyle.Beginner
                            )}
                          >
                            {e.difficulty}
                          </span>
                        </td>

                        {/* AI Detection Status */}
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap',
                              aiConfig.color
                            )}
                          >
                            <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', aiConfig.dot)} />
                            <span>{e.aiStatus}</span>
                          </span>
                        </td>

                        {/* Datasets */}
                        <td className="px-4 py-4 whitespace-nowrap">
                          {(() => {
                            const count = getDatasetCount(e);
                            return (
                              <button
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  handleRowClick(e);
                                }}
                                className={cn(
                                  'font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 transition-all text-xs cursor-pointer whitespace-nowrap',
                                  count > 0
                                    ? 'bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 hover:bg-[#8B0000]/15 shadow-xs'
                                    : 'bg-zinc-50 text-zinc-400 border border-dashed border-zinc-200 hover:bg-zinc-100 hover:text-zinc-600'
                                )}
                                title={`View ${count} datasets for ${e.name}`}
                              >
                                <Database className={cn('w-3 h-3 shrink-0', count > 0 ? 'text-[#8B0000]' : 'text-zinc-400')} />
                                <span>
                                  {count} {count === 1 ? 'dataset' : 'datasets'}
                                </span>
                              </button>
                            );
                          })()}
                        </td>

                        {/* Show on Mobile Guide Column */}
                        <td className="px-4 py-4 whitespace-nowrap" onClick={(ev) => ev.stopPropagation()}>
                          {(() => {
                            const refVideo = getExerciseRefVideo(e);
                            if (refVideo?.url) {
                              return (
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <button
                                    onClick={() => setPreviewingRefVideo({ url: refVideo.url, title: e.name, label: refVideo.label || 'Good Form' })}
                                    className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/90 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-100 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
                                    title="Preview mobile reference video"
                                  >
                                    <Star className="w-3 h-3 fill-amber-500 text-amber-500 shrink-0" />
                                    <span>Active Video</span>
                                  </button>
                                  <button
                                    onClick={() => openSelectRefVideo(e)}
                                    className="text-xs text-zinc-500 hover:text-zinc-800 font-medium underline cursor-pointer whitespace-nowrap"
                                    title="Change video to show on mobile"
                                  >
                                    Change
                                  </button>
                                </div>
                              );
                            }
                            return (
                              <button
                                onClick={() => openSelectRefVideo(e)}
                                className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-dashed border-zinc-300 text-zinc-600 hover:border-amber-400 hover:text-amber-900 hover:bg-amber-50/50 text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                                title="Choose a video from datasets to show on mobile"
                              >
                                <Smartphone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <span>Choose Video</span>
                              </button>
                            );
                          })()}
                        </td>

                        {/* Usage */}
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="font-bold text-zinc-800 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap">
                            <Layers className="w-3 h-3 text-[#8B0000] shrink-0" />
                            <span>{e.usageCount || 0} {(e.usageCount || 0) === 1 ? 'workout' : 'workouts'}</span>
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right whitespace-nowrap" onClick={(ev) => ev.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              onClick={(ev) => {
                                ev.stopPropagation();
                                openUploadPictureModal(e);
                              }}
                              className="p-1.5 rounded-lg text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100 transition-colors border border-emerald-200 cursor-pointer shadow-xs"
                              title="Upload / Change Exercise Picture"
                            >
                              <Camera className="w-3.5 h-3.5" />
                            </button>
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
                <div
                  onClick={() => openUploadPictureModal(selected)}
                  className="relative w-12 h-12 rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200/80 flex-shrink-0 shadow-xs cursor-pointer group/headerThumb"
                  title="Click to change exercise picture"
                >
                  <img
                    src={selected.imageUrl || getExerciseImageUrl(selected)}
                    alt={selected.name}
                    className="w-full h-full object-cover"
                    onError={(ev) => {
                      (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                    }}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/headerThumb:opacity-100 flex items-center justify-center transition-opacity text-white">
                    <Camera className="w-4 h-4" />
                  </div>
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
              {/* Exercise Visual Reference Card */}
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900 h-44 sm:h-52 group shadow-sm">
                <img
                  src={selected.imageUrl || getExerciseImageUrl(selected)}
                  alt={selected.name}
                  className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                  onError={(ev) => {
                    (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">Exercise Visual Reference</p>
                      <p className="text-white font-bold text-base">{selected.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSelectRefVideo(selected)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                        title="Change or assign mobile guide video"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-white" />
                        Guide Video
                      </button>
                      <button
                        type="button"
                        onClick={() => openUploadPictureModal(selected)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-white text-zinc-900 text-xs font-semibold shadow-md transition-all cursor-pointer backdrop-blur-xs"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#8B0000]" />
                        Change Picture
                      </button>
                    </div>
                  </div>
                </div>
              </div>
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
              <div className="flex items-center gap-2">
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
                  onClick={() => openSelectRefVideo(selected)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 transition-all cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-amber-600" /> Reference Video
                </button>
              </div>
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
                <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 flex-shrink-0 shadow-xs">
                  <img
                    src={form.imageUrl || (selected ? getExerciseImageUrl(selected) : getExerciseImageUrl(form.name))}
                    alt={form.name || 'Exercise'}
                    className="w-full h-full object-cover"
                    onError={(ev) => {
                      (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                    }}
                  />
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

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-zinc-700">Exercise Picture URL / Reference</label>
                    {form.name && (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, imageUrl: getExerciseImageUrl(f.name) }))}
                        className="text-[11px] text-[#8B0000] hover:underline font-semibold cursor-pointer"
                      >
                        Suggest Default
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <ImageIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="https://images.unsplash.com/... or paste image URL"
                        value={form.imageUrl || ''}
                        onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all font-medium"
                      />
                    </div>
                    {form.imageUrl && (
                      <div className="w-10 h-10 rounded-xl overflow-hidden border border-zinc-200 flex-shrink-0 bg-zinc-100 shadow-xs">
                        <img
                          src={form.imageUrl}
                          alt="Preview"
                          className="w-full h-full object-cover"
                          onError={(ev) => {
                            (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Mobile Reference Guide Video Field */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-zinc-700">Mobile Reference Guide Video</label>
                    {selected && (
                      <button
                        type="button"
                        onClick={() => openSelectRefVideo(selected)}
                        className="text-[11px] text-[#8B0000] hover:underline font-semibold cursor-pointer"
                      >
                        Choose from Datasets
                      </button>
                    )}
                  </div>
                  {(() => {
                    const key = normalizeExerciseKey(form.name || selected?.name || '');
                    const refVideo = referenceVideos[key] || (selected ? referenceVideos[String(selected.id)] || selected.referenceVideo : undefined);
                    if (refVideo?.url) {
                      return (
                        <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800 flex-shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-zinc-800 truncate">Active Reference Video</p>
                              <p className="text-[11px] text-zinc-500 truncate">{refVideo.label || 'Good Form'} clip assigned</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewingRefVideo({ url: refVideo.url, title: form.name, label: refVideo.label || 'Good Form' })}
                              className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
                            >
                              Preview
                            </button>
                            {selected && (
                              <button
                                type="button"
                                onClick={() => openSelectRefVideo(selected)}
                                className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-bold hover:bg-amber-600 cursor-pointer shadow-xs"
                              >
                                Change
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-dashed border-zinc-200 text-xs">
                        <div className="flex items-center gap-2 text-zinc-500">
                          <Smartphone className="w-4 h-4 text-zinc-400" />
                          <span>No reference video chosen yet</span>
                        </div>
                        {selected ? (
                          <button
                            type="button"
                            onClick={() => openSelectRefVideo(selected)}
                            className="px-3 py-1 rounded-lg bg-white border border-zinc-200 hover:border-amber-400 hover:text-amber-800 text-zinc-700 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Assign Video
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-400">Save exercise first to assign clip</span>
                        )}
                      </div>
                    );
                  })()}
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

      {/* ── Upload / Change Exercise Picture Modal ── */}
      {uploadingPictureEx && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col border border-zinc-100 animate-in zoom-in-95 duration-150 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B0000]/10 text-[#8B0000] flex items-center justify-center flex-shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-zinc-900 text-base leading-tight">Exercise Picture</h2>
                  <p className="text-xs text-zinc-500 mt-0.5 font-medium truncate max-w-xs">
                    {uploadingPictureEx.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeUploadPictureModal}
                className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 max-h-[75vh]">
              {/* Picture Live Preview Card */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-2">Live Preview</label>
                <div className="relative rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900 h-48 group shadow-sm flex items-center justify-center">
                  <img
                    src={picturePreview || getExerciseImageUrl(uploadingPictureEx)}
                    alt={uploadingPictureEx.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    onError={(ev) => {
                      (ev.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-4">
                    <p className="text-white text-xs font-semibold drop-shadow-sm truncate">
                      {uploadingPictureEx.name}
                    </p>
                  </div>
                </div>
              </div>

              {/* Upload Local File Option */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-2">Upload Image File</label>
                <input
                  ref={pictureFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePictureFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => pictureFileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-zinc-300 hover:border-[#8B0000] hover:bg-red-50/20 rounded-2xl p-5 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 group-hover:bg-[#8B0000]/10 text-zinc-500 group-hover:text-[#8B0000] flex items-center justify-center transition-colors">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-zinc-800 group-hover:text-[#8B0000] transition-colors">
                    {pictureFile ? pictureFile.name : 'Click to browse image from computer'}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    PNG, JPG, WEBP, or SVG up to 10MB
                  </p>
                </button>
              </div>

              {/* Or Web Image URL Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-zinc-700">Or Paste Image URL</label>
                  <button
                    type="button"
                    onClick={() => {
                      const def = getExerciseImageUrl(uploadingPictureEx.name);
                      setPictureUrlInput(def);
                      setPicturePreview(def);
                      setPictureFile(null);
                    }}
                    className="text-[11px] text-[#8B0000] hover:underline font-semibold cursor-pointer"
                  >
                    Use Recommended Photo
                  </button>
                </div>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="https://images.unsplash.com/..."
                    value={pictureUrlInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPictureUrlInput(val);
                      if (val.trim()) {
                        setPicturePreview(val.trim());
                        setPictureFile(null);
                      }
                    }}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-900 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-100 bg-zinc-50/70">
              <button
                type="button"
                onClick={handleResetPictureDefault}
                disabled={isSavingPicture}
                className="px-3 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 rounded-xl transition-colors cursor-pointer"
              >
                Restore Default
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeUploadPictureModal}
                  disabled={isSavingPicture}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-200/60 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePictureModal}
                  disabled={isSavingPicture}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8B0000] hover:bg-[#720000] text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSavingPicture ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" /> Save Picture
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Preview Reference Video Modal */}
      {previewingRefVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-xl w-full overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100 bg-white">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <h3 className="font-bold text-zinc-900 text-sm">
                  Mobile Reference Video: {previewingRefVideo.title}
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {previewingRefVideo.label}
                </span>
              </div>
              <button
                onClick={() => setPreviewingRefVideo(null)}
                className="p-1 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 bg-black">
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black flex items-center justify-center">
                <video
                  src={previewingRefVideo.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <div className="p-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                This video is actively shown to mobile users in the workout movement guide.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!previewingRefVideo?.url) return;
                    setIsDownloadingRef(true);
                    try {
                      const res = await fetch(previewingRefVideo.url);
                      const blob = await res.blob();
                      const blobUrl = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = blobUrl;
                      a.download = `${previewingRefVideo.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_reference.mp4`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      window.URL.revokeObjectURL(blobUrl);
                    } catch {
                      const a = document.createElement('a');
                      a.href = previewingRefVideo.url;
                      a.target = '_blank';
                      a.download = `${previewingRefVideo.title}_reference.mp4`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    } finally {
                      setIsDownloadingRef(false);
                    }
                  }}
                  disabled={isDownloadingRef}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer border border-zinc-200 disabled:opacity-50"
                  title="Download reference video"
                >
                  {isDownloadingRef ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B0000]" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-zinc-600" />
                  )}
                  <span>Download</span>
                </button>
                <button
                  onClick={() => setPreviewingRefVideo(null)}
                  className="px-4 py-1.5 bg-zinc-800 text-white rounded-xl text-xs font-semibold hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Select Reference Video Picker Modal */}
      {selectingRefEx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-zinc-100 bg-white flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-bold">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-zinc-900 text-base leading-tight">
                    Select Mobile Reference Video
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Choose the dataset video that athletes see as the technique demo for <strong className="text-zinc-800">{selectingRefEx.name}</strong>.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectingRefEx(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {loadingRefVideos ? (
                <div className="py-12 text-center text-zinc-500">
                  <RefreshCw className="w-8 h-8 text-[#8B0000] animate-spin mx-auto mb-2" />
                  <p className="text-xs font-semibold">Loading dataset videos for this exercise...</p>
                </div>
              ) : availableRefVideos.length === 0 ? (
                <div className="py-12 text-center text-zinc-400 bg-zinc-50 rounded-2xl border border-dashed border-zinc-200 p-8">
                  <Video className="w-10 h-10 text-zinc-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-zinc-700 mb-1">No dataset videos recorded yet</p>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto mb-4">
                    To display a video for {selectingRefEx.name}, record or upload training videos in the Datasets tab.
                  </p>
                  <button
                    onClick={() => {
                      const slug = getExerciseSlug(selectingRefEx.name);
                      writeExercisesViewState({
                        lastOpenedSlug: slug,
                        scrollTop: document.querySelector('main')?.scrollTop ?? 0,
                      });
                      setSelectingRefEx(null);
                      if (onNavigate) onNavigate('datasets', slug);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] cursor-pointer"
                  >
                    Go to Datasets tab
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {availableRefVideos.map((item) => {
                    const isCurrent = isCurrentVideo(item.url);

                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'rounded-2xl border p-3 flex flex-col justify-between transition-all bg-white',
                          isCurrent
                            ? 'border-amber-400 bg-amber-50/30 shadow-xs ring-2 ring-amber-400/30'
                            : 'border-zinc-200 hover:border-zinc-300 hover:shadow-xs'
                        )}
                      >
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-black mb-2.5">
                          <video
                            src={item.url}
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                            onMouseEnter={(e) => {
                              const p = e.currentTarget.play();
                              if (p !== undefined) p.catch(() => {});
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.pause();
                              e.currentTarget.currentTime = 0;
                            }}
                          />
                          <div className="absolute top-2 left-2">
                            <span
                              className={cn(
                                'text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-md border text-white',
                                item.label === 'Form Violation'
                                  ? 'bg-rose-500/90 border-rose-400'
                                  : 'bg-emerald-500/90 border-emerald-400'
                              )}
                            >
                              {item.label}
                            </span>
                          </div>
                          {isCurrent && (
                            <div className="absolute top-2 right-2">
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-white border border-amber-300 shadow-sm flex items-center gap-1">
                                <Star className="w-2.5 h-2.5 fill-white" /> Active
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-zinc-500 font-medium">
                            <span>{item.label}</span>
                            {item.createdAt && <span>{item.createdAt}</span>}
                          </div>

                          {isCurrent ? (
                            <button
                              onClick={handleUnsetRefVideoFromList}
                              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                            >
                              <Star className="w-3.5 h-3.5 fill-white" />
                              Active Mobile Reference (Click to Unset)
                            </button>
                          ) : (
                            <button
                              onClick={() => handleSetRefVideoFromList(item.url, item.label, item.id)}
                              className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-[#8B0000] text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              Select as Mobile Reference
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between flex-shrink-0">
              <span className="text-xs text-zinc-500">
                {availableRefVideos.length} training video{availableRefVideos.length === 1 ? '' : 's'} available
              </span>
              <button
                onClick={() => setSelectingRefEx(null)}
                className="px-4 py-1.5 bg-white border border-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold hover:bg-zinc-100 cursor-pointer shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  UploadCloud,
  CheckCircle,
  FileVideo,
  X,
  PlayCircle,
  Trash2,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Layers,
  Cpu,
  Video,
  Eye,
  Plus,
  RefreshCw,
  RotateCcw,
  Check,
  ArrowUpDown,
  FolderOpen,
  Dumbbell,
  Target,
  Smartphone,
  Star,
  Download,
  Loader2,
} from 'lucide-react';
import { cn } from '../utils/cn';
import { StatCard } from '../components/StatCard';
import { getExerciseImageUrl, DEFAULT_EXERCISE_IMAGES } from '../utils/exerciseImages';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'https://fit-sense-mobile-app-vsvn.onrender.com';
const AI_ENGINE_URL = import.meta.env.VITE_AI_ENGINE_URL || 'https://fit-sense-mobile-app.onrender.com';

export interface ExerciseItem {
  id: string | number;
  name: string;
  category: string;
  difficulty?: string;
  targetMuscle?: string;
  equipment?: string;
  imageUrl?: string;
  aiStatus?: 'Active' | 'Training' | 'No Model' | 'Untrained' | 'Failed';
}

export interface DatasetItem {
  id: string;
  exerciseId: string | number;
  exerciseName: string;
  name: string;
  category: string;
  videoCount: number;
  uploadDate: string;
  aiModelStatus: 'Active' | 'Training' | 'No Model' | 'Failed';
  description?: string;
  samples?: {
    id: string;
    url: string;
    label: string;
    duration?: string;
    createdAt: string;
  }[];
}

const FALLBACK_EXERCISES: ExerciseItem[] = [
  { id: 'barbell_bench_press', name: 'Barbell Bench Press', category: 'Strength', targetMuscle: 'Chest', equipment: 'Barbell', aiStatus: 'Active' },
  { id: 'dumbbell_bicep_curls', name: 'Dumbbell Bicep Curls', category: 'Strength', targetMuscle: 'Arms', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'barbell_bicep_curls', name: 'Barbell Bicep Curls', category: 'Strength', targetMuscle: 'Arms', equipment: 'Barbell', aiStatus: 'Active' },
  { id: 'resistance_band_bicep_curls', name: 'Resistance Band Bicep Curls', category: 'Strength', targetMuscle: 'Arms', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'dumbbell_hammer_curls', name: 'Dumbbell Hammer Curls', category: 'Strength', targetMuscle: 'Arms', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'dumbbell_skull_crushers', name: 'Dumbbell Skull Crushers', category: 'Strength', targetMuscle: 'Arms', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'dumbbell_tricep_extensions', name: 'Dumbbell Tricep Extensions', category: 'Strength', targetMuscle: 'Arms', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_tricep_extensions', name: 'Kettlebell Tricep Extensions', category: 'Strength', targetMuscle: 'Arms', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'barbell_back_squat', name: 'Barbell Back Squat', category: 'Strength', targetMuscle: 'Legs', equipment: 'Barbell', aiStatus: 'Active' },
  { id: 'bodyweight_squats', name: 'Bodyweight Squats', category: 'Bodyweight', targetMuscle: 'Legs', equipment: 'Bodyweight', aiStatus: 'Active', imageUrl: DEFAULT_EXERCISE_IMAGES['bodyweight_squats'] },
  { id: 'bodyweight_push_ups', name: 'Bodyweight Push-Ups', category: 'Bodyweight', targetMuscle: 'Chest', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'barbell_deadlift', name: 'Barbell Deadlift', category: 'Strength', targetMuscle: 'Back', equipment: 'Barbell', aiStatus: 'Active' },
  { id: 'dumbbell_bulgarian_split_squats', name: 'Dumbbell Bulgarian Split Squats', category: 'Strength', targetMuscle: 'Legs', equipment: 'Dumbbells', aiStatus: 'Training' },
  { id: 'bodyweight_bulgarian_split_squats', name: 'Bodyweight Bulgarian Split Squats', category: 'Bodyweight', targetMuscle: 'Legs', equipment: 'Bodyweight', aiStatus: 'Training' },
  { id: 'kettlebell_bulgarian_split_squats', name: 'Kettlebell Bulgarian Split Squats', category: 'Strength', targetMuscle: 'Legs', equipment: 'Kettlebell', aiStatus: 'Training' },
  { id: 'pull_up_bar_pull_ups', name: 'Pull-Up Bar Pull-Ups', category: 'Bodyweight', targetMuscle: 'Back', equipment: 'Pull-Up Bar', aiStatus: 'Active' },
  { id: 'dumbbell_lateral_raises', name: 'Dumbbell Lateral Raises', category: 'Strength', targetMuscle: 'Shoulders', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'resistance_band_lateral_raises', name: 'Resistance Band Lateral Raises', category: 'Strength', targetMuscle: 'Shoulders', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press', category: 'Strength', targetMuscle: 'Shoulders', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'resistance_band_shoulder_press', name: 'Resistance Band Shoulder Press', category: 'Strength', targetMuscle: 'Shoulders', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'dumbbell_shrugs', name: 'Dumbbell Shrugs', category: 'Strength', targetMuscle: 'Back', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_russian_twists', name: 'Kettlebell Russian Twists', category: 'Core', targetMuscle: 'Core', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'goblet_squats_kettlebell', name: 'Goblet Squats Kettlebell', category: 'Strength', targetMuscle: 'Legs', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'dumbbell_goblet_squats', name: 'Dumbbell Goblet Squats', category: 'Strength', targetMuscle: 'Legs', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'barbell_bent_over_row', name: 'Barbell Bent Over Row', category: 'Strength', targetMuscle: 'Back', equipment: 'Barbell', aiStatus: 'Training' },
  { id: 'bodyweight_bicycle_crunches', name: 'Bodyweight Bicycle Crunches', category: 'Core', targetMuscle: 'Core', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'bodyweight_burpees', name: 'Bodyweight Burpees', category: 'Cardio', targetMuscle: 'Full Body', equipment: 'Bodyweight', aiStatus: 'Training' },
  { id: 'bodyweight_mountain_climbers', name: 'Bodyweight Mountain Climbers', category: 'Cardio', targetMuscle: 'Core', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'bodyweight_jumping_jacks', name: 'Bodyweight Jumping Jacks', category: 'Cardio', targetMuscle: 'Full Body', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'bodyweight_high_knees', name: 'Bodyweight High Knees', category: 'Cardio', targetMuscle: 'Full Body', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'bodyweight_calf_raises', name: 'Bodyweight Calf Raises', category: 'Strength', targetMuscle: 'Legs', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'dumbbell_calf_raises', name: 'Dumbbell Calf Raises', category: 'Strength', targetMuscle: 'Legs', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_calf_raises', name: 'Kettlebell Calf Raises', category: 'Strength', targetMuscle: 'Legs', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'bodyweight_forward_lunges', name: 'Bodyweight Forward Lunges', category: 'Bodyweight', targetMuscle: 'Legs', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'dumbbell_forward_lunges', name: 'Dumbbell Forward Lunges', category: 'Strength', targetMuscle: 'Legs', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_forward_lunges', name: 'Kettlebell Forward Lunges', category: 'Strength', targetMuscle: 'Legs', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'bodyweight_plank', name: 'Bodyweight Plank', category: 'Core', targetMuscle: 'Core', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'incline_dumbbell_press', name: 'Incline Dumbbell Press', category: 'Strength', targetMuscle: 'Chest', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_swings', name: 'Kettlebell Swings', category: 'Cardio', targetMuscle: 'Full Body', equipment: 'Kettlebell', aiStatus: 'Training' },
  { id: 'banded_face_pulls', name: 'Banded Face Pulls', category: 'Strength', targetMuscle: 'Shoulders', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'banded_pull_aparts', name: 'Banded Pull Aparts', category: 'Strength', targetMuscle: 'Upper Back', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'banded_lateral_walks', name: 'Banded Lateral Walks', category: 'Strength', targetMuscle: 'Legs', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'banded_push_downs', name: 'Banded Push-downs', category: 'Strength', targetMuscle: 'Arms', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'decline_barbell_bench_press', name: 'Decline Barbell Bench Press', category: 'Strength', targetMuscle: 'Chest', equipment: 'Barbell', aiStatus: 'Training' },
  { id: 'banded_glute_bridges', name: 'Banded Glute Bridges', category: 'Bodyweight', targetMuscle: 'Legs', equipment: 'Resistance Bands', aiStatus: 'Active' },
  { id: 'pull_up_bar_hanging_leg_raises', name: 'Pull-Up Bar Hanging Leg Raises', category: 'Core', targetMuscle: 'Core', equipment: 'Pull-Up Bar', aiStatus: 'Active' },
  { id: 'bodyweight_pike_push_ups', name: 'Bodyweight Pike Push-Ups', category: 'Bodyweight', targetMuscle: 'Shoulders', equipment: 'Bodyweight', aiStatus: 'No Model' },
  { id: 'bodyweight_triceps_dips', name: 'Bodyweight Triceps Dips', category: 'Upper Body', targetMuscle: 'Triceps Brachii', equipment: 'Bodyweight', aiStatus: 'Active' },
  { id: 'barbell_romanian_deadlift', name: 'Barbell Romanian Deadlift', category: 'Strength', targetMuscle: 'Hamstrings & Glutes', equipment: 'Barbell', aiStatus: 'Active' },
  { id: 'dumbbell_romanian_deadlifts', name: 'Dumbbell Romanian Deadlifts', category: 'Strength', targetMuscle: 'Hamstrings & Glutes', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_romanian_deadlift', name: 'Kettlebell Romanian Deadlift', category: 'Strength', targetMuscle: 'Hamstrings & Glutes', equipment: 'Kettlebell', aiStatus: 'Active' },
  { id: 'dumbbell_deadlift', name: 'Dumbbell Deadlift', category: 'Strength', targetMuscle: 'Hamstrings & Glutes', equipment: 'Dumbbells', aiStatus: 'Active' },
  { id: 'kettlebell_deadlift', name: 'Kettlebell Deadlift', category: 'Strength', targetMuscle: 'Hamstrings & Glutes', equipment: 'Kettlebell', aiStatus: 'Active' },
];

const INITIAL_DATASETS: DatasetItem[] = [];

export const getVideoFingerprint = (item: any): string => {
  if (!item) return '';
  const url = item.samples?.[0]?.url || item.videoUrl || '';
  if (url) {
    const clean = url.split('?')[0].split('#')[0];
    const file = clean.split('/').pop() || '';
    const base = file.replace(/\.[^/.]+$/, '').trim().toLowerCase();
    if (base && !base.startsWith('blob:') && base !== 'undefined' && base !== 'null') {
      return base;
    }
  }
  const exSlug = getExerciseSlug(item.exerciseName || item.exerciseId || '');
  return `${exSlug}_${String(item.id || '').toLowerCase()}`;
};

export const extractCloudinaryPublicId = (item: any): string | null => {
  if (!item) return null;
  const url = item.samples?.[0]?.url || item.videoUrl || '';
  if (url && url.includes('fitsense_datasets/')) {
    const match = url.match(/(fitsense_datasets\/[^?#]+)/);
    if (match && match[1]) {
      return match[1].replace(/\.[^/.]+$/, '');
    }
  }
  return null;
};

export const getExerciseSlug = (name: string | number = ''): string => {
  // triceps_dips canonical slug mapping
  const normForSlug = normalizeExerciseKey(name);
  if (
    normForSlug === 'dip' ||
    normForSlug === 'dips' ||
    (normForSlug.includes('tricep') && normForSlug.includes('dip')) ||
    normForSlug.includes('chairbench') ||
    normForSlug.includes('sturdychair')
  ) {
    return 'bodyweight_triceps_dips';
  }
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

export const normalizeExerciseKey = (str: string | number = ''): string => {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
};

export const getCanonicalExerciseName = (str: string = ''): string => {
  const norm = normalizeExerciseKey(str);
  // Dips & Triceps Dips canonicalization
  if (
    norm === 'dip' ||
    norm === 'dips' ||
    (norm.includes('tricep') && norm.includes('dip')) ||
    norm.includes('chairbench') ||
    norm.includes('sturdychair')
  ) {
    return 'Bodyweight Triceps Dips';
  }
  if (norm.includes('bandedpullapart') || norm.includes('bandpullapart')) return 'Banded Pull Aparts';
  if (norm.includes('bandedlateralwalk') || norm.includes('bandlateralwalk')) return 'Banded Lateral Walks';
  if (norm.includes('bandedfacepull') || norm.includes('bandfacepull')) return 'Banded Face Pulls';
  if (norm.includes('bandedpushdown') || norm.includes('bandpushdown')) return 'Banded Push-downs';
  if (norm.includes('resistancebandshoulderpress') || (norm.includes('shoulderpress') && (norm.includes('resistanceband') || norm.includes('band')))) return 'Resistance Band Shoulder Press';
  if (norm.includes('resistancebandlateralraise') || (norm.includes('lateralraise') && (norm.includes('resistanceband') || norm.includes('band')))) return 'Resistance Band Lateral Raises';
  if (norm.includes('resistancebandbicepcurl') || (norm.includes('bicepcurl') && (norm.includes('resistanceband') || norm.includes('band')))) return 'Resistance Band Bicep Curls';
  if (norm.includes('bandedglutebridge') || norm.includes('bandglutebridge') || norm === 'glutebridge' || norm === 'glutebridges') return 'Banded Glute Bridges';

  // Specific Deadlifts
  if (norm.includes('dumbbellromaniandeadlift')) return 'Dumbbell Romanian Deadlifts';
  if (norm.includes('kettlebellromaniandeadlift')) return 'Kettlebell Romanian Deadlift';
  if (norm.includes('barbellromaniandeadlift') || norm === 'romaniandeadlift' || norm === 'romaniandeadlifts') return 'Barbell Romanian Deadlift';
  if (norm.includes('dumbbelldeadlift')) return 'Dumbbell Deadlift';
  if (norm.includes('kettlebelldeadlift')) return 'Kettlebell Deadlift';

  // Specific Squats
  if (norm.includes('barbellbacksquat')) return 'Barbell Back Squat';
  if (norm.includes('gobletsquatkettlebell') || (norm.includes('gobletsquat') && norm.includes('kettlebell'))) return 'Goblet Squats Kettlebell';
  if (norm.includes('dumbbellgobletsquat') || norm.includes('gobletsquatdumbbell') || (norm.includes('gobletsquat') && norm.includes('dumbbell'))) return 'Dumbbell Goblet Squats';
  if (norm.includes('gobletsquat')) return 'Dumbbell Goblet Squats';
  if (norm.includes('bodyweightbulgariansplit')) return 'Bodyweight Bulgarian Split Squats';
  if (norm.includes('kettlebellbulgariansplit')) return 'Kettlebell Bulgarian Split Squats';
  if (norm.includes('bulgariansplit')) return 'Dumbbell Bulgarian Split Squats';
  if (norm.includes('jumpsquat')) return 'Bodyweight Jump Squats';

  // Specific Presses & Bench Press
  if (norm.includes('inclinebarbellbenchpress')) return 'Incline Barbell Bench Press';
  if (norm.includes('declinebarbellbenchpress')) return 'Decline Barbell Bench Press';
  if (norm.includes('inclinedumbbellpress')) return 'Incline Dumbbell Press';
  if (norm.includes('declinedumbbellpress')) return 'Decline Dumbbell Press';
  if (norm.includes('dumbbellbenchpress')) return 'Dumbbell Bench Press';
  if (norm.includes('barbellbenchpress')) return 'Barbell Bench Press';

  // Specific Push-Ups
  if (norm.includes('pikepushup')) return 'Bodyweight Pike Push-Ups';
  if (norm.includes('inclinepushup')) return 'Bodyweight Incline Push-Ups';
  if (norm.includes('diamondpushup')) return 'Bodyweight Diamond Push-Ups';

  // Specific Biceps & Triceps
  if (norm.includes('barbellbicepcurl')) return 'Barbell Bicep Curls';
  if (norm.includes('hammercurl')) return 'Dumbbell Hammer Curls';
  if (norm.includes('skullcrusher')) return 'Dumbbell Skull Crushers';
  if (norm.includes('kettlebelltricepextension')) return 'Kettlebell Tricep Extensions';
  if (norm.includes('tricepextension')) return 'Dumbbell Tricep Extensions';
  if (norm.includes('dumbbellbentoverrow')) return 'Dumbbell Bent-Over Row';

  // Equipment-prefixed Lunges & Calves
  if (norm.includes('dumbbellreverselunge')) return 'Dumbbell Reverse Lunges';
  if (norm.includes('kettlebellreverselunge')) return 'Kettlebell Reverse Lunges';
  if (norm.includes('reverselunge')) return 'Bodyweight Reverse Lunges';
  if (norm.includes('dumbbellwalkinglunge')) return 'Dumbbell Walking Lunges';
  if (norm.includes('kettlebellwalkinglunge')) return 'Kettlebell Walking Lunges';
  if (norm.includes('walkinglunge')) return 'Bodyweight Walking Lunges';
  if (norm.includes('dumbbellforwardlunge') || norm.includes('dumbbelllunge')) return 'Dumbbell Forward Lunges';
  if (norm.includes('kettlebellforwardlunge') || norm.includes('kettlebelllunge')) return 'Kettlebell Forward Lunges';
  if (norm.includes('forwardlunge')) return 'Bodyweight Forward Lunges';
  if (norm.includes('dumbbellcalfrai')) return 'Dumbbell Calf Raises';
  if (norm.includes('kettlebellcalfrai')) return 'Kettlebell Calf Raises';
  if (norm.includes('calfraise') || norm.includes('calfraises')) return 'Bodyweight Calf Raises';

  // Core, Pull & Cardio
  if (norm.includes('legraise') || norm.includes('hangingleg') || norm.includes('legraises')) return 'Pull-Up Bar Hanging Leg Raises';
  if (norm.includes('pullup')) return 'Pull-Up Bar Pull-Ups';
  if (norm.includes('chinup')) return 'Pull-Up Bar Chin-Ups';
  if (norm.includes('bicyclecrunch')) return 'Bodyweight Bicycle Crunches';
  if (norm.includes('hollowbody')) return 'Bodyweight Hollow Body Hold';
  if (norm.includes('superman')) return 'Bodyweight Superman';
  if (norm === 'crunch' || norm === 'crunches' || norm.includes('bodyweightcrunch')) return 'Bodyweight Crunches';
  if (norm.includes('plank')) return 'Bodyweight Plank';
  if (norm.includes('burpee')) return 'Bodyweight Burpees';
  if (norm.includes('jumpingjack')) return 'Bodyweight Jumping Jacks';
  if (norm.includes('highknee')) return 'Bodyweight High Knees';
  if (norm.includes('mountainclimber')) return 'Bodyweight Mountain Climbers';

  // Generic Fallbacks
  if (norm === 'bicepcurl') return 'Dumbbell Bicep Curls';
  if (norm === 'lateralraise') return 'Dumbbell Lateral Raises';
  if (norm === 'shoulderpress' || norm === 'shoulderpres') return 'Dumbbell Shoulder Press';
  if (norm === 'deadlift') return 'Barbell Deadlift';
  if (norm === 'squat' || norm === 'squats') return 'Bodyweight Squats';
  if (norm === 'pushup' || norm === 'pushups') return 'Bodyweight Push-Ups';
  if (norm === 'russiantwist' || norm === 'russiantwists') return 'Kettlebell Russian Twists';
  return str;
};

export const getCanonicalExerciseId = (str: string = ''): string => {
  if (!str) return '';
  const trimmed = String(str).trim();
  // Preserve pure numeric database IDs intact (never rewrite numeric IDs!)
  if (/^\d+$/.test(trimmed)) return trimmed;

  const norm = normalizeExerciseKey(trimmed);
  if (norm.includes('bandedpullapart') || norm.includes('bandpullapart')) return 'banded_pull_aparts';
  if (norm.includes('bandedlateralwalk') || norm.includes('bandlateralwalk')) return 'banded_lateral_walks';
  if (norm.includes('bandedfacepull') || norm.includes('bandfacepull')) return 'banded_face_pulls';
  if (norm.includes('bandedpushdown') || norm.includes('bandpushdown')) return 'banded_push_downs';
  if (norm.includes('resistancebandshoulderpress') || (norm.includes('shoulderpress') && (norm.includes('resistanceband') || norm.includes('band')))) return 'resistance_band_shoulder_press';
  if (norm.includes('resistancebandlateralraise') || (norm.includes('lateralraise') && (norm.includes('resistanceband') || norm.includes('band')))) return 'resistance_band_lateral_raises';
  if (norm.includes('resistancebandbicepcurl') || (norm.includes('bicepcurl') && (norm.includes('resistanceband') || norm.includes('band')))) return 'resistance_band_bicep_curls';
  if (norm.includes('bandedglutebridge') || norm.includes('bandglutebridge') || norm === 'glutebridge' || norm === 'glutebridges') return 'banded_glute_bridges';

  // Specific Deadlifts
  if (norm.includes('dumbbellromaniandeadlift')) return 'dumbbell_romanian_deadlifts';
  if (norm.includes('kettlebellromaniandeadlift')) return 'kettlebell_romanian_deadlift';
  if (norm.includes('barbellromaniandeadlift') || norm === 'romaniandeadlift' || norm === 'romaniandeadlifts') return 'barbell_romanian_deadlift';
  if (norm.includes('dumbbelldeadlift')) return 'dumbbell_deadlift';
  if (norm.includes('kettlebelldeadlift')) return 'kettlebell_deadlift';

  // Specific Squats
  if (norm.includes('barbellbacksquat')) return 'barbell_back_squat';
  if (norm.includes('gobletsquatkettlebell') || (norm.includes('gobletsquat') && norm.includes('kettlebell'))) return 'goblet_squats_kettlebell';
  if (norm.includes('dumbbellgobletsquat') || norm.includes('gobletsquatdumbbell') || (norm.includes('gobletsquat') && norm.includes('dumbbell'))) return 'dumbbell_goblet_squats';
  if (norm.includes('gobletsquat')) return 'dumbbell_goblet_squats';
  if (norm.includes('bodyweightbulgariansplit')) return 'bodyweight_bulgarian_split_squats';
  if (norm.includes('kettlebellbulgariansplit')) return 'kettlebell_bulgarian_split_squats';
  if (norm.includes('bulgariansplit')) return 'dumbbell_bulgarian_split_squats';
  if (norm.includes('jumpsquat')) return 'bodyweight_jump_squats';

  // Specific Presses & Bench Press
  if (norm.includes('inclinebarbellbenchpress')) return 'incline_barbell_bench_press';
  if (norm.includes('declinebarbellbenchpress')) return 'decline_barbell_bench_press';
  if (norm.includes('inclinedumbbellpress')) return 'incline_dumbbell_press';
  if (norm.includes('declinedumbbellpress')) return 'decline_dumbbell_press';
  if (norm.includes('dumbbellbenchpress')) return 'dumbbell_bench_press';
  if (norm.includes('barbellbenchpress')) return 'barbell_bench_press';

  // Specific Push-Ups
  if (norm.includes('pikepushup')) return 'bodyweight_pike_push_ups';
  if (norm.includes('inclinepushup')) return 'bodyweight_incline_push_ups';
  if (norm.includes('diamondpushup')) return 'bodyweight_diamond_push_ups';

  // Specific Arms
  if (norm.includes('barbellbicepcurl')) return 'barbell_bicep_curls';
  if (norm.includes('hammercurl')) return 'dumbbell_hammer_curls';
  if (norm.includes('skullcrusher')) return 'dumbbell_skull_crushers';
  if (norm.includes('kettlebelltricepextension')) return 'kettlebell_tricep_extensions';
  if (norm.includes('tricepextension')) return 'dumbbell_tricep_extensions';

  // Lunges & Calves
  if (norm.includes('dumbbellreverselunge')) return 'dumbbell_reverse_lunges';
  if (norm.includes('kettlebellreverselunge')) return 'kettlebell_reverse_lunges';
  if (norm.includes('reverselunge')) return 'bodyweight_reverse_lunges';
  if (norm.includes('dumbbellwalkinglunge')) return 'dumbbell_walking_lunges';
  if (norm.includes('kettlebellwalkinglunge')) return 'kettlebell_walking_lunges';
  if (norm.includes('walkinglunge')) return 'bodyweight_walking_lunges';
  if (norm.includes('dumbbellforwardlunge') || norm.includes('dumbbelllunge')) return 'dumbbell_forward_lunges';
  if (norm.includes('kettlebellforwardlunge') || norm.includes('kettlebelllunge')) return 'kettlebell_forward_lunges';
  if (norm.includes('forwardlunge')) return 'bodyweight_forward_lunges';
  if (norm.includes('dumbbellcalfrai')) return 'dumbbell_calf_raises';
  if (norm.includes('kettlebellcalfrai')) return 'kettlebell_calf_raises';
  if (norm.includes('calfraise') || norm.includes('calfraises')) return 'bodyweight_calf_raises';

  // Core, Pull & Cardio
  if (norm.includes('legraise') || norm.includes('hangingleg') || norm.includes('legraises')) return 'pull_up_bar_hanging_leg_raises';
  if (norm.includes('pullup')) return 'pull_up_bar_pull_ups';
  if (norm.includes('chinup')) return 'pull_up_bar_chin_ups';
  if (norm.includes('bicyclecrunch')) return 'bodyweight_bicycle_crunches';
  if (norm.includes('hollowbody')) return 'bodyweight_hollow_body_hold';
  if (norm.includes('superman')) return 'bodyweight_superman';
  if (norm === 'crunch' || norm === 'crunches' || norm.includes('bodyweightcrunch')) return 'bodyweight_crunches';
  if (norm.includes('plank')) return 'bodyweight_plank';
  if (norm.includes('burpee')) return 'bodyweight_burpees';
  if (norm.includes('jumpingjack')) return 'bodyweight_jumping_jacks';
  if (norm.includes('highknee')) return 'bodyweight_high_knees';
  if (norm.includes('mountainclimber')) return 'bodyweight_mountain_climbers';
  if (norm.includes('tricepsdip') || norm.includes('tricepdip') || norm === 'dip' || norm === 'dips') return 'bodyweight_triceps_dips';

  // Generic Fallbacks
  if (norm === 'bicepcurl' || trimmed === 'bicep_curl') return 'dumbbell_bicep_curls';
  if (norm === 'lateralraise' || trimmed === 'lateral_raise') return 'dumbbell_lateral_raises';
  if (norm === 'shoulderpress' || norm === 'shoulderpres' || trimmed === 'shoulder_press') return 'dumbbell_shoulder_press';
  if (norm === 'deadlift' || trimmed === 'deadlift') return 'barbell_deadlift';
  if (norm === 'squat' || norm === 'squats' || trimmed === 'squat') return 'bodyweight_squats';
  if (norm === 'pushup' || norm === 'pushups' || trimmed === 'push_ups') return 'bodyweight_push_ups';
  if (norm === 'russiantwist' || norm === 'russiantwists' || trimmed === 'russian_twists') return 'kettlebell_russian_twists';
  return trimmed;
};

const LEGACY_DATASET_EXERCISE_REMAP: Record<string, { id: string; name: string }> = {
  bicep_curl: { id: 'dumbbell_bicep_curls', name: 'Dumbbell Bicep Curls' },
  bicep_curls: { id: 'dumbbell_bicep_curls', name: 'Dumbbell Bicep Curls' },
  lateral_raise: { id: 'dumbbell_lateral_raises', name: 'Dumbbell Lateral Raises' },
  lateral_raises: { id: 'dumbbell_lateral_raises', name: 'Dumbbell Lateral Raises' },
  shoulder_press: { id: 'dumbbell_shoulder_press', name: 'Dumbbell Shoulder Press' },
  deadlift: { id: 'barbell_deadlift', name: 'Barbell Deadlift' },
  dumbbell_deadlift: { id: 'dumbbell_deadlift', name: 'Dumbbell Deadlift' },
  dumbbelldeadlift: { id: 'dumbbell_deadlift', name: 'Dumbbell Deadlift' },
  kettlebell_deadlift: { id: 'kettlebell_deadlift', name: 'Kettlebell Deadlift' },
  kettlebelldeadlift: { id: 'kettlebell_deadlift', name: 'Kettlebell Deadlift' },
  squat: { id: 'bodyweight_squats', name: 'Bodyweight Squats' },
  squats: { id: 'bodyweight_squats', name: 'Bodyweight Squats' },
  push_ups: { id: 'bodyweight_push_ups', name: 'Bodyweight Push-Ups' },
  pushup: { id: 'bodyweight_push_ups', name: 'Bodyweight Push-Ups' },
  pushups: { id: 'bodyweight_push_ups', name: 'Bodyweight Push-Ups' },
  calf_raises: { id: 'bodyweight_calf_raises', name: 'Bodyweight Calf Raises' },
  calfraise: { id: 'bodyweight_calf_raises', name: 'Bodyweight Calf Raises' },
  leg_raises: { id: 'pull_up_bar_hanging_leg_raises', name: 'Pull-Up Bar Hanging Leg Raises' },
  legraise: { id: 'pull_up_bar_hanging_leg_raises', name: 'Pull-Up Bar Hanging Leg Raises' },
  hanging_leg_raises: { id: 'pull_up_bar_hanging_leg_raises', name: 'Pull-Up Bar Hanging Leg Raises' },
  forward_lunges: { id: 'bodyweight_forward_lunges', name: 'Bodyweight Forward Lunges' },
  forward_lunge: { id: 'bodyweight_forward_lunges', name: 'Bodyweight Forward Lunges' },
  dumbbell_lunges: { id: 'dumbbell_forward_lunges', name: 'Dumbbell Forward Lunges' },
  kettlebell_lunges: { id: 'kettlebell_forward_lunges', name: 'Kettlebell Forward Lunges' },
  bulgarian_split_squats: { id: 'dumbbell_bulgarian_split_squats', name: 'Dumbbell Bulgarian Split Squats' },
  hammer_curls: { id: 'dumbbell_hammer_curls', name: 'Dumbbell Hammer Curls' },
  skull_crushers: { id: 'dumbbell_skull_crushers', name: 'Dumbbell Skull Crushers' },
  tricep_extensions: { id: 'dumbbell_tricep_extensions', name: 'Dumbbell Tricep Extensions' },
  pike_push_ups: { id: 'bodyweight_pike_push_ups', name: 'Bodyweight Pike Push-Ups' },
  burpees: { id: 'bodyweight_burpees', name: 'Bodyweight Burpees' },
  jumping_jacks: { id: 'bodyweight_jumping_jacks', name: 'Bodyweight Jumping Jacks' },
  high_knees: { id: 'bodyweight_high_knees', name: 'Bodyweight High Knees' },
  mountain_climbers: { id: 'bodyweight_mountain_climbers', name: 'Bodyweight Mountain Climbers' },
  bicycle_crunches: { id: 'bodyweight_bicycle_crunches', name: 'Bodyweight Bicycle Crunches' },
  plank: { id: 'bodyweight_plank', name: 'Bodyweight Plank' },
  pull_up: { id: 'pull_up_bar_pull_ups', name: 'Pull-Up Bar Pull-Ups' },
  pull_ups: { id: 'pull_up_bar_pull_ups', name: 'Pull-Up Bar Pull-Ups' },
  triceps_dips: { id: 'bodyweight_triceps_dips', name: 'Bodyweight Triceps Dips' },
  triceps_dips_using_a_sturdy_chair_bench: { id: 'bodyweight_triceps_dips', name: 'Bodyweight Triceps Dips' },
  walking_lunges: { id: 'bodyweight_walking_lunges', name: 'Bodyweight Walking Lunges' },
  reverse_lunges: { id: 'bodyweight_reverse_lunges', name: 'Bodyweight Reverse Lunges' },
  reverse_lunges_alternating_legs: { id: 'bodyweight_reverse_lunges', name: 'Bodyweight Reverse Lunges' },
  crunches: { id: 'bodyweight_crunches', name: 'Bodyweight Crunches' },
  hollow_body_hold: { id: 'bodyweight_hollow_body_hold', name: 'Bodyweight Hollow Body Hold' },
  superman: { id: 'bodyweight_superman', name: 'Bodyweight Superman' },
  russian_twists: { id: 'kettlebell_russian_twists', name: 'Kettlebell Russian Twists' },
};

const remapLegacyDatasetFields = <T extends Record<string, any>>(item: T): T => {
  const exId = String(item.exerciseId || '').toLowerCase();
  const mapped = LEGACY_DATASET_EXERCISE_REMAP[exId];
  if (!mapped) return item;
  const rawName = String(item.name || '');
  const nextName =
    item.exerciseName && rawName.includes(String(item.exerciseName))
      ? rawName.replace(String(item.exerciseName), mapped.name)
      : rawName;
  return {
    ...item,
    exerciseId: mapped.id,
    exerciseName: mapped.name,
    name: nextName,
  };
};

const DATASETS_PER_PAGE = 9;

type PaginationItem = number | 'ellipsis-start' | 'ellipsis-end';

const buildPaginationItems = (currentPage: number, totalPages: number): PaginationItem[] => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis-end', totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [
      1,
      'ellipsis-start',
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [
    1,
    'ellipsis-start',
    currentPage - 1,
    currentPage,
    currentPage + 1,
    'ellipsis-end',
    totalPages,
  ];
};

export interface DatasetsProps {
  initialExerciseId?: string | null;
  onClearExerciseFilter?: () => void;
}

export const Datasets: React.FC<DatasetsProps> = ({ initialExerciseId, onClearExerciseFilter }) => {
  // Main Data States
  const [exercises, setExercises] = useState<ExerciseItem[]>(FALLBACK_EXERCISES);
  const [datasets, setDatasets] = useState<DatasetItem[]>(INITIAL_DATASETS);
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Search & Filter States
  const [search, setSearch] = useState('');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(() => {
    if (initialExerciseId) return initialExerciseId;
    try {
      const rawHash = window.location.hash;
      if (rawHash.includes('?')) {
        const query = rawHash.split('?')[1];
        const params = new URLSearchParams(query);
        const ex = params.get('exercise');
        if (ex) return ex;
      }
      const saved = localStorage.getItem('fitsense_admin_selected_exercise');
      if (saved) return saved;
    } catch { }
    return 'all';
  });
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [aiModelStatusFilter, setAiModelStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');

  // Exercise Combobox Dropdown State
  const [isComboboxOpen, setIsComboboxOpen] = useState(false);
  const [comboboxSearch, setComboboxSearch] = useState('');
  const comboboxRef = useRef<HTMLDivElement>(null);

  // Filter Popover Open State
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // Modal States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [viewingDataset, setViewingDataset] = useState<DatasetItem | null>(null);
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [deletingDataset, setDeletingDataset] = useState<DatasetItem | null>(null);

  // Upload Form State
  const [uploadExerciseId, setUploadExerciseId] = useState<string>('');
  const [uploadExerciseSearch, setUploadExerciseSearch] = useState('');
  const [uploadCategoryFilter, setUploadCategoryFilter] = useState<string>('All');
  const [isUploadExDropdownOpen, setIsUploadExDropdownOpen] = useState(false);
  const uploadExRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mobile Reference Video States
  const [referenceVideos, setReferenceVideos] = useState<Record<string, any>>(() => {
    try {
      const cached = localStorage.getItem('fitsense_reference_videos');
      if (cached) return JSON.parse(cached);
    } catch { }
    return {};
  });
  const [isSettingReference, setIsSettingReference] = useState<string | null>(null);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);

  const handleDownloadVideo = async (url?: string, suggestedFilename?: string) => {
    if (!url) return;
    setDownloadingUrl(url);
    try {
      const cleanUrl = url.split('?')[0].split('#')[0];
      const urlExt = cleanUrl.includes('.') ? cleanUrl.substring(cleanUrl.lastIndexOf('.')) : '.mp4';
      const hasExt = ['.mp4', '.mov', '.webm', '.avi', '.mkv'].some((ext) =>
        suggestedFilename?.toLowerCase().endsWith(ext)
      );
      const ext = hasExt ? '' : urlExt;
      const baseName = suggestedFilename || cleanUrl.substring(cleanUrl.lastIndexOf('/') + 1) || 'training_video';
      const finalName = `${baseName}${ext}`.replace(/[^a-zA-Z0-9._-]/g, '_');

      // Attempt native blob download to force browser Save dialog with proper filename
      const response = await fetch(url);
      if (!response.ok) throw new Error('Fetch failed');
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = finalName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.warn('Blob download fallback to direct anchor click:', err);
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.download = suggestedFilename || 'training_video.mp4';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingUrl(null);
    }
  };

  const cleanVideoUrl = (u?: string): string => {
    if (!u) return '';
    return u.split('?')[0].replace(/^https?:\/\//, '').trim();
  };

  const isReferenceVideo = (dataset: DatasetItem): boolean => {
    if (!dataset.samples?.[0]?.url) return false;
    const sampleClean = cleanVideoUrl(dataset.samples[0].url);
    if (!sampleClean) return false;

    const keysToCheck = [
      normalizeExerciseKey(dataset.exerciseId),
      normalizeExerciseKey(dataset.exerciseName),
      getExerciseSlug(dataset.exerciseId),
      getExerciseSlug(dataset.exerciseName),
      String(dataset.exerciseId),
      dataset.exerciseName,
    ].filter(Boolean);

    for (const k of keysToCheck) {
      const ref = referenceVideos[k];
      if (ref) {
        const refUrl = ref.url || ref.video_url;
        if (refUrl && cleanVideoUrl(refUrl) === sampleClean) {
          return true;
        }
      }
    }
    return false;
  };

  const handleSetReferenceVideo = (dataset: DatasetItem) => {
    const sample = dataset.samples?.[0];
    if (!sample?.url) return;
    const pubId = extractCloudinaryPublicId(dataset) || undefined;
    const cleanUrlStr = sample.url.startsWith('http://') ? sample.url.replace('http://', 'https://') : sample.url;

    const targetKeys = [
      normalizeExerciseKey(dataset.exerciseId),
      normalizeExerciseKey(dataset.exerciseName),
      getExerciseSlug(dataset.exerciseId),
      getExerciseSlug(dataset.exerciseName),
      String(dataset.exerciseId),
      dataset.exerciseName,
    ].filter(Boolean);

    const updatedEntry = {
      url: cleanUrlStr,
      video_url: cleanUrlStr,
      publicId: pubId || '',
      public_id: pubId || '',
      label: sample.label || 'Good Form',
      exerciseName: dataset.exerciseName,
      exercise_name: dataset.exerciseName,
      exerciseId: dataset.exerciseId,
      exercise_id: dataset.exerciseId,
      updatedAt: new Date().toISOString(),
    };

    // 1. Instant optimistic update
    setReferenceVideos((prev) => {
      const next = { ...prev };
      targetKeys.forEach((k) => { next[k] = updatedEntry; });
      return next;
    });

    try {
      const stored = JSON.parse(localStorage.getItem('fitsense_reference_videos') || '{}');
      targetKeys.forEach((k) => { stored[k] = updatedEntry; });
      localStorage.setItem('fitsense_reference_videos', JSON.stringify(stored));
    } catch { }

    window.dispatchEvent(new CustomEvent('fitsense_ref_video_updated', {
      detail: { keys: targetKeys, entry: updatedEntry }
    }));

    setToastMessage(`Assigned mobile reference video for ${dataset.exerciseName}!`);

    setIsSettingReference(dataset.id);
    setTimeout(() => setIsSettingReference(null), 300);

    // 2. Background non-blocking persistence
    const token = localStorage.getItem('fitsense_admin_token');
    const slug = getExerciseSlug(dataset.exerciseName || dataset.exerciseId);
    const payload = {
      exercise_id: slug,
      raw_exercise_id: String(dataset.exerciseId),
      exercise_name: dataset.exerciseName,
      video_url: cleanUrlStr,
      public_id: pubId,
      label: sample.label || 'Good Form',
    };
    const backendPayload = {
      videoUrl: cleanUrlStr,
      publicId: pubId,
      label: sample.label || 'Good Form',
      name: dataset.exerciseName,
      exercise_id: slug,
      id: String(dataset.exerciseId),
    };

    Promise.allSettled([
      axios.post(`${AI_ENGINE_URL}/dataset/reference_video`, payload, { timeout: 35000 }),
      axios.post(`${BACKEND_URL}/datasets/reference-video`, backendPayload, { timeout: 35000 }),
      axios.post(`${BACKEND_URL}/admin/exercises/${dataset.exerciseId}/reference-video`, backendPayload, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 35000,
      }),
    ]).catch((e) => {
      console.warn('Background sync warning for reference video:', e);
    });
  };

  const handleUnsetReferenceVideo = (dataset: DatasetItem) => {
    const slug = getExerciseSlug(dataset.exerciseName || dataset.exerciseId);
    const targetKeys = [
      normalizeExerciseKey(dataset.exerciseId),
      normalizeExerciseKey(dataset.exerciseName),
      slug,
      getExerciseSlug(dataset.exerciseId),
      getExerciseSlug(dataset.exerciseName),
      String(dataset.exerciseId),
      dataset.exerciseName,
    ].filter(Boolean);

    // 1. Instant optimistic removal
    setReferenceVideos((prev) => {
      const next = { ...prev };
      targetKeys.forEach((k) => { delete next[k]; });
      return next;
    });

    try {
      const stored = JSON.parse(localStorage.getItem('fitsense_reference_videos') || '{}');
      targetKeys.forEach((k) => { delete stored[k]; });
      localStorage.setItem('fitsense_reference_videos', JSON.stringify(stored));
    } catch { }

    window.dispatchEvent(new CustomEvent('fitsense_ref_video_removed', {
      detail: { keys: targetKeys }
    }));

    setToastMessage(`Removed reference video for ${dataset.exerciseName}.`);

    setIsSettingReference(dataset.id);
    setTimeout(() => setIsSettingReference(null), 300);

    // 2. Background non-blocking deletion
    const token = localStorage.getItem('fitsense_admin_token');
    Promise.allSettled([
      axios.delete(`${AI_ENGINE_URL}/dataset/reference_video`, {
        params: { exercise_id: slug },
        timeout: 35000,
      }),
      axios.delete(`${AI_ENGINE_URL}/dataset/reference_video`, {
        params: { exercise_id: String(dataset.exerciseId) },
        timeout: 35000,
      }),
      axios.delete(`${BACKEND_URL}/datasets/reference-video`, {
        params: { exercise_id: String(dataset.exerciseId), name: dataset.exerciseName },
        timeout: 35000,
      }),
      axios.delete(`${BACKEND_URL}/admin/exercises/${dataset.exerciseId}/reference-video`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { name: dataset.exerciseName },
        timeout: 35000,
      }),
    ]).catch((e) => {
      console.warn('Background delete warning for reference video:', e);
    });
  };

  // Fetch Exercises, Backend Datasets, Cloudinary Videos, and Persistent Local Datasets
  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      let loadedExercises: ExerciseItem[] = FALLBACK_EXERCISES;

      // 1. Fetch Master Exercises from backend
      try {
        const res = await axios.get(`${BACKEND_URL}/admin/exercises`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        });
        if (res.data && Array.isArray(res.data) && res.data.length > 0) {
          const exMap = new Map<string, ExerciseItem>();
          try {
            localStorage.removeItem('fitsense_deleted_exercises');
          } catch { }

          const usedIds = new Set<string>();
          res.data.forEach((e: any) => {
            // Drop duplicate / retired dip variants
            const rawNorm = normalizeExerciseKey(e.name);
            if (rawNorm === 'dip' || rawNorm === 'dips' || rawNorm.includes('chairbench') || rawNorm.includes('sturdychair')) {
              return;
            }
            const name = getCanonicalExerciseName(e.name);
            const slug = getExerciseSlug(name);
            let id = e.id !== undefined && e.id !== null ? String(e.id) : slug;
            // Anti-collision safeguard: if a different exercise already used this ID, fallback to unique slug
            if (usedIds.has(id)) {
              id = slug;
            }
            usedIds.add(id);

            const key = normalizeExerciseKey(name);
            let imageUrl = e.imageUrl || getExerciseImageUrl({ id, name });
            if (key.includes('squat') && imageUrl?.includes('exercise_bodyweight_squats_1794267319335')) {
              imageUrl = DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
            }
            if (!exMap.has(key)) {
              exMap.set(key, {
                id,
                name,
                category: e.category || 'Strength',
                difficulty: e.difficulty,
                targetMuscle: e.primaryMuscles || e.targetMuscle || 'Full Body',
                equipment: e.equipment || 'Dumbbells',
                aiStatus: e.aiStatus || 'Active',
                imageUrl,
              });
            }
          });
          loadedExercises = Array.from(exMap.values());
          setExercises(loadedExercises);
        }
      } catch {
        // AI engine exercises fallback
        try {
          const aiRes = await axios.get(`${AI_ENGINE_URL}/dataset/exercises`, { timeout: 45000 });
          if (aiRes.data.status === 'success' && aiRes.data.exercises?.length > 0) {
            const exMap = new Map<string, ExerciseItem>();
            aiRes.data.exercises.forEach((e: any) => {
              const name = getCanonicalExerciseName(e.name);
              const id = e.id ? String(e.id) : getCanonicalExerciseId(name);
              const key = normalizeExerciseKey(name);
              let imageUrl = e.imageUrl || getExerciseImageUrl({ id, name });
              if (key.includes('squat') && imageUrl?.includes('exercise_bodyweight_squats_1794267319335')) {
                imageUrl = DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
              }
              if (!exMap.has(key)) {
                exMap.set(key, {
                  id,
                  name,
                  category: 'Strength',
                  aiStatus: 'Active',
                  imageUrl,
                });
              }
            });
            loadedExercises = Array.from(exMap.values());
            setExercises(loadedExercises);
          }
        } catch { /* use fallback */ }
      }

      // 1b. Fetch Reference Videos from AI engine and Backend with normalization & caching
      let loadedRefVideos: Record<string, any> = {};
      try {
        const cached = localStorage.getItem('fitsense_reference_videos');
        if (cached) loadedRefVideos = JSON.parse(cached);
      } catch { }

      try {
        const aiRefRes = await axios.get(`${AI_ENGINE_URL}/dataset/reference_videos`, { timeout: 15000 });
        if (aiRefRes.data?.status === 'success' && aiRefRes.data?.reference_videos) {
          Object.entries(aiRefRes.data.reference_videos).forEach(([k, item]: [string, any]) => {
            const url = item?.url || item?.video_url;
            if (url) {
              const normItem = { ...item, url, video_url: url };
              loadedRefVideos[k] = normItem;
              loadedRefVideos[normalizeExerciseKey(k)] = normItem;
              if (item.exercise_name) {
                loadedRefVideos[normalizeExerciseKey(item.exercise_name)] = normItem;
                loadedRefVideos[getExerciseSlug(item.exercise_name)] = normItem;
              }
            }
          });
        }
      } catch { }
      try {
        const backendRefRes = await axios.get(`${BACKEND_URL}/admin/exercises/reference-videos`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 15000,
        });
        if (backendRefRes.data?.success && backendRefRes.data?.referenceVideos) {
          Object.entries(backendRefRes.data.referenceVideos).forEach(([k, item]: [string, any]) => {
            const url = item?.url || item?.video_url;
            if (url) {
              const normItem = { ...item, url, video_url: url };
              loadedRefVideos[k] = normItem;
              loadedRefVideos[normalizeExerciseKey(k)] = normItem;
              if (item.exerciseName) {
                loadedRefVideos[normalizeExerciseKey(item.exerciseName)] = normItem;
                loadedRefVideos[getExerciseSlug(item.exerciseName)] = normItem;
              }
            }
          });
        }
      } catch { }

      if (Object.keys(loadedRefVideos).length > 0) {
        setReferenceVideos((prev) => ({ ...loadedRefVideos, ...prev }));
        try {
          localStorage.setItem('fitsense_reference_videos', JSON.stringify(loadedRefVideos));
        } catch { }
      }

      // 2. Load Local Storage Persisted Datasets (guaranteed instant restore)
      let storedDatasets: DatasetItem[] = [];
      try {
        const localRaw = localStorage.getItem('fitsense_uploaded_datasets');
        if (localRaw) {
          let parsed = JSON.parse(localRaw);
          if (Array.isArray(parsed)) {
            parsed = parsed.map((item: any) => remapLegacyDatasetFields(item));

            // Clean out expired temporary blob: URLs and guarantee every item is strictly 1-by-1
            const cleaned: DatasetItem[] = [];
            parsed.forEach((item: any) => {
              if (item.samples && item.samples.length > 0) {
                const validSamples = item.samples.filter(
                  (s: any) => s.url && !s.url.startsWith('blob:') && !s.url.includes('localhost')
                );
                validSamples.forEach((sample: any, sIdx: number) => {
                  cleaned.push({
                    id: validSamples.length === 1 ? String(item.id) : `${item.id}-${sIdx}`,
                    exerciseId: item.exerciseId,
                    exerciseName: item.exerciseName,
                    name: validSamples.length === 1 ? item.name : `${item.name} (${sIdx + 1})`,
                    category: item.category || 'Strength',
                    videoCount: 1,
                    uploadDate: sample.createdAt ? new Date(sample.createdAt).toISOString() : item.uploadDate || new Date().toISOString(),
                    aiModelStatus: item.aiModelStatus || 'Active',
                    description: item.description || `Training clip for ${item.exerciseName} (${sample.label || 'Good Form'}).`,
                    samples: [sample],
                  });
                });
              }
            });
            storedDatasets = cleaned;
            localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify(storedDatasets));
          }
        }
      } catch { /* ignore parse error */ }

      // 3. Fetch Datasets from Backend API
      let backendDatasets: DatasetItem[] = [];
      try {
        const bRes = await axios.get(`${BACKEND_URL}/admin/datasets`, {
          headers: { Authorization: `Bearer ${token}`, 'Bypass-Tunnel-Reminder': 'true' },
          timeout: 45000,
        });
        if (bRes.data && Array.isArray(bRes.data)) {
          backendDatasets = bRes.data;

          // Reconcile client localStorage: If a dataset has a server ID (ds-*),
          // but the backend no longer has it, it was deleted on the server.
          // Prune it from storedDatasets so it never persists in teammate browser caches.
          const serverIds = new Set(backendDatasets.map((d) => String(d.id)));
          const serverFps = new Set(backendDatasets.map((d) => getVideoFingerprint(d)));
          const pruned = storedDatasets.filter((d) => {
            const sId = String(d.id || '');
            if (sId.startsWith('ds-new-')) {
              return true;
            }
            if (sId.startsWith('ds-') && backendDatasets.length > 0) {
              return serverIds.has(sId) || serverFps.has(getVideoFingerprint(d));
            }
            return true;
          });
          if (pruned.length !== storedDatasets.length) {
            storedDatasets = pruned;
            try {
              localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify(storedDatasets));
            } catch { }
          }
        }
      } catch { /* backend offline or in fallback */ }

      // 4. Process all user uploads 1-by-1 with strict fingerprint deduplication
      const userUploadsPool: DatasetItem[] = [];
      const userPoolFingerprints = new Set<string>();

      // Active exercise lookup set & deleted exercises cache to prevent orphaned datasets
      const deletedExercisesSet = new Set<string>();
      try {
        const rawDelEx = localStorage.getItem('fitsense_deleted_exercises');
        if (rawDelEx) {
          JSON.parse(rawDelEx).forEach((k: string) => {
            deletedExercisesSet.add(String(k).toLowerCase());
            deletedExercisesSet.add(normalizeExerciseKey(k));
            deletedExercisesSet.add(getExerciseSlug(k));
          });
        }
      } catch { }

      const activeExerciseKeys = new Set<string>();
      loadedExercises.forEach((e) => {
        const eId = String(e.id).toLowerCase();
        const eName = String(e.name || '');
        activeExerciseKeys.add(eId);
        activeExerciseKeys.add(normalizeExerciseKey(eId));
        activeExerciseKeys.add(normalizeExerciseKey(eName));
        activeExerciseKeys.add(getExerciseSlug(eName));
        activeExerciseKeys.add(getExerciseSlug(eId));
      });

      const isExerciseActive = (exId?: string | number, exName?: string): boolean => {
        const idStr = String(exId || '').toLowerCase().trim();
        const nameStr = String(exName || '').trim();
        const idNorm = normalizeExerciseKey(idStr);
        const nameNorm = normalizeExerciseKey(nameStr);
        const idSlug = getExerciseSlug(idStr);
        const nameSlug = getExerciseSlug(nameStr);

        if (
          (idStr && deletedExercisesSet.has(idStr)) ||
          (idNorm && deletedExercisesSet.has(idNorm)) ||
          (idSlug && deletedExercisesSet.has(idSlug)) ||
          (nameNorm && deletedExercisesSet.has(nameNorm)) ||
          (nameSlug && deletedExercisesSet.has(nameSlug))
        ) {
          return false;
        }

        return Boolean(
          (idStr && activeExerciseKeys.has(idStr)) ||
          (idNorm && activeExerciseKeys.has(idNorm)) ||
          (idSlug && activeExerciseKeys.has(idSlug)) ||
          (nameNorm && activeExerciseKeys.has(nameNorm)) ||
          (nameSlug && activeExerciseKeys.has(nameSlug))
        );
      };

      // Clean local storage so datasets of removed exercises are permanently purged
      const cleanStored = storedDatasets.filter((d) => isExerciseActive(d.exerciseId, d.exerciseName));
      if (cleanStored.length !== storedDatasets.length) {
        storedDatasets = cleanStored;
        try {
          localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify(storedDatasets));
        } catch { }
      }

      const addToPool = (item: any) => {
        const remapped = remapLegacyDatasetFields(item);
        const exId = String(remapped.exerciseId || '').toLowerCase();
        const exName = remapped.exerciseName;
        const itemName = remapped.name;

        // Skip datasets belonging to removed or inactive exercises
        if (!isExerciseActive(exId, exName)) {
          return;
        }

        const normPoolEx = normalizeExerciseKey(exName || exId);
        const matchedPoolEx = loadedExercises.find(
          (e) =>
            String(e.id).toLowerCase() === exId ||
            normalizeExerciseKey(e.id) === normPoolEx ||
            normalizeExerciseKey(e.name) === normPoolEx
        );
        const resolvedAiStatus = ((s?: string) => (s === 'Untrained' ? 'No Model' : s || 'Active'))(
          matchedPoolEx?.aiStatus || item.aiModelStatus
        ) as DatasetItem['aiModelStatus'];

        if (item.samples && item.samples.length > 0) {
          item.samples.forEach((sample: any, sIdx: number) => {
            const singleItem: DatasetItem = {
              id: item.samples.length === 1 ? String(item.id) : `${item.id}-${sIdx}`,
              exerciseId: exId,
              exerciseName: matchedPoolEx?.name || exName,
              name: item.samples.length === 1 ? itemName : `${itemName} (${sIdx + 1})`,
              category: matchedPoolEx?.category || item.category || 'Strength',
              videoCount: 1,
              uploadDate: sample.createdAt ? new Date(sample.createdAt).toISOString() : item.uploadDate || new Date().toISOString(),
              aiModelStatus: resolvedAiStatus,
              description: item.description || `Training clip for ${exName} (${sample.label || 'Good Form'}).`,
              samples: [sample],
            };
            const fp = getVideoFingerprint(singleItem);
            if (!userPoolFingerprints.has(fp)) {
              userPoolFingerprints.add(fp);
              userUploadsPool.push(singleItem);
            }
          });
        }
      };

      // Unpack user uploads from local storage first (client preferences & names)
      storedDatasets.forEach(addToPool);
      // Unpack user uploads from backend
      backendDatasets
        .filter((d) => !String(d.id).startsWith('synced-') && !String(d.id).startsWith('cloud-'))
        .forEach(addToPool);

      // 5. Fetch Cloudinary Videos via AI Engine and display 1-by-1
      let cloudDatasets: DatasetItem[] = [];
      try {
        const cloudRes = await axios.get(`${AI_ENGINE_URL}/dataset/list`, { timeout: 45000 });
        if (cloudRes.data.status === 'success' && Array.isArray(cloudRes.data.videos)) {
          const cloudVideos = cloudRes.data.videos;
          cloudDatasets = cloudVideos
            .filter((v: any) => {
              const rawVidExId = String(v.exercise_id || '').toLowerCase();
              const vidExId = LEGACY_DATASET_EXERCISE_REMAP[rawVidExId]?.id || rawVidExId;
              return isExerciseActive(vidExId);
            })
            .map((v: any, idx: number) => {
              const rawVidExId = String(v.exercise_id || '').toLowerCase();
              const vidExId = LEGACY_DATASET_EXERCISE_REMAP[rawVidExId]?.id || rawVidExId;

              const normVidEx = normalizeExerciseKey(vidExId);
              const matchedEx = loadedExercises.find((e) => {
                return (
                  String(e.id).toLowerCase() === vidExId ||
                  normalizeExerciseKey(e.id) === normVidEx ||
                  normalizeExerciseKey(e.name) === normVidEx
                );
              });
              const exName = matchedEx
                ? getCanonicalExerciseName(matchedEx.name)
                : getCanonicalExerciseName(vidExId.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()));

              const exSlug = getExerciseSlug(exName || vidExId);
              const exId = matchedEx ? String(matchedEx.id) : exSlug;
              const formLabel = v.label === 'form_violation' ? 'Form Violation' : 'Good Form';
              const syncedAiStatus = (matchedEx?.aiStatus === 'Untrained' ? 'No Model' : matchedEx?.aiStatus || 'Active') as DatasetItem['aiModelStatus'];

              return {
                id: `cloud-${v.id || idx}`,
                exerciseId: exSlug || exId,
                exerciseName: exName,
                name: `${exName} (${formLabel}) #${idx + 1}`,
                category: matchedEx?.category || 'Strength',
                videoCount: 1,
                uploadDate: v.created_at || new Date().toISOString(),
                aiModelStatus: syncedAiStatus,
                description: `${formLabel} training video execution for ${exName}.`,
                samples: [
                  {
                    id: `s-cloud-${idx}`,
                    url: v.url?.startsWith('http://') ? v.url.replace('http://', 'https://') : v.url,
                    label: formLabel,
                    createdAt: v.created_at ? v.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
                  },
                ],
              };
            });
        }
      } catch { /* cloud fetch skipped */ }

      // 6. Combine all cloud items 1-by-1 with STRICT video fingerprint deduplication
      // Every unique video file execution is included EXACTLY ONCE.
      const seenFingerprints = new Set<string>();
      const combined1by1: DatasetItem[] = [];

      const deletedDatasetFps = new Set<string>();
      try {
        const rawDel = localStorage.getItem('fitsense_deleted_dataset_fps');
        if (rawDel) {
          JSON.parse(rawDel).forEach((f: string) => deletedDatasetFps.add(f));
        }
      } catch { }

      const addSingle = (item: DatasetItem) => {
        const normalizedItem = remapLegacyDatasetFields(item);
        if (!isExerciseActive(normalizedItem.exerciseId, normalizedItem.exerciseName)) {
          return;
        }

        const fp = getVideoFingerprint(normalizedItem);
        const pubId = extractCloudinaryPublicId(normalizedItem);
        if (
          deletedDatasetFps.has(normalizedItem.id) ||
          deletedDatasetFps.has(fp) ||
          (pubId && deletedDatasetFps.has(pubId)) ||
          deletedDatasetFps.has(String(normalizedItem.exerciseId))
        ) {
          return;
        }
        if (seenFingerprints.has(fp)) return;
        seenFingerprints.add(fp);
        combined1by1.push(normalizedItem);
      };

      // Priority 1: User uploads (keeps user's custom names and descriptions)
      userUploadsPool.forEach(addSingle);
      // Priority 2: Verified Cloudinary streaming videos
      cloudDatasets.forEach(addSingle);

      setDatasets(() => combined1by1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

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
      }
    };

    const handleExerciseDeleted = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail) {
        const delId = String(detail.id || '').toLowerCase();
        const delName = detail.name || '';
        const delSlug = detail.slug || getExerciseSlug(delName);
        const delKey = detail.key || normalizeExerciseKey(delName);

        setDatasets((prev) =>
          prev.filter((d) => {
            const dExId = String(d.exerciseId || '').toLowerCase();
            const dExName = String(d.exerciseName || '');
            const dNorm = normalizeExerciseKey(dExName);
            const dSlug = getExerciseSlug(dExName);

            const isMatch =
              dExId === delId ||
              dExId === delSlug ||
              dNorm === delKey ||
              dSlug === delSlug ||
              normalizeExerciseKey(dExId) === delKey;

            return !isMatch;
          })
        );

        setExercises((prev) =>
          prev.filter(
            (e) =>
              String(e.id).toLowerCase() !== delId &&
              normalizeExerciseKey(e.name) !== delKey &&
              getExerciseSlug(e.name) !== delSlug
          )
        );
      }
    };

    const handleDatasetsUpdated = () => {
      fetchData();
    };

    window.addEventListener('fitsense_ref_video_updated', handleRefVideoUpdated);
    window.addEventListener('fitsense_ref_video_removed', handleRefVideoRemoved);
    window.addEventListener('fitsense_exercise_deleted', handleExerciseDeleted);
    window.addEventListener('fitsense_datasets_updated', handleDatasetsUpdated);
    return () => {
      window.removeEventListener('fitsense_ref_video_updated', handleRefVideoUpdated);
      window.removeEventListener('fitsense_ref_video_removed', handleRefVideoRemoved);
      window.removeEventListener('fitsense_exercise_deleted', handleExerciseDeleted);
      window.removeEventListener('fitsense_datasets_updated', handleDatasetsUpdated);
    };
  }, []);

  // Toast Timer
  useEffect(() => {
    if (toastMessage) {
      const t = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(t);
    }
  }, [toastMessage]);

  // Click outside to close combobox and filter popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setIsComboboxOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
      if (uploadExRef.current && !uploadExRef.current.contains(event.target as Node)) {
        setIsUploadExDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedExerciseId, categoryFilter, aiModelStatusFilter, sortBy]);

  // Active filter count inside popover
  const popoverActiveFilterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'All') count++;
    if (aiModelStatusFilter !== 'All') count++;
    return count;
  }, [categoryFilter, aiModelStatusFilter]);

  const availableCategories = useMemo(() => {
    const preferredOrder = ['Upper Body', 'Lower Body', 'Core', 'Cardio'];
    const set = new Set<string>(preferredOrder);
    exercises.forEach((e) => {
      if (e.category && e.category.trim()) set.add(e.category.trim());
    });
    datasets.forEach((d) => {
      if (d.category && d.category.trim()) set.add(d.category.trim());
    });
    return Array.from(set).sort((a, b) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [exercises, datasets]);

  // Combobox Filtered Exercises
  const filteredExercisesList = useMemo(() => {
    const q = comboboxSearch.toLowerCase().trim();
    if (!q) return exercises;
    return exercises.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.category && e.category.toLowerCase().includes(q)) ||
        (e.targetMuscle && e.targetMuscle.toLowerCase().includes(q))
    );
  }, [exercises, comboboxSearch]);



  // Sync selectedExerciseId if initialExerciseId prop changes
  useEffect(() => {
    if (initialExerciseId) {
      setSelectedExerciseId(initialExerciseId);
    }
  }, [initialExerciseId]);

  // Sync selectedExerciseId to URL hash and localStorage
  useEffect(() => {
    try {
      if (selectedExerciseId && selectedExerciseId !== 'all') {
        localStorage.setItem('fitsense_admin_selected_exercise', selectedExerciseId);
        const currentHash = window.location.hash.split('?')[0].replace(/^#\/?/, '').trim();
        if (currentHash === 'datasets') {
          window.location.hash = `datasets?exercise=${encodeURIComponent(selectedExerciseId)}`;
        }
      } else if (selectedExerciseId === 'all') {
        localStorage.removeItem('fitsense_admin_selected_exercise');
        const currentHash = window.location.hash.split('?')[0].replace(/^#\/?/, '').trim();
        if (currentHash === 'datasets') {
          window.location.hash = 'datasets';
        }
        onClearExerciseFilter?.();
      }
    } catch { }
  }, [selectedExerciseId, onClearExerciseFilter]);

  // Auto-migrate legacy bicep_curl / lateral_raise / generic selections to specific variants
  useEffect(() => {
    if (selectedExerciseId !== 'all') {
      const canonicalId = getCanonicalExerciseId(selectedExerciseId);
      if (canonicalId !== selectedExerciseId) {
        setSelectedExerciseId(canonicalId);
      }
    }
  }, [selectedExerciseId]);

  // Currently selected exercise object (if any)
  const activeSelectedExercise = useMemo(() => {
    if (!selectedExerciseId || selectedExerciseId === 'all') return null;
    const targetId = getCanonicalExerciseId(selectedExerciseId);
    const targetSlug = getExerciseSlug(selectedExerciseId);
    const targetNorm = normalizeExerciseKey(selectedExerciseId);

    // 1. Match by name or canonical slug first (immune to numeric ID collisions)
    const nameMatch = exercises.find((e) => {
      const eNorm = normalizeExerciseKey(e.name);
      const eSlug = getExerciseSlug(e.name);
      return eNorm === targetNorm || eSlug === targetSlug || eNorm === normalizeExerciseKey(targetId);
    });
    if (nameMatch) {
      const canonicalName = getCanonicalExerciseName(nameMatch.name);
      const isSquat = normalizeExerciseKey(canonicalName).includes('squat');
      let finalImg = nameMatch.imageUrl || getExerciseImageUrl({ ...nameMatch, name: canonicalName });
      if (isSquat && finalImg?.includes('exercise_bodyweight_squats_1794267319335')) {
        finalImg = DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
      }
      return {
        ...nameMatch,
        name: canonicalName,
        imageUrl: finalImg,
      };
    }

    // 2. Match by exact ID
    const idMatch = exercises.find((e) => String(e.id) === String(selectedExerciseId) || String(e.id) === String(targetId));
    if (idMatch) {
      const canonicalName = getCanonicalExerciseName(idMatch.name);
      const isSquat = normalizeExerciseKey(canonicalName).includes('squat');
      let finalImg = idMatch.imageUrl || getExerciseImageUrl({ ...idMatch, name: canonicalName });
      if (isSquat && finalImg?.includes('exercise_bodyweight_squats_1794267319335')) {
        finalImg = DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
      }
      return {
        ...idMatch,
        name: canonicalName,
        imageUrl: finalImg,
      };
    }

    // 3. Fallback synthesization
    const cleanName = getCanonicalExerciseName(
      targetId.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    );
    return {
      id: targetId,
      name: cleanName,
      category: 'Strength',
      aiStatus: 'Active',
      imageUrl: getExerciseImageUrl(cleanName),
    } as ExerciseItem;
  }, [exercises, selectedExerciseId]);

  // Summary Statistics
  const stats = useMemo(() => {
    const totalExercises = exercises.length;
    const totalDatasets = datasets.length;
    const totalVideos = datasets.reduce((sum, d) => sum + (d.videoCount || 0), 0);
    const activeModels = datasets.filter((d) => d.aiModelStatus === 'Active').length;
    return { totalExercises, totalDatasets, totalVideos, activeModels };
  }, [exercises, datasets]);

  // Filter and Sort Datasets
  const filteredDatasets = useMemo(() => {
    return datasets
      .filter((d) => {
        const query = search.toLowerCase().trim();
        const queryNorm = normalizeExerciseKey(query);
        const matchSearch =
          !query ||
          d.name.toLowerCase().includes(query) ||
          d.exerciseName.toLowerCase().includes(query) ||
          d.category.toLowerCase().includes(query) ||
          (d.description && d.description.toLowerCase().includes(query)) ||
          (queryNorm && normalizeExerciseKey(d.exerciseName).includes(queryNorm));

        const matchExercise = (() => {
          if (!selectedExerciseId || selectedExerciseId === 'all') return true;

          // 1. Resolve selected exercise identity
          const selExercise = activeSelectedExercise;
          const selCanonical = getCanonicalExerciseName(selExercise?.name || String(selectedExerciseId || ''));
          const selKey = normalizeExerciseKey(selCanonical);
          const selSlug = getExerciseSlug(selCanonical);
          const selRawId = String(selectedExerciseId).trim().toLowerCase();

          // 2. Resolve dataset item identity
          const dsCanonical = getCanonicalExerciseName(d.exerciseName || String(d.exerciseId || ''));
          const dsKey = normalizeExerciseKey(dsCanonical);
          const dsSlug = getExerciseSlug(dsCanonical);
          const dsRawExId = String(d.exerciseId || '').trim().toLowerCase();

          // 3. Strict match on canonical names/keys (Gold Standard)
          if (selKey && dsKey && selKey === dsKey) return true;
          if (selSlug && dsSlug && selSlug === dsSlug) return true;

          // 4. Strict text slug matching (e.g. 'dumbbell_bicep_curls')
          const isSelNumeric = /^\d+$/.test(selRawId);
          const isDsNumeric = /^\d+$/.test(dsRawExId);

          if (!isSelNumeric && selRawId.length > 1) {
            if (selRawId === dsSlug || selRawId === dsRawExId || selRawId === dsKey) return true;
          }
          if (!isDsNumeric && dsRawExId.length > 1) {
            if (dsRawExId === selSlug || dsRawExId === selRawId || dsRawExId === selKey) return true;
          }

          // 5. Numeric ID match with STRICT anti-collision safeguard:
          // NEVER match numeric IDs if both items have resolved names and the names do not match!
          if (selRawId && dsRawExId && selRawId === dsRawExId) {
            if (selKey && dsKey && selKey !== dsKey) {
              return false; // Cross-exercise collision (e.g. DB id 1 vs catalog id 1)
            }
            return true;
          }

          // 6. Selected exercise item ID matching with anti-collision safeguard
          if (selExercise && String(selExercise.id).toLowerCase() === dsRawExId) {
            if (selKey && dsKey && selKey !== dsKey) {
              return false;
            }
            return true;
          }

          return false;
        })();

        const matchCategory =
          categoryFilter === 'All' || d.category.toLowerCase() === categoryFilter.toLowerCase();

        const normalizedAi =
          (d.aiModelStatus as string) === 'Untrained' ? 'No Model' : d.aiModelStatus || 'Active';
        const matchAi =
          aiModelStatusFilter === 'All' ||
          normalizedAi.toLowerCase() === aiModelStatusFilter.toLowerCase();

        return matchSearch && matchExercise && matchCategory && matchAi;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime();
        }
        if (sortBy === 'name') {
          return a.exerciseName.localeCompare(b.exerciseName);
        }
        return 0;
      });
  }, [datasets, search, selectedExerciseId, activeSelectedExercise, categoryFilter, aiModelStatusFilter, sortBy]);

  // Paginated Datasets
  const totalPages = Math.max(1, Math.ceil(filteredDatasets.length / DATASETS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedDatasets = useMemo(() => {
    const start = (safeCurrentPage - 1) * DATASETS_PER_PAGE;
    return filteredDatasets.slice(start, start + DATASETS_PER_PAGE);
  }, [filteredDatasets, safeCurrentPage]);

  const paginationItems = useMemo(
    () => buildPaginationItems(safeCurrentPage, totalPages),
    [safeCurrentPage, totalPages]
  );

  // Clear all filters handler
  const clearAllFilters = () => {
    setSearch('');
    setSelectedExerciseId('all');
    setCategoryFilter('All');
    setAiModelStatusFilter('All');
    setSortBy('newest');
    setIsFilterOpen(false);
  };

  const hasAnyActiveFilters =
    search.trim() !== '' ||
    selectedExerciseId !== 'all' ||
    categoryFilter !== 'All' ||
    aiModelStatusFilter !== 'All' ||
    sortBy !== 'newest';

  // Upload Handlers
  const handleOpenUpload = (preselectedExId?: string) => {
    // Only preselect if an explicit exercise ID was passed in
    const initialExId = preselectedExId && preselectedExId !== 'all' ? String(preselectedExId) : '';
    setUploadExerciseId(initialExId);
    const initialEx = initialExId ? exercises.find((ex) => String(ex.id) === String(initialExId)) : null;
    setUploadExerciseSearch(initialEx ? initialEx.name : '');
    setUploadCategoryFilter('All');
    setIsUploadExDropdownOpen(false);
    setSelectedFiles([]);
    setIsUploadModalOpen(true);
  };

  const selectedUploadEx = useMemo(() => {
    return exercises.find((ex) => String(ex.id) === String(uploadExerciseId));
  }, [exercises, uploadExerciseId]);

  const uploadCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: exercises.length };
    exercises.forEach((ex) => {
      const cat = ex.category || 'Other';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [exercises]);

  const filteredUploadExercises = useMemo(() => {
    const query = uploadExerciseSearch.trim().toLowerCase();
    return exercises.filter((ex) => {
      // Category tab filtering
      if (uploadCategoryFilter !== 'All' && ex.category?.toLowerCase() !== uploadCategoryFilter.toLowerCase()) {
        return false;
      }
      if (!query || (selectedUploadEx && selectedUploadEx.name.toLowerCase() === query)) {
        return true;
      }
      return (
        ex.name.toLowerCase().includes(query) ||
        (ex.category && ex.category.toLowerCase().includes(query)) ||
        (ex.targetMuscle && ex.targetMuscle.toLowerCase().includes(query)) ||
        (ex.equipment && ex.equipment.toLowerCase().includes(query))
      );
    });
  }, [exercises, uploadExerciseSearch, uploadCategoryFilter, selectedUploadEx]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter((file: any) => file.type.startsWith('video/'));
    if (files.length > 0) {
      setSelectedFiles(files);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetExId = uploadExerciseId;
    if (!targetExId && uploadExerciseSearch.trim()) {
      const match = exercises.find(
        (ex) => ex.name.toLowerCase() === uploadExerciseSearch.trim().toLowerCase()
      );
      if (match) {
        targetExId = String(match.id);
        setUploadExerciseId(targetExId);
      }
    }

    if (!targetExId) {
      alert('Please select a target exercise from the list.');
      return;
    }
    if (selectedFiles.length === 0) {
      alert('Please select at least one training video file to upload.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);

    const targetEx = exercises.find((ex) => String(ex.id) === String(targetExId)) ||
      exercises.find((ex) => ex.name.toLowerCase() === uploadExerciseSearch.trim().toLowerCase());
    const exerciseName = targetEx ? targetEx.name : (uploadExerciseSearch.trim() || 'Custom Exercise');
    const fallbackMatch = FALLBACK_EXERCISES.find(
      (f) => f.name.toLowerCase() === exerciseName.toLowerCase() || normalizeExerciseKey(f.id) === normalizeExerciseKey(exerciseName)
    );
    const exerciseSlug = fallbackMatch
      ? String(fallbackMatch.id)
      : getExerciseSlug(exerciseName);

    try {
      const uploadedSamples: any[] = [];
      const totalFiles = selectedFiles.length;

      for (let i = 0; i < totalFiles; i++) {
        const file = selectedFiles[i];
        setUploadProgress(Math.floor((i / totalFiles) * 80));

        const formData = new FormData();
        formData.append('exercise_id', exerciseSlug);
        formData.append('label', 'good_form');
        formData.append('video', file, file.name);

        try {
          const uploadRes = await axios.post(`${AI_ENGINE_URL}/dataset/upload`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 90000,
          });

          if (uploadRes.data?.path) {
            const finalVideoUrl = uploadRes.data.path.startsWith('http://')
              ? uploadRes.data.path.replace('http://', 'https://')
              : uploadRes.data.path;

            uploadedSamples.push({
              id: `s-${Date.now()}-${i}`,
              url: finalVideoUrl,
              label: 'Good Form',
              duration: '0:30',
              createdAt: new Date().toISOString().split('T')[0],
            });
          }
        } catch (uploadErr) {
          console.error('Cloud video upload failed for file:', file.name, uploadErr);
        }
      }

      if (uploadedSamples.length === 0) {
        alert('Cloud Upload Error: All video uploads failed.\nPlease verify that the AI Engine is reachable and your videos are in a supported format.');
        setIsUploading(false);
        setUploadProgress(0);
        return;
      }

      setUploadProgress(80);

      // 2. Create distinct DatasetItems 1-by-1 for each uploaded video
      const newDatasets: DatasetItem[] = uploadedSamples.map((sample, idx) => {
        const fileObj = selectedFiles[idx];
        const cleanFileName = fileObj ? fileObj.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ') : `Clip ${idx + 1}`;
        const singleName = `${exerciseName} - ${cleanFileName}`;

        return {
          id: `ds-new-${Date.now()}-${idx}`,
          exerciseId: exerciseSlug,
          exerciseName: exerciseName,
          name: singleName,
          category: targetEx?.category || 'Strength',
          videoCount: 1,
          uploadDate: new Date().toISOString(),
          aiModelStatus: ((targetEx?.aiStatus === 'Untrained' ? 'No Model' : targetEx?.aiStatus) || 'Active') as DatasetItem['aiModelStatus'],
          description: `Standard Good Form training sample for ${exerciseName}.`,
          samples: [sample],
        };
      });

      // 3. Persist each to Backend
      const token = localStorage.getItem('fitsense_admin_token');
      for (const ds of newDatasets) {
        try {
          const bRes = await axios.post(`${BACKEND_URL}/admin/datasets`, ds, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 45000,
          });
          if (bRes.data?.id) {
            ds.id = bRes.data.id;
          }
        } catch { /* backend warning */ }
      }

      // 4. Persist to LocalStorage 1-by-1
      try {
        const stored = JSON.parse(localStorage.getItem('fitsense_uploaded_datasets') || '[]');
        localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify([...newDatasets, ...stored]));
      } catch { /* ignore storage error */ }

      setUploadProgress(100);

      // 5. Update React State immediately at the top (1-by-1 cards)
      setDatasets((prev) => [...newDatasets, ...prev]);
      setToastMessage(`${newDatasets.length} training video(s) for "${exerciseName}" uploaded successfully!`);
      setIsUploadModalOpen(false);
      setSelectedFiles([]);
      // Re-fetch to sync fresh list
      fetchData();
    } catch {
      alert('Upload failed. Please check network connection and try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Delete Dataset Handler
  const handleDeleteConfirm = async () => {
    if (!deletingDataset) return;
    const targetId = deletingDataset.id;
    const targetFp = getVideoFingerprint(deletingDataset);

    // 1. Delete from Cloudinary via AI Engine (if hosted on Cloudinary)
    const publicId = extractCloudinaryPublicId(deletingDataset);
    if (publicId) {
      try {
        await axios.delete(`${AI_ENGINE_URL}/dataset/delete`, {
          params: { public_id: publicId },
          timeout: 45000,
        });
      } catch (cloudErr) {
        console.warn('Could not delete from Cloudinary:', cloudErr);
      }
    }

    // 2. Delete from Backend
    try {
      const token = localStorage.getItem('fitsense_admin_token');
      const sample = deletingDataset.samples?.[0];
      const sampleId = sample?.id || '';
      const sampleUrl = sample?.url || '';
      await axios.delete(`${BACKEND_URL}/admin/datasets/${targetId}`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { sampleId, url: sampleUrl },
        timeout: 45000,
      });
    } catch { /* continue */ }

    // 3. Delete from LocalStorage and record deleted fingerprint
    try {
      const stored = JSON.parse(localStorage.getItem('fitsense_uploaded_datasets') || '[]');
      const filtered = stored.filter((s: any) => s.id !== targetId && getVideoFingerprint(s) !== targetFp);
      localStorage.setItem('fitsense_uploaded_datasets', JSON.stringify(filtered));

      const deletedFps = JSON.parse(localStorage.getItem('fitsense_deleted_dataset_fps') || '[]');
      if (targetId) deletedFps.push(targetId);
      if (targetFp) deletedFps.push(targetFp);
      if (publicId) deletedFps.push(publicId);
      localStorage.setItem('fitsense_deleted_dataset_fps', JSON.stringify(deletedFps));
    } catch { /* continue */ }

    // 4. Update React state
    setDatasets((prev) => prev.filter((d) => d.id !== targetId && getVideoFingerprint(d) !== targetFp));
    setToastMessage(`Training video "${deletingDataset.name}" removed from library and Cloudinary.`);
    setDeletingDataset(null);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-zinc-900 text-white rounded-xl shadow-2xl border border-zinc-700 animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* ── 1. HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Datasets</h1>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-[#8B0000]/10 text-[#8B0000] border border-[#8B0000]/20 shadow-xs">
              {filteredDatasets.length} Datasets
            </span>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Manage AI training datasets for exercise form detection.
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            Refresh
          </button>
          <button
            onClick={() => handleOpenUpload()}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 bg-[#8B0000] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#720000] active:scale-[0.98] transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Upload Dataset
          </button>
        </div>
      </div>

      {/* ── 3. SUMMARY STATS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Exercises"
          value={stats.totalExercises}
          icon={<Layers className="w-5 h-5" />}
          subtitle="Library coverage"
          accentColor="#8B0000"
        />
        <StatCard
          title="Total Datasets"
          value={stats.totalDatasets}
          icon={<Database className="w-5 h-5" />}
          subtitle="Trained batches"
          accentColor="#2563EB"
        />
        <StatCard
          title="Training Videos"
          value={stats.totalVideos}
          icon={<Video className="w-5 h-5" />}
          subtitle="Labeled form clips"
          accentColor="#7C3AED"
        />
        <StatCard
          title="Models Ready / Active"
          value={stats.activeModels}
          icon={<Cpu className="w-5 h-5" />}
          subtitle="Real-time detection"
          accentColor="#059669"
        />
      </div>

      {/* ── 5. EXERCISE CONTEXT VIEW (When Specific Exercise is Selected) ── */}
      {activeSelectedExercise && (
        <div className="bg-gradient-to-r from-red-50/70 via-white to-zinc-50 border border-[#8B0000]/20 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200/80 flex-shrink-0 shadow-xs">
              <img
                src={
                  (activeSelectedExercise.name.toLowerCase().includes('squat') && activeSelectedExercise.imageUrl?.includes('exercise_bodyweight_squats_1794267319335'))
                    ? DEFAULT_EXERCISE_IMAGES['bodyweight_squats']
                    : (activeSelectedExercise.imageUrl || getExerciseImageUrl(activeSelectedExercise))
                }
                alt={activeSelectedExercise.name}
                className="w-full h-full object-cover"
                onError={(ev) => {
                  (ev.target as HTMLImageElement).src = activeSelectedExercise.name.toLowerCase().includes('squat')
                    ? 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80'
                    : 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-bold text-zinc-900">{activeSelectedExercise.name}</h3>
                {(() => {
                  const bannerAi = activeSelectedExercise.aiStatus === 'Untrained' ? 'No Model' : activeSelectedExercise.aiStatus || 'Active';
                  return (
                    <span
                      className={cn(
                        'text-xs px-2.5 py-0.5 rounded-full border font-semibold flex items-center gap-1',
                        bannerAi === 'Active'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : bannerAi === 'Training'
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : bannerAi === 'Failed'
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : 'bg-zinc-100 border-zinc-200 text-zinc-600'
                      )}
                    >
                      <CheckCircle
                        className={cn(
                          'w-3 h-3',
                          bannerAi === 'Active'
                            ? 'text-emerald-600'
                            : bannerAi === 'Training'
                              ? 'text-amber-600'
                              : bannerAi === 'Failed'
                                ? 'text-rose-600'
                                : 'text-zinc-500'
                        )}
                      />{' '}
                      AI Model: {bannerAi}
                    </span>
                  );
                })()}
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-600 font-medium">
                  {activeSelectedExercise.category}
                </span>
                {activeSelectedExercise.targetMuscle && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-600 font-medium">
                    {activeSelectedExercise.targetMuscle}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Showing datasets and labeled training videos for <strong>{activeSelectedExercise.name}</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end md:self-auto">
            <button
              onClick={() => setSelectedExerciseId('all')}
              className="px-3.5 py-2 text-xs font-semibold text-zinc-600 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 cursor-pointer shadow-xs"
            >
              View All Exercises
            </button>
            <button
              onClick={() => handleOpenUpload(String(activeSelectedExercise.id))}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Upload Dataset
            </button>
          </div>
        </div>
      )}

      {/* ── 2. SEARCH AND FILTERS BAR ── */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Primary Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search datasets or exercises..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000] focus:ring-1 focus:ring-[#8B0000]/20 transition-all"
            />
          </div>

          {/* Searchable Exercise Selector Combobox */}
          <div className="relative w-full sm:w-72" ref={comboboxRef}>
            <button
              type="button"
              onClick={() => setIsComboboxOpen(!isComboboxOpen)}
              className={cn(
                'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm transition-all cursor-pointer font-medium shadow-xs text-left',
                selectedExerciseId !== 'all'
                  ? 'bg-[#8B0000]/5 border-[#8B0000]/40 text-[#8B0000]'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100/70'
              )}
            >
              <div className="flex items-center gap-2 truncate">
                <FolderOpen className="w-4 h-4 flex-shrink-0 text-zinc-400" />
                <span className="truncate">
                  {activeSelectedExercise ? activeSelectedExercise.name : 'All Exercises'}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-zinc-400 flex-shrink-0 ml-2" />
            </button>

            {/* Combobox Dropdown Panel */}
            {isComboboxOpen && (
              <div className="absolute left-0 top-full mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-zinc-200 shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search or select an exercise..."
                    value={comboboxSearch}
                    onChange={(e) => setComboboxSearch(e.target.value)}
                    autoFocus
                    className="w-full pl-9 pr-3 py-2 text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#8B0000]"
                  />
                  {comboboxSearch && (
                    <button
                      onClick={() => setComboboxSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                  <button
                    onClick={() => {
                      setSelectedExerciseId('all');
                      setIsComboboxOpen(false);
                      setComboboxSearch('');
                    }}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer',
                      selectedExerciseId === 'all'
                        ? 'bg-[#8B0000] text-white'
                        : 'text-zinc-700 hover:bg-zinc-100'
                    )}
                  >
                    <span>All Exercises ({exercises.length})</span>
                    {selectedExerciseId === 'all' && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>

                  {filteredExercisesList.map((ex) => {
                    const exSlug = getExerciseSlug(ex.name);
                    const isSelected =
                      String(selectedExerciseId) === String(ex.id) ||
                      selectedExerciseId === exSlug ||
                      (activeSelectedExercise && normalizeExerciseKey(activeSelectedExercise.name) === normalizeExerciseKey(ex.name));
                    return (
                      <button
                        key={`${ex.id}-${ex.name}`}
                        onClick={() => {
                          setSelectedExerciseId(exSlug || String(ex.id));
                          setIsComboboxOpen(false);
                          setComboboxSearch('');
                        }}
                        className={cn(
                          'w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer gap-2.5',
                          isSelected ? 'bg-[#8B0000] text-white' : 'text-zinc-700 hover:bg-zinc-100'
                        )}
                      >
                        <div className="flex items-center gap-2.5 truncate flex-1">
                          <div className="w-7 h-7 rounded-lg overflow-hidden bg-zinc-200/80 flex-shrink-0 border border-black/5">
                            <img
                              src={
                                (ex.name.toLowerCase().includes('squat') && ex.imageUrl?.includes('exercise_bodyweight_squats_1794267319335'))
                                  ? DEFAULT_EXERCISE_IMAGES['bodyweight_squats']
                                  : (ex.imageUrl || getExerciseImageUrl(ex))
                              }
                              alt={ex.name}
                              className="w-full h-full object-cover"
                              onError={(ev) => {
                                (ev.target as HTMLImageElement).src = ex.name.toLowerCase().includes('squat')
                                  ? 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80'
                                  : 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';
                              }}
                            />
                          </div>
                          <div className="truncate pr-2">
                            <p className="font-semibold truncate">{ex.name}</p>
                            <p className={cn('text-[11px] opacity-75', isSelected ? 'text-white' : 'text-zinc-400')}>
                              {ex.category} {ex.targetMuscle ? `• ${ex.targetMuscle}` : ''}
                            </p>
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-white flex-shrink-0" />}
                      </button>
                    );
                  })}

                  {filteredExercisesList.length === 0 && (
                    <div className="text-center py-6 text-xs text-zinc-400">
                      No exercise found matching "{comboboxSearch}"
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Filters Popover Trigger Button */}
          <div className="relative" ref={filterRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer shadow-xs',
                isFilterOpen || popoverActiveFilterCount > 0
                  ? 'bg-[#8B0000]/5 border-[#8B0000]/40 text-[#8B0000]'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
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
              <div className="absolute right-0 top-full mt-2 w-80 sm:w-88 bg-white rounded-2xl border border-zinc-200 shadow-xl p-5 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#8B0000]" />
                    <h4 className="text-sm font-bold text-zinc-900">Filter Datasets</h4>
                  </div>
                  {popoverActiveFilterCount > 0 && (
                    <button
                      onClick={() => {
                        setCategoryFilter('All');
                        setAiModelStatusFilter('All');
                      }}
                      className="text-xs font-semibold text-[#8B0000] hover:underline cursor-pointer flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                </div>

                <div className="space-y-4 py-4">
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

                  {/* AI Model Status Filter */}
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">AI Model Status</label>
                    <select
                      value={aiModelStatusFilter}
                      onChange={(e) => setAiModelStatusFilter(e.target.value)}
                      className="w-full text-xs border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-800 px-3 py-2 focus:outline-none focus:border-[#8B0000]"
                    >
                      <option value="All">All AI Model Statuses</option>
                      <option value="Active">Active Model</option>
                      <option value="Training">Training</option>
                      <option value="No Model">No Model</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className="text-xs text-zinc-400">
                    {filteredDatasets.length} matching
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

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-sm border border-zinc-200 rounded-xl bg-zinc-50 text-zinc-700 pl-3 pr-8 py-2.5 focus:outline-none focus:border-[#8B0000] transition-all cursor-pointer font-medium appearance-none shadow-xs"
              >
                <option value="newest">Sort: Newest</option>
                <option value="oldest">Sort: Oldest</option>
                <option value="name">Sort: Exercise Name (A-Z)</option>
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

            {selectedExerciseId !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[#8B0000] text-xs font-semibold">
                Exercise: {
                  activeSelectedExercise?.name ||
                  getCanonicalExerciseName(selectedExerciseId)
                }
                <button
                  onClick={() => setSelectedExerciseId('all')}
                  className="hover:text-red-800 p-0.5 rounded cursor-pointer"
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

            {aiModelStatusFilter !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-medium">
                AI Model: {aiModelStatusFilter}
                <button
                  onClick={() => setAiModelStatusFilter('All')}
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

      {/* ── 4. DATASET GALLERY (Grid Layout) ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-zinc-400 gap-3 bg-white rounded-2xl border border-zinc-100 shadow-sm">
          <RefreshCw className="w-8 h-8 animate-spin text-[#8B0000]" />
          <p className="text-sm font-medium text-zinc-600">Loading AI training datasets...</p>
        </div>
      ) : filteredDatasets.length === 0 ? (
        /* ── 7. EMPTY STATE ── */
        <div className="bg-white rounded-2xl border border-dashed border-zinc-200 p-16 text-center shadow-sm">
          <Database className="w-14 h-14 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-zinc-800 mb-1">No datasets found</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto mb-5">
            {hasAnyActiveFilters
              ? 'No dataset matches your active search or filter criteria. Try clearing filters.'
              : 'Upload a training dataset to start training the AI model.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            {hasAnyActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-xs"
              >
                Clear Filters
              </button>
            )}
            <button
              onClick={() => handleOpenUpload(selectedExerciseId !== 'all' ? selectedExerciseId : undefined)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#8B0000] text-white text-xs font-semibold rounded-xl hover:bg-[#720000] transition-all cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" /> Upload Dataset
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {paginatedDatasets.map((ds) => {
            const hasSamples = ds.samples && ds.samples.length > 0;
            return (
              <div
                key={ds.id}
                className="group bg-white rounded-2xl border border-zinc-200/90 shadow-sm hover:shadow-md hover:border-zinc-300 transition-all flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Card Header & Media preview */}
                  <div className="relative aspect-video bg-zinc-900 overflow-hidden flex items-center justify-center border-b border-zinc-100 cursor-pointer" onClick={() => { setActiveClipIndex(0); setViewingDataset(ds); }}>
                    {hasSamples && ds.samples![0]?.url ? (
                      <video
                        src={ds.samples![0].url}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loop
                        muted
                        playsInline
                        preload="metadata"
                        onMouseEnter={(e) => {
                          const p = e.currentTarget.play();
                          if (p !== undefined) {
                            p.catch(() => { });
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.pause();
                          e.currentTarget.currentTime = 0;
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 text-zinc-400 p-4">
                        <FileVideo className="w-12 h-12 mb-2 text-zinc-500 group-hover:text-[#8B0000] transition-colors" />
                        <span className="text-xs font-semibold text-zinc-300">{ds.videoCount} Training Videos</span>
                      </div>
                    )}

                    {/* Top Overlay Badges */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap max-w-[70%]">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-white border border-white/20">
                        {ds.category}
                      </span>
                      {isReferenceVideo(ds) && (
                        <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500 text-white border border-amber-300 shadow-sm flex items-center gap-1">
                          <Star className="w-3 h-3 fill-white" /> Mobile Reference
                        </span>
                      )}
                    </div>

                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <span
                        className={cn(
                          'text-[11px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-md border shadow-xs',
                          hasSamples && ds.samples![0]?.label === 'Form Violation'
                            ? 'bg-rose-500/90 text-white border-rose-400'
                            : 'bg-emerald-500/90 text-white border-emerald-400'
                        )}
                      >
                        {hasSamples && ds.samples![0]?.label ? ds.samples![0].label : 'Good Form'}
                      </span>
                    </div>

                    {/* Hover Play icon indicator */}
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors flex items-center justify-center pointer-events-none">
                      <PlayCircle className="w-10 h-10 text-white/70 group-hover:opacity-0 transition-opacity" />
                    </div>

                    {/* Quick Download Button on Hover */}
                    {hasSamples && ds.samples![0]?.url && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadVideo(
                            ds.samples![0].url,
                            `${ds.exerciseName || 'video'}_${ds.name || ds.id}`
                          );
                        }}
                        disabled={downloadingUrl === ds.samples![0].url}
                        className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/75 hover:bg-black text-white border border-white/25 text-xs font-semibold opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm hover:scale-105 disabled:opacity-50"
                        title="Download training video"
                      >
                        {downloadingUrl === ds.samples![0].url ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Download</span>
                      </button>
                    )}
                  </div>

                  {/* Content Info */}
                  <div className="p-4 space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-zinc-900 text-sm truncate group-hover:text-[#8B0000] transition-colors">
                          {ds.exerciseName}
                        </h4>
                        <span className="text-xs text-zinc-400 flex-shrink-0 font-medium">
                          {ds.uploadDate.split('T')[0]}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-zinc-600 truncate mt-0.5">{ds.name}</p>
                    </div>

                    {ds.description && (
                      <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                        {ds.description}
                      </p>
                    )}

                    {/* Meta Row */}
                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-zinc-600 font-medium">
                        <Video className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{hasSamples && ds.samples![0]?.label ? ds.samples![0].label : '1 Training Video'}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        {(() => {
                          const displayAi = (ds.aiModelStatus as string) === 'Untrained' ? 'No Model' : ds.aiModelStatus;
                          return (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[11px]',
                                displayAi === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : displayAi === 'Training'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : displayAi === 'Failed'
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                              )}
                            >
                              <span
                                className={cn(
                                  'w-1.5 h-1.5 rounded-full',
                                  displayAi === 'Active'
                                    ? 'bg-emerald-500'
                                    : displayAi === 'Training'
                                      ? 'bg-amber-500 animate-pulse'
                                      : displayAi === 'Failed'
                                        ? 'bg-rose-500'
                                        : 'bg-zinc-400'
                                )}
                              />
                              AI Model: {displayAi}
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-3 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => { setActiveClipIndex(0); setViewingDataset(ds); }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300 transition-all cursor-pointer shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5 text-zinc-500" /> View
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const sampleUrl = ds.samples?.[0]?.url;
                      if (sampleUrl) {
                        handleDownloadVideo(
                          sampleUrl,
                          `${ds.exerciseName || 'video'}_${ds.name || ds.id}`
                        );
                      }
                    }}
                    disabled={!ds.samples?.[0]?.url || downloadingUrl === ds.samples?.[0]?.url}
                    className="flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:text-[#8B0000] hover:border-zinc-300 hover:bg-zinc-100 transition-all cursor-pointer shadow-2xs disabled:opacity-40"
                    title="Download training video"
                  >
                    {downloadingUrl === ds.samples?.[0]?.url ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B0000]" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-zinc-500" />
                    )}
                    <span className="hidden sm:inline">Download</span>
                  </button>
                  <button
                    onClick={() => setDeletingDataset(ds)}
                    className="p-1.5 rounded-lg bg-white border border-zinc-200 text-zinc-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all cursor-pointer shadow-2xs"
                    title="Delete dataset"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Mobile Reference Video Selector Button */}
                <div className="px-3 pb-3 pt-0 bg-zinc-50 border-t border-zinc-100/60">
                  {isReferenceVideo(ds) ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUnsetReferenceVideo(ds);
                      }}
                      disabled={isSettingReference === ds.id}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                      title="Click to remove from mobile app guide"
                    >
                      <Star className="w-3.5 h-3.5 fill-white" />
                      <span>{isSettingReference === ds.id ? 'Updating...' : 'Show on Mobile: Active Guide (Click to Unset)'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetReferenceVideo(ds);
                      }}
                      disabled={isSettingReference === ds.id}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-white hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 border border-zinc-200 text-xs font-bold text-zinc-700 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                      title="Display this video as the official reference guide on mobile"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                      <span>{isSettingReference === ds.id ? 'Saving...' : 'Show on Mobile: Set as Guide Video'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── 6. PAGINATION ── */}
      {filteredDatasets.length > 0 && (
        <nav
          aria-label="Datasets pagination"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-zinc-200 text-xs"
        >
          <p className="text-zinc-600 font-medium whitespace-nowrap text-center sm:text-left">
            Showing{' '}
            <strong className="font-semibold text-zinc-900 tabular-nums">
              {(safeCurrentPage - 1) * DATASETS_PER_PAGE + 1}–
              {Math.min(safeCurrentPage * DATASETS_PER_PAGE, filteredDatasets.length)}
            </strong>{' '}
            of <strong className="font-semibold text-zinc-900 tabular-nums">{filteredDatasets.length}</strong>{' '}
            {filteredDatasets.length === 1 ? 'dataset' : 'datasets'}
          </p>

          {totalPages > 1 && (
            <div className="flex sm:inline-flex items-center justify-between sm:justify-start gap-1 bg-white border border-zinc-200 rounded-xl p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage === 1}
                aria-label="Previous page"
                className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 disabled:text-zinc-400 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000] focus-visible:ring-offset-1"
              >
                <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>

              <span className="sm:hidden text-xs font-medium text-zinc-600 px-2 tabular-nums">
                Page <strong className="font-semibold text-zinc-900">{safeCurrentPage}</strong> of{' '}
                <strong className="font-semibold text-zinc-900">{totalPages}</strong>
              </span>

              <div className="hidden sm:flex items-center gap-1">
                {paginationItems.map((item) =>
                  typeof item === 'number' ? (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      aria-label={`Page ${item}`}
                      aria-current={safeCurrentPage === item ? 'page' : undefined}
                      className={cn(
                        'min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000] focus-visible:ring-offset-1',
                        safeCurrentPage === item
                          ? 'bg-[#8B0000] text-white shadow-xs'
                          : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900'
                      )}
                    >
                      {item}
                    </button>
                  ) : (
                    <span
                      key={item}
                      aria-hidden="true"
                      className="w-7 h-8 inline-flex items-center justify-center text-xs font-semibold text-zinc-500 select-none"
                    >
                      ...
                    </span>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage === totalPages}
                aria-label="Next page"
                className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 disabled:text-zinc-400 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B0000] focus-visible:ring-offset-1"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </nav>
      )}

      {/* ── UPLOAD DATASET MODAL ── */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-6 sm:p-7 pb-4 border-b border-zinc-100 flex-shrink-0 bg-white">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-xl font-bold text-zinc-900">Upload Good Form Videos</h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle className="w-3 h-3 text-emerald-600" /> Standard Good Form
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  Upload benchmark execution videos to train real-time form detection checkpoints.
                </p>
              </div>
              <button
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-6 sm:p-7 space-y-4 overflow-y-auto flex-1">
                {/* Target Exercise Selection (Enhanced & Searchable) */}
                <div className="space-y-2.5" ref={uploadExRef}>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-zinc-800 tracking-wide uppercase flex items-center gap-1.5">
                      <Dumbbell className="w-3.5 h-3.5 text-[#8B0000]" />
                      Target Exercise <span className="text-[#8B0000]">*</span>
                    </label>
                    <span className="text-[11px] font-medium text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded-full border border-zinc-200/60">
                      {exercises.length} Exercises
                    </span>
                  </div>

                  {/* Selected Exercise Hero Preview Card (shown when selected and dropdown is closed) */}
                  {selectedUploadEx && !isUploadExDropdownOpen && (
                    <div className="group relative overflow-hidden bg-gradient-to-br from-zinc-50 via-white to-red-50/20 rounded-2xl border border-zinc-200/90 p-3.5 shadow-xs hover:border-[#8B0000]/40 transition-all">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#8B0000] to-[#600000] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                            <Dumbbell className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-sm text-zinc-900 truncate">
                              {selectedUploadEx.name}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span
                                className={cn(
                                  'text-[10px] px-2 py-0.5 rounded-md font-semibold tracking-wide uppercase',
                                  selectedUploadEx.category === 'Strength'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                                    : selectedUploadEx.category === 'Bodyweight'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                      : selectedUploadEx.category === 'Core'
                                        ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                        : 'bg-blue-50 text-blue-700 border border-blue-200/60'
                                )}
                              >
                                {selectedUploadEx.category}
                              </span>
                              {selectedUploadEx.targetMuscle && (
                                <span className="text-[11px] text-zinc-600 font-medium flex items-center gap-1">
                                  <Target className="w-3 h-3 text-zinc-400" />
                                  {selectedUploadEx.targetMuscle}
                                </span>
                              )}
                              {selectedUploadEx.equipment && (
                                <span className="text-[11px] text-zinc-400 font-medium">
                                  • {selectedUploadEx.equipment}
                                </span>
                              )}
                              {selectedUploadEx.aiStatus && (
                                <span
                                  className={cn(
                                    'text-[10px] px-2 py-0.5 rounded-full font-semibold ml-1',
                                    selectedUploadEx.aiStatus === 'Active'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                      : selectedUploadEx.aiStatus === 'Training'
                                        ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                        : 'bg-zinc-100 text-zinc-500'
                                  )}
                                >
                                  ● {selectedUploadEx.aiStatus}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsUploadExDropdownOpen(true);
                              setTimeout(() => uploadInputRef.current?.focus(), 50);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-[#8B0000] hover:text-white text-zinc-700 text-xs font-bold transition-all cursor-pointer shadow-2xs group-hover:bg-[#8B0000] group-hover:text-white"
                          >
                            <Search className="w-3.5 h-3.5" />
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadExerciseId('');
                              setUploadExerciseSearch('');
                              setIsUploadExDropdownOpen(true);
                              setTimeout(() => uploadInputRef.current?.focus(), 50);
                            }}
                            title="Clear selected exercise"
                            className="p-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Search Input Box */}
                  <div className={cn('relative', selectedUploadEx && !isUploadExDropdownOpen && 'hidden')}>
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors" />
                      <input
                        ref={uploadInputRef}
                        type="text"
                        placeholder="Type to search & select exercise (e.g. Squats, Push-Up, Bicep Curl)..."
                        value={uploadExerciseSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUploadExerciseSearch(val);
                          setIsUploadExDropdownOpen(true);
                          const match = exercises.find(
                            (ex) => ex.name.toLowerCase() === val.trim().toLowerCase()
                          );
                          if (match) {
                            setUploadExerciseId(String(match.id));
                          } else if (uploadExerciseId && selectedUploadEx?.name !== val) {
                            setUploadExerciseId('');
                          }
                        }}
                        onFocus={() => setIsUploadExDropdownOpen(true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (filteredUploadExercises.length > 0) {
                              const first = filteredUploadExercises[0];
                              setUploadExerciseId(String(first.id));
                              setUploadExerciseSearch(first.name);
                              setIsUploadExDropdownOpen(false);
                            }
                          } else if (e.key === 'Escape') {
                            setIsUploadExDropdownOpen(false);
                          }
                        }}
                        className={cn(
                          'w-full text-sm border rounded-2xl bg-zinc-50/90 text-zinc-900 pl-10 pr-24 py-3 font-medium transition-all focus:outline-none shadow-2xs',
                          isUploadExDropdownOpen
                            ? 'border-[#8B0000] ring-4 ring-[#8B0000]/10 bg-white shadow-md'
                            : uploadExerciseId
                              ? 'border-emerald-300 bg-emerald-50/20'
                              : 'border-zinc-200 hover:border-zinc-300'
                        )}
                      />

                      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                        {uploadExerciseSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadExerciseSearch('');
                              setUploadExerciseId('');
                              setIsUploadExDropdownOpen(true);
                              uploadInputRef.current?.focus();
                            }}
                            title="Clear search"
                            className="p-1 rounded-full text-zinc-400 hover:text-zinc-600 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <span className="text-[10px] font-semibold text-zinc-400 bg-zinc-200/60 px-2 py-0.5 rounded-md">
                          {filteredUploadExercises.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsUploadExDropdownOpen(!isUploadExDropdownOpen)}
                          title="Toggle exercise list"
                          className="p-1 rounded-full text-zinc-400 hover:text-zinc-600 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                        >
                          <ChevronDown
                            className={cn(
                              'w-4 h-4 transition-transform duration-200',
                              isUploadExDropdownOpen && 'rotate-180 text-[#8B0000]'
                            )}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Enhanced Dropdown Search Menu */}
                    {isUploadExDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full mt-2 bg-white/95 backdrop-blur-md rounded-2xl border border-zinc-200 shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                        {/* Category Filter Tabs */}
                        <div className="flex items-center gap-1.5 pb-2.5 mb-2 border-b border-zinc-100 overflow-x-auto no-scrollbar">
                          {['All', 'Strength', 'Bodyweight', 'Core', 'Cardio'].map((cat) => {
                            const isCatActive = uploadCategoryFilter === cat;
                            const count = uploadCategoryCounts[cat] || 0;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setUploadCategoryFilter(cat)}
                                className={cn(
                                  'px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5',
                                  isCatActive
                                    ? 'bg-[#8B0000] text-white shadow-2xs'
                                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                                )}
                              >
                                {cat}
                                <span
                                  className={cn(
                                    'text-[10px] px-1.5 py-0.2 rounded-full font-bold',
                                    isCatActive ? 'bg-white/20 text-white' : 'bg-zinc-200 text-zinc-500'
                                  )}
                                >
                                  {count}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Exercise Items List */}
                        {filteredUploadExercises.length > 0 ? (
                          <div className="max-h-60 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                            {filteredUploadExercises.map((ex) => {
                              const exSlug = getExerciseSlug(ex.name);
                              const isSelected = String(ex.id) === String(uploadExerciseId) || uploadExerciseId === exSlug;
                              return (
                                <button
                                  key={`${ex.id}-${ex.name}`}
                                  type="button"
                                  onClick={() => {
                                    setUploadExerciseId(exSlug || String(ex.id));
                                    setUploadExerciseSearch(ex.name);
                                    setIsUploadExDropdownOpen(false);
                                  }}
                                  className={cn(
                                    'w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer group',
                                    isSelected
                                      ? 'bg-gradient-to-r from-[#8B0000] to-[#720000] text-white shadow-xs'
                                      : 'hover:bg-zinc-100/90 text-zinc-800'
                                  )}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={cn(
                                        'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold transition-colors',
                                        isSelected
                                          ? 'bg-white/20 text-white'
                                          : 'bg-zinc-100 text-zinc-600 group-hover:bg-red-50 group-hover:text-[#8B0000]'
                                      )}
                                    >
                                      <Dumbbell className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold truncate leading-tight">{ex.name}</p>
                                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                        <span
                                          className={cn(
                                            'text-[10px] px-1.5 py-0.2 rounded font-medium',
                                            isSelected
                                              ? 'bg-white/20 text-white'
                                              : 'bg-zinc-100 text-zinc-500 group-hover:bg-zinc-200'
                                          )}
                                        >
                                          {ex.category}
                                        </span>
                                        {ex.targetMuscle && (
                                          <span
                                            className={cn(
                                              'text-[10px]',
                                              isSelected ? 'text-white/80' : 'text-zinc-400'
                                            )}
                                          >
                                            • {ex.targetMuscle}
                                          </span>
                                        )}
                                        {ex.equipment && (
                                          <span
                                            className={cn(
                                              'text-[10px]',
                                              isSelected ? 'text-white/70' : 'text-zinc-400'
                                            )}
                                          >
                                            • {ex.equipment}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                    {ex.aiStatus && (
                                      <span
                                        className={cn(
                                          'text-[10px] px-2 py-0.5 rounded-full font-semibold',
                                          isSelected
                                            ? 'bg-white/20 text-white'
                                            : ex.aiStatus === 'Active'
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50'
                                              : ex.aiStatus === 'Training'
                                                ? 'bg-amber-50 text-amber-700 border border-amber-200/50'
                                                : 'bg-zinc-100 text-zinc-500'
                                        )}
                                      >
                                        {ex.aiStatus}
                                      </span>
                                    )}
                                    {isSelected && <Check className="w-4 h-4 text-white flex-shrink-0" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="py-8 text-center">
                            <Search className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                            <p className="text-xs font-bold text-zinc-700">
                              No exercises found matching "{uploadExerciseSearch}"
                            </p>
                            {uploadCategoryFilter !== 'All' && (
                              <p className="text-[11px] text-zinc-400 mt-0.5">
                                in category <strong className="text-zinc-600">{uploadCategoryFilter}</strong>
                              </p>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setUploadExerciseSearch('');
                                setUploadCategoryFilter('All');
                                uploadInputRef.current?.focus();
                              }}
                              className="mt-3 px-3 py-1.5 text-xs font-bold text-[#8B0000] bg-red-50 hover:bg-red-100 rounded-xl transition-colors cursor-pointer"
                            >
                              Reset Search & Filters
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Video File Dropzone */}
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Training Video Files <span className="text-[#8B0000]">*</span>
                  </label>
                  <div
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      'border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer',
                      selectedFiles.length > 0
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-zinc-200 hover:border-[#8B0000]/50 hover:bg-red-50/20 bg-zinc-50'
                    )}
                  >
                    <input
                      type="file"
                      multiple
                      accept="video/*"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                    />
                    {selectedFiles.length > 0 ? (
                      <div className="flex flex-col gap-2 max-h-56 overflow-y-auto w-full pr-1">
                        {selectedFiles.map((f, i) => (
                          <div key={i} className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-emerald-100 shadow-xs">
                            <FileVideo className="w-5 h-5 text-[#8B0000] flex-shrink-0" />
                            <div className="text-left overflow-hidden flex-1">
                              <p className="text-xs font-bold text-zinc-900 truncate">{f.name}</p>
                              <p className="text-[10px] text-zinc-500">{(f.size / (1024 * 1024)).toFixed(2)} MB</p>
                            </div>
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                              Good Form
                            </span>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFiles([]);
                          }}
                          className="text-xs font-semibold text-red-600 hover:underline mt-2 self-center cursor-pointer"
                        >
                          Clear All Selected Videos
                        </button>
                      </div>
                    ) : (
                      <div className="py-4">
                        <UploadCloud className="w-10 h-10 text-zinc-400 mx-auto mb-2" />
                        <p className="text-sm font-bold text-zinc-800">
                          Drag & drop good form training videos here, or click to browse
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">MP4, MOV, or WEBM up to 250MB</p>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-2 flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    Each video is registered automatically as its own Good Form training sample.
                  </p>
                </div>

                {/* Upload Progress Bar */}
                {isUploading && (
                  <div className="space-y-1.5 pt-2">
                    <div className="flex items-center justify-between text-xs text-zinc-600 font-semibold">
                      <span>Uploading and generating pose landmarks...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#8B0000] h-2 transition-all duration-300 rounded-full"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="p-6 sm:p-7 pt-3 pb-6 border-t border-zinc-100 flex items-center justify-end gap-3 flex-shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  disabled={isUploading}
                  className="px-5 py-2.5 text-sm font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading || selectedFiles.length === 0}
                  className="px-6 py-2.5 bg-[#8B0000] text-white text-sm font-bold rounded-xl hover:bg-[#720000] active:scale-[0.98] transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Uploading Video{selectedFiles.length > 1 ? 's' : ''}...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" /> Upload {selectedFiles.length > 0 ? `(${selectedFiles.length}) ` : ''}Video{selectedFiles.length > 1 ? 's' : ''}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── VIEW DATASET MODAL (Strictly 1 Video Per Modal) ── */}
      {
        viewingDataset && (() => {
          const samples = viewingDataset.samples || [];
          const totalClips = samples.length;
          const safeIdx = Math.min(Math.max(0, activeClipIndex), Math.max(0, totalClips - 1));
          const activeSample = samples[safeIdx] || {
            id: 's-active',
            url: '',
            label: 'Good Form',
            createdAt: viewingDataset.uploadDate.split('T')[0],
          };
          const isViolation = activeSample.label?.toLowerCase().includes('violation');

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
              <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
                {/* Modal Header */}
                <div className="flex items-start justify-between p-6 pb-4 border-b border-zinc-100 flex-shrink-0 bg-white">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-xl font-bold text-zinc-900">{viewingDataset.name}</h3>
                      <span
                        className={cn(
                          'text-xs px-2.5 py-0.5 rounded-full font-bold border',
                          isViolation
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        )}
                      >
                        {activeSample.label || 'Good Form'}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 font-semibold">
                        {viewingDataset.category}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Exercise: <strong className="text-zinc-800">{viewingDataset.exerciseName}</strong> •{' '}
                      Uploaded {viewingDataset.uploadDate.split('T')[0]}
                    </p>
                  </div>
                  <button
                    onClick={() => setViewingDataset(null)}
                    className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Single Video Player Section */}
                <div className="p-6 space-y-4 overflow-y-auto flex-1">
                  {activeSample.url ? (
                    <div className="bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-md flex flex-col">
                      <div className="relative aspect-video bg-black flex items-center justify-center">
                        <video
                          key={activeSample.url}
                          src={activeSample.url}
                          controls
                          playsInline
                          autoPlay
                          preload="metadata"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="p-3 bg-zinc-900 flex items-center justify-between text-xs text-white">
                        <span className="font-semibold flex items-center gap-1.5">
                          <CheckCircle
                            className={cn(
                              'w-3.5 h-3.5',
                              isViolation ? 'text-rose-400' : 'text-emerald-400'
                            )}
                          />
                          {activeSample.label}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-zinc-400">Captured on {activeSample.createdAt}</span>
                          <a
                            href={activeSample.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-rose-300 hover:text-white underline transition-colors"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Direct Video Link ↗
                          </a>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-zinc-50 rounded-2xl border border-zinc-200 p-8 text-center text-zinc-500">
                      <FileVideo className="w-10 h-10 text-zinc-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold">Video preview is currently unavailable.</p>
                    </div>
                  )}

                  {/* Clip Navigator if multiple clips exist in legacy item (strictly 1 clip displayed at a time) */}
                  {totalClips > 1 && (
                    <div className="flex items-center justify-between bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-2.5 text-xs">
                      <span className="text-zinc-600 font-medium">
                        Clip <strong className="text-zinc-900">{safeIdx + 1}</strong> of{' '}
                        <strong className="text-zinc-900">{totalClips}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveClipIndex((prev) => Math.max(0, prev - 1))}
                          disabled={safeIdx === 0}
                          className="px-3 py-1 bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 font-semibold cursor-pointer shadow-2xs"
                        >
                          Previous Clip
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveClipIndex((prev) => Math.min(totalClips - 1, prev + 1))
                          }
                          disabled={safeIdx >= totalClips - 1}
                          className="px-3 py-1 bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 font-semibold cursor-pointer shadow-2xs"
                        >
                          Next Clip
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Dataset / Clip Description */}
                  {viewingDataset.description && (
                    <div className="bg-zinc-50 rounded-2xl border border-zinc-200 p-4">
                      <h5 className="text-xs font-bold text-zinc-700 mb-1">Form & Training Notes</h5>
                      <p className="text-xs text-zinc-600 leading-relaxed">{viewingDataset.description}</p>
                    </div>
                  )}

                  {/* Metadata Row */}
                  <div className="bg-zinc-50 border border-zinc-100 rounded-xl p-3 text-xs">
                    <span className="text-zinc-400 block text-[11px] font-medium">AI Model Status</span>
                    <span className="font-bold text-zinc-800">
                      {(viewingDataset.aiModelStatus as string) === 'Untrained'
                        ? 'No Model'
                        : viewingDataset.aiModelStatus}
                    </span>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="p-6 pt-4 pb-6 border-t border-zinc-100 flex items-center justify-between flex-shrink-0 bg-white">
                  <div className="flex items-center gap-2">
                    {isReferenceVideo(viewingDataset) ? (
                      <button
                        onClick={() => handleUnsetReferenceVideo(viewingDataset)}
                        disabled={isSettingReference === viewingDataset.id}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs disabled:opacity-50"
                        title="Remove from mobile app guide"
                      >
                        <Star className="w-3.5 h-3.5 fill-white" />
                        {isSettingReference === viewingDataset.id ? 'Updating...' : 'Active Mobile Reference (Click to Unset)'}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleSetReferenceVideo(viewingDataset)}
                        disabled={isSettingReference === viewingDataset.id}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                        title="Display this video as the official reference guide on mobile"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-amber-600" />
                        {isSettingReference === viewingDataset.id ? 'Saving...' : 'Set as Mobile Reference Video'}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const dsToDelete = viewingDataset;
                        setViewingDataset(null);
                        setDeletingDataset(dsToDelete);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Delete Video
                    </button>
                  </div>
                  <button
                    onClick={() => setViewingDataset(null)}
                    className="px-5 py-2 bg-[#8B0000] text-white text-xs font-bold rounded-xl hover:bg-[#720000] transition-all cursor-pointer shadow-sm"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      }

      {/* ── DELETE CONFIRMATION MODAL ── */}
      {
        deletingDataset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-md w-full p-6 sm:p-8 space-y-4 overflow-hidden">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-zinc-900">Delete Training Dataset?</h3>
                <p className="text-xs text-zinc-500 mt-1">
                  Are you sure you want to delete <strong>"{deletingDataset.name}"</strong>? This will remove all associated video frames from training pipeline.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-3">
                <button
                  onClick={() => setDeletingDataset(null)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
};

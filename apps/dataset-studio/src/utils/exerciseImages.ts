/**
 * Exercise Images Utility
 * Provides curated default fitness photography, localStorage sync,
 * and resilient image upload handlers with Cloudinary and base64 fallbacks.
 */

export const DEFAULT_EXERCISE_IMAGES: Record<string, string> = {
  // Biceps & Arms
  dumbbell_bicep_curls:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  bicep_curls:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  barbell_bicep_curls:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  resistance_band_bicep_curls:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  tricep_extensions:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',

  // Shoulders & Chest
  dumbbell_lateral_raises:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  lateral_raises:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  dumbbell_shoulder_press:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  shoulder_press:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  bodyweight_push_ups:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  push_ups:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  bench_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  barbell_bench_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',

  // Back & Pull
  pull_up:
    'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=600&auto=format&fit=crop&q=80',
  pull_ups:
    'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=600&auto=format&fit=crop&q=80',
  barbell_deadlift:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  deadlift:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',

  // Legs & Glutes
  bodyweight_squats:
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
  squats:
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
  bodyweight_calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  bulgarian_split_squats:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  banded_glute_bridges:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',
  glute_bridges:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',

  // Core & Cardio
  hanging_leg_raises:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  leg_raises:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  kettlebell_russian_twists:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  russian_twists:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  plank:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  planks:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  mountain_climbers:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  burpees:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
};

export const FALLBACK_EXERCISE_IMAGE =
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80';

export const normalizeExerciseKey = (str: string | number = ''): string => {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/([^s])s$/, '$1');
};

export const getCanonicalExerciseSlug = (nameOrId: string | number = ''): string => {
  const norm = normalizeExerciseKey(nameOrId);
  if (norm.includes('bicepcurl')) return 'dumbbell_bicep_curls';
  if (norm.includes('lateralraise')) return 'dumbbell_lateral_raises';
  if (norm.includes('shoulderpress')) return 'dumbbell_shoulder_press';
  if (norm.includes('deadlift')) return 'barbell_deadlift';
  if (norm.includes('squat')) return 'bodyweight_squats';
  if (norm.includes('pushup')) return 'bodyweight_push_ups';
  if (norm.includes('calfraise')) return 'bodyweight_calf_raises';
  if (norm.includes('legraise')) return 'hanging_leg_raises';
  if (norm.includes('russiantwist')) return 'kettlebell_russian_twists';
  if (norm.includes('glutebridge')) return 'banded_glute_bridges';
  if (norm.includes('pullup')) return 'pull_up';
  if (norm.includes('benchpress')) return 'bench_press';
  if (norm.includes('plank')) return 'plank';
  if (norm.includes('mountainclimber')) return 'mountain_climbers';
  if (norm.includes('burpee')) return 'burpees';
  if (norm.includes('tricep')) return 'tricep_extensions';
  if (norm.includes('lunge')) return 'lunges';

  return String(nameOrId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
};

const STORAGE_KEY = 'fitsense_exercise_images';

export const getStoredExerciseImages = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveExerciseImage = (
  keyOrName: string | number,
  imageUrl: string
): void => {
  try {
    const images = getStoredExerciseImages();
    const str = String(keyOrName);
    const slug = getCanonicalExerciseSlug(str);
    const norm = normalizeExerciseKey(str);

    images[str] = imageUrl;
    if (slug) images[slug] = imageUrl;
    if (norm) images[norm] = imageUrl;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    window.dispatchEvent(new CustomEvent('fitsense_exercise_images_updated', { detail: { key: str, imageUrl } }));
  } catch (err) {
    console.error('Failed to save exercise image locally:', err);
  }
};

export const removeExerciseImage = (keyOrName: string | number): void => {
  try {
    const images = getStoredExerciseImages();
    const str = String(keyOrName);
    const slug = getCanonicalExerciseSlug(str);
    const norm = normalizeExerciseKey(str);

    delete images[str];
    if (slug) delete images[slug];
    if (norm) delete images[norm];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    window.dispatchEvent(new CustomEvent('fitsense_exercise_images_updated', { detail: { key: str, imageUrl: '' } }));
  } catch (err) {
    console.error('Failed to remove exercise image locally:', err);
  }
};

export const getExerciseImageUrl = (
  exercise: { id?: string | number; name?: string; imageUrl?: string } | string | number | null | undefined
): string => {
  if (!exercise) return FALLBACK_EXERCISE_IMAGE;

  // 1. Direct imageUrl property if already present
  if (typeof exercise === 'object' && exercise.imageUrl && exercise.imageUrl.trim()) {
    return exercise.imageUrl.trim();
  }

  const name = typeof exercise === 'object' ? exercise.name || String(exercise.id || '') : String(exercise);
  const idStr = typeof exercise === 'object' && exercise.id ? String(exercise.id) : '';

  // 2. Check localStorage custom user uploads
  const stored = getStoredExerciseImages();
  if (idStr && stored[idStr]) return stored[idStr];
  if (name && stored[name]) return stored[name];

  const norm = normalizeExerciseKey(name || idStr);
  if (norm && stored[norm]) return stored[norm];

  const slug = getCanonicalExerciseSlug(name || idStr);
  if (slug && stored[slug]) return stored[slug];

  // 3. Check curated default images map
  if (slug && DEFAULT_EXERCISE_IMAGES[slug]) {
    return DEFAULT_EXERCISE_IMAGES[slug];
  }

  for (const [key, url] of Object.entries(DEFAULT_EXERCISE_IMAGES)) {
    if (norm.includes(normalizeExerciseKey(key)) || normalizeExerciseKey(key).includes(norm)) {
      return url;
    }
  }

  // 4. Fallback high-quality gym photo
  return FALLBACK_EXERCISE_IMAGE;
};

/**
 * Converts a browser File object to a base64 Data URL
 */
export const fileToDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

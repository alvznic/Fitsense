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
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  resistance_band_bicep_curls:
    'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=600&auto=format&fit=crop&q=80',
  dumbbell_hammer_curls:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  hammer_curls:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  dumbbell_skull_crushers:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  skull_crushers:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  dumbbell_tricep_extensions:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  kettlebell_tricep_extensions:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  tricep_extensions:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  bodyweight_triceps_dips:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  triceps_dips:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',

  // Shoulders & Chest
  dumbbell_lateral_raises:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  lateral_raises:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  resistance_band_lateral_raises:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  dumbbell_shoulder_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  resistance_band_shoulder_press:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  shoulder_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  barbell_overhead_press:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  kettlebell_overhead_press:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  bodyweight_push_ups:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  push_ups:
    'https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=600&auto=format&fit=crop&q=80',
  bodyweight_pike_push_ups:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  pike_push_ups:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  barbell_bench_press:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  bench_press:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  dumbbell_bench_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  incline_barbell_bench_press:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  incline_dumbbell_press:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  decline_barbell_bench_press:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  decline_dumbbell_press:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',

  // Back & Pull
  pull_up_bar_pull_ups:
    'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=600&auto=format&fit=crop&q=80',
  pull_up:
    'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=600&auto=format&fit=crop&q=80',
  pull_ups:
    'https://images.unsplash.com/photo-1597452485669-2c7bb5fef90d?w=600&auto=format&fit=crop&q=80',
  barbell_deadlift:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  deadlift:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  barbell_romanian_deadlift:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600&auto=format&fit=crop&q=80',
  dumbbell_romanian_deadlifts:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  dumbbell_romanian_deadlift:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  kettlebell_romanian_deadlift:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  barbell_bent_over_row:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  dumbbell_rows:
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600&auto=format&fit=crop&q=80',
  kettlebell_rows:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  banded_face_pulls:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',
  banded_pull_aparts:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',

  // Legs & Glutes
  bodyweight_squats:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  squats:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  barbell_back_squat:
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600&auto=format&fit=crop&q=80',
  dumbbell_goblet_squats:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  goblet_squats_dumbbell:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  goblet_squats:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  goblet_squats_kettlebell:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  dumbbell_bulgarian_split_squats:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  bodyweight_bulgarian_split_squats:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  kettlebell_bulgarian_split_squats:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  bulgarian_split_squats:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  bodyweight_calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  dumbbell_calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  kettlebell_calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  calf_raises:
    'https://images.unsplash.com/photo-1508215885820-4523e431397b?w=600&auto=format&fit=crop&q=80',
  bodyweight_forward_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  forward_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  dumbbell_forward_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  dumbbell_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  kettlebell_forward_lunges:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  kettlebell_lunges:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  bodyweight_reverse_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  dumbbell_reverse_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  kettlebell_reverse_lunges:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  bodyweight_walking_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  dumbbell_walking_lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  kettlebell_walking_lunges:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  lunges:
    'https://images.unsplash.com/photo-1434608519344-49d77a699e1d?w=600&auto=format&fit=crop&q=80',
  banded_glute_bridges:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',
  glute_bridges:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',
  banded_lateral_walks:
    'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=600&auto=format&fit=crop&q=80',

  // Core & Cardio
  pull_up_bar_hanging_leg_raises:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  hanging_leg_raises:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  leg_raises:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  bodyweight_bicycle_crunches:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  bicycle_crunches:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  bodyweight_crunches:
    'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&auto=format&fit=crop&q=80',
  bodyweight_hollow_body_hold:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  bodyweight_superman:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  kettlebell_russian_twists:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  russian_twists:
    'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80',
  kettlebell_swings:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  dumbbell_pullover:
    'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80',
  bodyweight_plank:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  plank:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  planks:
    'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  bodyweight_mountain_climbers:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  mountain_climbers:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  bodyweight_burpees:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  burpees:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  bodyweight_high_knees:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  high_knees:
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
  bodyweight_jumping_jacks:
    'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?w=600&auto=format&fit=crop&q=80',
  jumping_jacks:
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
  if (!norm) return '';

  // Bicep curls: specific equipment variants evaluated before generic names
  if (norm.includes('barbellbicepcurl') || norm.includes('barbellcurl') || (norm.includes('bicepcurl') && norm.includes('barbell'))) return 'barbell_bicep_curls';
  if (norm.includes('resistancebandbicepcurl') || norm.includes('bandbicepcurl') || (norm.includes('bicepcurl') && (norm.includes('resistanceband') || norm.includes('band')))) return 'resistance_band_bicep_curls';
  if (norm.includes('dumbbellbicepcurl') || norm.includes('dbbicepcurl')) return 'dumbbell_bicep_curls';
  if (norm === 'bicepcurl' || norm === 'bicepcurls') return 'dumbbell_bicep_curls';

  // Lateral raises: specific equipment variants evaluated before generic names
  if (
    norm.includes('resistancebandlateralraise') ||
    norm.includes('bandlateralraise') ||
    (norm.includes('lateralraise') && (norm.includes('resistanceband') || norm.includes('band')))
  ) return 'resistance_band_lateral_raises';
  if (norm.includes('dumbbelllateralraise') || norm.includes('dblateralraise')) return 'dumbbell_lateral_raises';
  if (norm === 'lateralraise' || norm === 'lateralraises') return 'dumbbell_lateral_raises';

  // Squats
  if (norm.includes('barbellbacksquat') || norm.includes('barbellsquat')) return 'barbell_back_squat';
  if (norm.includes('gobletsquatkettlebell') || (norm.includes('gobletsquat') && norm.includes('kettlebell'))) return 'goblet_squats_kettlebell';
  if (norm.includes('dumbbellgobletsquat') || norm.includes('gobletsquatdumbbell') || norm.includes('gobletsquat')) return 'dumbbell_goblet_squats';
  if (norm.includes('bodyweightbulgariansplitsquat')) return 'bodyweight_bulgarian_split_squats';
  if (norm.includes('kettlebellbulgariansplitsquat')) return 'kettlebell_bulgarian_split_squats';
  if (norm.includes('bulgariansplitsquat') || norm.includes('splitsquat')) return 'dumbbell_bulgarian_split_squats';
  if (norm.includes('bodyweightsquat') || norm === 'squat' || norm === 'squats') return 'bodyweight_squats';

  // Deadlifts
  if (norm.includes('dumbbellromaniandeadlift') || norm.includes('dumbbellrdl')) return 'dumbbell_romanian_deadlifts';
  if (norm.includes('kettlebellromaniandeadlift') || norm.includes('kettlebellrdl')) return 'kettlebell_romanian_deadlift';
  if (norm.includes('barbellromaniandeadlift') || norm.includes('barbellrdl') || norm === 'romaniandeadlift' || norm === 'romaniandeadlifts') return 'barbell_romanian_deadlift';
  if (norm.includes('barbelldeadlift') || norm === 'deadlift' || norm === 'deadlifts') return 'barbell_deadlift';

  // Bench Press & Horizontal Press
  if (norm.includes('inclinebarbellbenchpress')) return 'incline_barbell_bench_press';
  if (norm.includes('declinebarbellbenchpress')) return 'decline_barbell_bench_press';
  if (norm.includes('inclinedumbbellpress')) return 'incline_dumbbell_press';
  if (norm.includes('declinedumbbellpress')) return 'decline_dumbbell_press';
  if (norm.includes('dumbbellbenchpress')) return 'dumbbell_bench_press';
  if (norm.includes('barbellbenchpress') || norm === 'benchpress' || norm === 'benchpresses') return 'barbell_bench_press';

  // Shoulder / Overhead Press
  if (norm.includes('barbelloverheadpress')) return 'barbell_overhead_press';
  if (norm.includes('kettlebelloverheadpress')) return 'kettlebell_overhead_press';
  if (
    norm.includes('resistancebandshoulderpress') ||
    norm.includes('bandshoulderpress') ||
    ((norm.includes('shoulderpress') || norm.includes('overheadpress')) && (norm.includes('resistanceband') || norm.includes('band')))
  ) return 'resistance_band_shoulder_press';
  if (norm.includes('dumbbellshoulderpress') || norm.includes('dbshoulderpress')) return 'dumbbell_shoulder_press';
  if (norm === 'shoulderpress' || norm === 'shoulderpres' || norm === 'overheadpress') return 'dumbbell_shoulder_press';

  // Push-Ups
  if (norm.includes('pikepushup') || norm.includes('pikepushups')) return 'bodyweight_pike_push_ups';
  if (norm.includes('bodyweightpushup') || norm === 'pushup' || norm === 'pushups') return 'bodyweight_push_ups';

  // Lunges
  if (norm.includes('dumbbellreverselunge')) return 'dumbbell_reverse_lunges';
  if (norm.includes('kettlebellreverselunge')) return 'kettlebell_reverse_lunges';
  if (norm.includes('reverselunge')) return 'bodyweight_reverse_lunges';
  if (norm.includes('dumbbellwalkinglunge')) return 'dumbbell_walking_lunges';
  if (norm.includes('kettlebellwalkinglunge')) return 'kettlebell_walking_lunges';
  if (norm.includes('walkinglunge')) return 'bodyweight_walking_lunges';
  if (norm.includes('dumbbellforwardlunge') || norm.includes('dumbbelllunge') || norm.includes('dumbbelllunges')) return 'dumbbell_forward_lunges';
  if (norm.includes('kettlebellforwardlunge') || norm.includes('kettlebelllunge') || norm.includes('kettlebelllunges')) return 'kettlebell_forward_lunges';
  if (norm.includes('forwardlunge') || norm === 'lunge' || norm === 'lunges') return 'bodyweight_forward_lunges';

  // Rows
  if (norm.includes('barbellbentoverrow') || norm.includes('barbellrow')) return 'barbell_bent_over_row';
  if (norm.includes('dumbbellrow') || norm.includes('dumbbellrows')) return 'dumbbell_rows';
  if (norm.includes('kettlebellrow') || norm.includes('kettlebellrows')) return 'kettlebell_rows';

  // Resistance Band Specific
  if (norm.includes('bandedfacepull') || norm.includes('bandfacepull')) return 'banded_face_pulls';
  if (norm.includes('bandedglutebridge') || norm.includes('bandglutebridge') || norm === 'glutebridge' || norm === 'glutebridges') return 'banded_glute_bridges';
  if (norm.includes('bandedlateralwalk') || norm.includes('bandlateralwalk')) return 'banded_lateral_walks';
  if (norm.includes('bandedpullapart') || norm.includes('bandpullapart')) return 'banded_pull_aparts';

  // Core, Calves & Conditioning
  if (norm.includes('dumbbellcalfraise')) return 'dumbbell_calf_raises';
  if (norm.includes('kettlebellcalfraise')) return 'kettlebell_calf_raises';
  if (norm.includes('calfraise')) return 'bodyweight_calf_raises';
  if (norm.includes('legraise')) return 'pull_up_bar_hanging_leg_raises';
  if (norm.includes('bicyclecrunch')) return 'bodyweight_bicycle_crunches';
  if (norm.includes('hollowbody')) return 'bodyweight_hollow_body_hold';
  if (norm.includes('superman')) return 'bodyweight_superman';
  if (norm.includes('crunch')) return 'bodyweight_crunches';
  if (norm.includes('russiantwist')) return 'kettlebell_russian_twists';
  if (norm.includes('kettlebellswing')) return 'kettlebell_swings';
  if (norm.includes('dumbbellpullover')) return 'dumbbell_pullover';
  if (norm.includes('hammercurl')) return 'dumbbell_hammer_curls';
  if (norm.includes('skullcrusher')) return 'dumbbell_skull_crushers';
  if (norm.includes('kettlebelltricep')) return 'kettlebell_tricep_extensions';
  if (norm.includes('tricepextension') || norm.includes('tricep')) return 'dumbbell_tricep_extensions';
  if (norm.includes('legraise') || norm.includes('hangingleg')) return 'pull_up_bar_hanging_leg_raises';
  if (norm.includes('pullup')) return 'pull_up_bar_pull_ups';
  if (norm.includes('plank')) return 'bodyweight_plank';
  if (norm.includes('mountainclimber')) return 'bodyweight_mountain_climbers';
  if (norm.includes('burpee')) return 'bodyweight_burpees';
  if (norm.includes('highknee')) return 'bodyweight_high_knees';
  if (norm.includes('jumpingjack')) return 'bodyweight_jumping_jacks';
  if (norm.includes('tricepsdip') || norm.includes('tricepdip')) return 'bodyweight_triceps_dips';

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
    const str = String(keyOrName).trim();
    if (!str) return;

    const slug = getCanonicalExerciseSlug(str);
    const norm = normalizeExerciseKey(str);

    // Save strictly under the identifier, canonical slug, and exact normalized key
    images[str] = imageUrl;
    if (slug) images[slug] = imageUrl;
    if (norm) images[norm] = imageUrl;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    window.dispatchEvent(
      new CustomEvent('fitsense_exercise_images_updated', {
        detail: { key: str, slug, imageUrl },
      })
    );
  } catch (err) {
    console.error('Failed to save exercise image locally:', err);
  }
};

export const removeExerciseImage = (keyOrName: string | number): void => {
  try {
    const images = getStoredExerciseImages();
    const str = String(keyOrName).trim();
    if (!str) return;

    const slug = getCanonicalExerciseSlug(str);
    const norm = normalizeExerciseKey(str);

    delete images[str];
    if (slug) delete images[slug];
    if (norm) delete images[norm];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(images));
    window.dispatchEvent(
      new CustomEvent('fitsense_exercise_images_updated', {
        detail: { key: str, slug, imageUrl: '' },
      })
    );
  } catch (err) {
    console.error('Failed to remove exercise image locally:', err);
  }
};

export const getExerciseImageUrl = (
  exercise: { id?: string | number; name?: string; imageUrl?: string } | string | number | null | undefined
): string => {
  if (!exercise) return FALLBACK_EXERCISE_IMAGE;

  // 1. Direct imageUrl property if already present on exercise object
  if (typeof exercise === 'object' && exercise.imageUrl && exercise.imageUrl.trim()) {
    return exercise.imageUrl.trim();
  }

  const name = typeof exercise === 'object' ? exercise.name || String(exercise.id || '') : String(exercise);
  const idStr = typeof exercise === 'object' && exercise.id ? String(exercise.id) : '';

  // 2. Check localStorage custom user uploads with exact lookups (ID, name, normalized key, slug)
  const stored = getStoredExerciseImages();
  if (idStr && stored[idStr]) return stored[idStr];
  if (name && stored[name]) return stored[name];

  const norm = normalizeExerciseKey(name || idStr);
  if (norm && stored[norm]) return stored[norm];

  const slug = getCanonicalExerciseSlug(name || idStr);
  if (slug && stored[slug]) return stored[slug];

  // 3. Check curated default images map by exact slug or exact normalized key
  if (slug && DEFAULT_EXERCISE_IMAGES[slug]) {
    return DEFAULT_EXERCISE_IMAGES[slug];
  }

  if (norm && DEFAULT_EXERCISE_IMAGES[norm]) {
    return DEFAULT_EXERCISE_IMAGES[norm];
  }

  // Exact match against normalized default keys (never loose substring includes)
  for (const [key, url] of Object.entries(DEFAULT_EXERCISE_IMAGES)) {
    if (normalizeExerciseKey(key) === norm) {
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

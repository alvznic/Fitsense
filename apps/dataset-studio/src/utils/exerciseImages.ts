/**
 * Exercise Images Utility
 * Provides curated default fitness photography, localStorage sync,
 * and resilient image upload handlers with Cloudinary and base64 fallbacks.
 */

export const DEFAULT_EXERCISE_IMAGES: Record<string, string> = {
  banded_face_pulls: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794326244/fitsense_exercises/exercise_banded_face_pulls_1794326244055.webp',
  banded_glute_bridges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267722/fitsense_exercises/exercise_banded_glute_bridges_1794267722090.avif',
  banded_pull_aparts: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794327157/fitsense_exercises/exercise_banded_pull_aparts_1794327155930.jpg',
  banded_push_downs: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425583/fitsense_exercises/exercise_banded_push_downs_1792425582860.jpg',
  barbell_back_squat: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420776/fitsense_exercises/exercise_barbell_back_squat_1792420776011.webp',
  barbell_bench_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792376175/fitsense_exercises/exercise_barbell_bench_press_1792376175207.jpg',
  barbell_bent_over_row: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420740/fitsense_exercises/exercise_barbell_bent_over_row_1792420740645.jpg',
  barbell_bicep_curls: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425491/fitsense_exercises/exercise_barbell_bicep_curls_1792425491296.png',
  barbell_deadlift: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420824/fitsense_exercises/exercise_barbell_deadlift_1792420823660.webp',
  barbell_overhead_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993460/fitsense_exercises/exercise_barbell_overhead_press_1794993459616.jpg',
  barbell_romanian_deadlift: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993570/fitsense_exercises/exercise_barbell_romanian_deadlift_1794993568610.jpg',
  bicycle_crunches: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267687/fitsense_exercises/exercise_bicycle_crunches_1794267687457.avif',
  bodyweight_calf_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267976/fitsense_exercises/exercise_bodyweight_calf_raises_1794267976423.jpg',
  bodyweight_pike_push_ups: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794568610/fitsense_exercises/exercise_bodyweight_pike_push_ups_1794568609005.png',
  bodyweight_reverse_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993382/fitsense_exercises/exercise_bodyweight_reverse_lunges_1794993382574.jpg',
  bodyweight_squats: 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  squats: 'https://images.unsplash.com/photo-1566241142559-40e1dab266c6?w=600&auto=format&fit=crop&q=80',
  bodyweight_triceps_dips: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794992744/fitsense_exercises/exercise_bodyweight_triceps_dips_1794992743743.jpg',
  bulgarian_split_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267915/fitsense_exercises/exercise_bulgarian_split_squats_1794267914510.jpg',
  burpees: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420978/fitsense_exercises/exercise_burpees_1792420977880.jpg',
  cat_cow_mobility_stretch: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425628/fitsense_exercises/exercise_cat_cow_mobility_stretch_1792425627757.jpg',
  crunches: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420244/fitsense_exercises/exercise_crunches_1792420244399.jpg',
  decline_dumbbell_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422503/fitsense_exercises/exercise_decline_dumbbell_press_1792422503148.jpg',
  dips: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792419949/fitsense_exercises/exercise_dips_1792419948872.jpg',
  dumbbell_bench_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794568713/fitsense_exercises/exercise_dumbbell_bench_press_1794568712791.webp',
  dumbbell_bent_over_row: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425423/fitsense_exercises/exercise_dumbbell_bent_over_row_1792425423203.jpg',
  dumbbell_bicep_curls: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792376267/fitsense_exercises/exercise_dumbbell_bicep_curls_1792376267518.jpg',
  dumbbell_hammer_curls: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993532/fitsense_exercises/exercise_dumbbell_hammer_curls_1794993532313.jpg',
  dumbbell_lateral_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792376227/fitsense_exercises/exercise_dumbbell_lateral_raises_1792376226937.webp',
  dumbbell_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267868/fitsense_exercises/exercise_dumbbell_lunges_1794267867398.webp',
  dumbbell_pullover: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794992528/fitsense_exercises/exercise_dumbbell_pullover_1794992527126.jpg',
  dumbbell_reverse_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794994163/fitsense_exercises/exercise_dumbbell_reverse_lunges_1794994162932.webp',
  dumbbell_rows: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267351/fitsense_exercises/exercise_dumbbell_rows_1794267350998.avif',
  dumbbell_shoulder_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792376108/fitsense_exercises/exercise_dumbbell_shoulder_press_1792376108357.jpg',
  dumbbell_shrugs: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267495/fitsense_exercises/exercise_dumbbell_shrugs_1794267495579.jpg',
  dumbbell_skull_crushers: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993968/fitsense_exercises/exercise_dumbbell_skull_crushers_1794993968517.webp',
  dumbbell_tricep_extensions: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794992820/fitsense_exercises/exercise_dumbbell_tricep_extensions_1794992820559.jpg',
  flutter_kicks: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421744/fitsense_exercises/exercise_flutter_kicks_1792421743895.jpg',
  forward_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420194/fitsense_exercises/exercise_forward_lunges_1792420194067.avif',
  goblet_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422098/fitsense_exercises/exercise_goblet_squats_1792422098238.webp',
  goblet_squats_dumbbell: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422162/fitsense_exercises/exercise_goblet_squats_dumbbell_1792422161632.jpg',
  hamstring_hip_flexor_stretch_flow: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425719/fitsense_exercises/exercise_hamstring_hip_flexor_stretch_flow_1792425719781.jpg',
  hanging_leg_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794325558/fitsense_exercises/exercise_hanging_leg_raises_1794325557240.avif',
  high_knees: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421025/fitsense_exercises/exercise_high_knees_1792421025198.jpg',
  hollow_body_hold: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421699/fitsense_exercises/exercise_hollow_body_hold_1792421698736.jpg',
  incline_barbell_bench_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421058/fitsense_exercises/exercise_incline_barbell_bench_press_1792421058203.webp',
  incline_dumbbell_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792378240/fitsense_exercises/exercise_incline_dumbbell_press_1792378239770.webp',
  jumping_jacks: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422329/fitsense_exercises/exercise_jumping_jacks_1792422329657.jpg',
  kettlebell_calf_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794579063/fitsense_exercises/exercise_kettlebell_calf_raises_1794579061639.png',
  kettlebell_deadlift: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794571640/fitsense_exercises/exercise_kettlebell_deadlift_1794571639877.webp',
  kettlebell_forward_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993653/fitsense_exercises/exercise_kettlebell_forward_lunges_1794993653351.jpg',
  kettlebell_overhead_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794994143/fitsense_exercises/exercise_kettlebell_overhead_press_1794994142933.jpg',
  kettlebell_reverse_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794994183/fitsense_exercises/exercise_kettlebell_reverse_lunges_1794994183203.jpg',
  kettlebell_romanian_deadlift: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993483/fitsense_exercises/exercise_kettlebell_romanian_deadlift_1794993483093.jpg',
  kettlebell_rows: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993625/fitsense_exercises/exercise_kettlebell_rows_1794993624913.jpg',
  kettlebell_russian_twists: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267768/fitsense_exercises/exercise_kettlebell_russian_twists_1794267767413.avif',
  kettlebell_swings: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993427/fitsense_exercises/exercise_kettlebell_swings_1794993427088.jpg',
  kettlebell_tricep_extensions: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794994225/fitsense_exercises/exercise_kettlebell_tricep_extensions_1794994224850.jpg',
  mountain_climbers: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794325619/fitsense_exercises/exercise_mountain_climbers_1794325618986.avif',
  pike_push_ups: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792375999/fitsense_exercises/exercise_pike_push_ups_1792375998624.jpg',
  pull_up: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420852/fitsense_exercises/exercise_pull_up_1792420852243.jpg',
  resistance_band_bicep_curls: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794326042/fitsense_exercises/exercise_resistance_band_bicep_curls_1794326042023.webp',
  resistance_band_lateral_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422693/fitsense_exercises/exercise_resistance_band_lateral_raises_1792422693108.jpg',
  reverse_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420912/fitsense_exercises/exercise_reverse_lunges_1792420911832.jpg',
  reverse_lunges_alternating_legs: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421183/fitsense_exercises/exercise_reverse_lunges_alternating_legs_1792421183601.jpg',
  skull_crushers: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792425455/fitsense_exercises/exercise_skull_crushers_1792425454947.webp',
  superman: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422140/fitsense_exercises/exercise_superman_1792422140221.jpg',
  tricep_extensions: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794325764/fitsense_exercises/exercise_tricep_extensions_1794325764160.jpg',
  triceps_dips_using_a_sturdy_chair_bench: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421329/fitsense_exercises/exercise_triceps_dips_using_a_sturdy_chair_bench_1792421329052.jpg',
  walking_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792421348/fitsense_exercises/exercise_walking_lunges_1792421348371.avif',
  dumbbell_forward_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420194/fitsense_exercises/exercise_forward_lunges_1792420194067.avif',
  dumbbell_calf_raises: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794579063/fitsense_exercises/exercise_kettlebell_calf_raises_1794579061639.png',
  bodyweight_bicycle_crunches: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267687/fitsense_exercises/exercise_bicycle_crunches_1794267687457.avif',
  dumbbell_bulgarian_split_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267915/fitsense_exercises/exercise_bulgarian_split_squats_1794267914510.jpg',
  pull_up_bar_pull_ups: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420852/fitsense_exercises/exercise_pull_up_1792420852243.jpg',
  bodyweight_jumping_jacks: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422329/fitsense_exercises/exercise_jumping_jacks_1792422329657.jpg',
  bodyweight_plank: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267320/fitsense_exercises/exercise_bodyweight_squats_1794267319335.avif',
  plank: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267320/fitsense_exercises/exercise_bodyweight_squats_1794267319335.avif',
  bodyweight_mountain_climbers: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794325619/fitsense_exercises/exercise_mountain_climbers_1794325618986.avif',
  resistance_band_shoulder_press: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422693/fitsense_exercises/exercise_resistance_band_lateral_raises_1792422693108.jpg',
  bodyweight_bulgarian_split_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267915/fitsense_exercises/exercise_bulgarian_split_squats_1794267914510.jpg',
  dumbbell_deadlift: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794571640/fitsense_exercises/exercise_kettlebell_deadlift_1794571639877.webp',
  bodyweight_push_ups: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792375999/fitsense_exercises/exercise_pike_push_ups_1792375998624.jpg',
  goblet_squats_kettlebell: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422098/fitsense_exercises/exercise_goblet_squats_1792422098238.webp',
  bodyweight_forward_lunges: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420194/fitsense_exercises/exercise_forward_lunges_1792420194067.avif',
  bodyweight_crunches: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792420244/fitsense_exercises/exercise_crunches_1792420244399.jpg',
  dumbbell_romanian_deadlifts: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794993570/fitsense_exercises/exercise_barbell_romanian_deadlift_1794993568610.jpg',
  kettlebell_bulgarian_split_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1794267915/fitsense_exercises/exercise_bulgarian_split_squats_1794267914510.jpg',
  dumbbell_goblet_squats: 'https://res.cloudinary.com/sgqbcdfw/image/upload/v1792422098/fitsense_exercises/exercise_goblet_squats_1792422098238.webp',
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
    const parsed: Record<string, string> = raw ? JSON.parse(raw) : {};

    // Sanitize any accidentally corrupted plank image on bodyweight squats across all stored keys
    let modified = false;
    for (const k of Object.keys(parsed)) {
      const kNorm = normalizeExerciseKey(k);
      if (
        (kNorm.includes('squat') || k === '39') &&
        parsed[k] &&
        parsed[k].includes('exercise_bodyweight_squats_1794267319335')
      ) {
        parsed[k] = DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
        modified = true;
      }
    }
    if (modified) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } catch { }
    }
    return parsed;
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

  const name = typeof exercise === 'object' ? exercise.name || String(exercise.id || '') : String(exercise);
  const idStr = typeof exercise === 'object' && exercise.id ? String(exercise.id) : '';
  const norm = normalizeExerciseKey(name || idStr);
  const slug = getCanonicalExerciseSlug(name || idStr);
  const isSquat = norm.includes('squat') || slug.includes('squat') || idStr === '39';

  // 1. Direct imageUrl property if already present on exercise object
  if (typeof exercise === 'object' && exercise.imageUrl && exercise.imageUrl.trim()) {
    const rawUrl = exercise.imageUrl.trim();
    // Protect squats against accidental plank asset
    if (isSquat && rawUrl.includes('exercise_bodyweight_squats_1794267319335')) {
      return DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
    }
    return rawUrl;
  }

  // 2. Check localStorage custom user uploads with exact lookups (ID, name, normalized key, slug)
  const stored = getStoredExerciseImages();
  let candidate =
    (idStr && stored[idStr]) ||
    (name && stored[name]) ||
    (norm && stored[norm]) ||
    (slug && stored[slug]);

  if (candidate) {
    if (isSquat && candidate.includes('exercise_bodyweight_squats_1794267319335')) {
      return DEFAULT_EXERCISE_IMAGES['bodyweight_squats'];
    }
    return candidate;
  }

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

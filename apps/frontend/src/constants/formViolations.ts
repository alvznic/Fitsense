export interface ViolationSummaryItem {
  key: string;
  title: string;
  count: number;
  feedback: string;
}

interface TrainedViolationInfo {
  title: string;
  feedback: string;
}

export const NON_VIOLATION_LABELS = new Set([
  'good_form',
  'idling',
  'lazy_idling',
  'not_ready',
  'arms_hidden',
  'legs_hidden',
  'down',
  'up',
  'idle',
  'unknown',
  '',
]);

// Canonical violation metadata aligned with apps/ai-engine/app/services/exercises/*.py
export const TRAINED_VIOLATIONS_MAP: Record<string, TrainedViolationInfo> = {
  arms_too_high: {
    title: 'Arms Raised Too High',
    feedback: "Don't lift higher than your shoulders!",
  },
  bent_arms: {
    title: 'Bent/Flared Arms',
    feedback: 'Keep your arms mostly straight!',
  },
  swinging_body: {
    title: 'Body Swinging',
    feedback: 'Stop swinging your body!',
  },
  leaning_forward: {
    title: 'Torso Leaning Forward',
    feedback: "Stand up straight, don't lean forward!",
  },
  leaning_backward: {
    title: 'Torso Leaning Backward',
    feedback: "Keep your back straight, don't lean backward!",
  },
  incomplete_rep: {
    title: 'Incomplete Repetition',
    feedback: 'Complete the full range of motion on every rep!',
  },
  crouching: {
    title: 'Crouching Posture',
    feedback: "Stand up straight, don't crouch!",
  },
  elbows_flaring: {
    title: 'Elbows Flaring Forward/Out',
    feedback: 'Keep your elbows pinned to your sides!',
  },
  bad_posture: {
    title: 'Posture Breakdown',
    feedback: 'Stand straight! Keep your chest up!',
  },
  shoulder_shrugging: {
    title: 'Shoulders Shrugging',
    feedback: 'Keep your shoulders down and relaxed!',
  },
  incomplete_curl: {
    title: 'Incomplete Curl',
    feedback: 'Curl all the way up!',
  },
  incomplete_extension: {
    title: 'Incomplete Extension',
    feedback: 'Extend your arms all the way down! And curl the way up',
  },
  bad_wrist_posture: {
    title: 'Bent Wrists',
    feedback: 'Keep your wrists straight!',
  },
  palm_down: {
    title: 'Palms Downwards',
    feedback: 'Keep your palms facing UP!',
  },
  too_fast: {
    title: 'Cadence Too Fast',
    feedback: 'Slow down your reps!',
  },
  uneven_press: {
    title: 'Uneven Press',
    feedback: 'Press both arms evenly together!',
  },
  elbows_too_low: {
    title: 'Elbows Dropped Too Low',
    feedback: "Don't drop your elbows below chest level!",
  },
  incomplete_press: {
    title: 'Incomplete Lockout',
    feedback: 'Press all the way up to full lockout!',
  },
  back_arched: {
    title: 'Arched Lower Back',
    feedback: "Keep your core tight! Don't arch your back.",
  },
  elbows_flared: {
    title: 'Flared Elbows',
    feedback: 'Keep your elbows slightly in front of you.',
  },
  uneven_shrug: {
    title: 'Uneven Shrug',
    feedback: 'Shrug both shoulders up evenly!',
  },
  knees_bent: {
    title: 'Bent Knees',
    feedback: 'Keep your knees straight! Lift with your calves, not a squat.',
  },
  knees_caving: {
    title: 'Knees Caving In',
    feedback: 'Push your knees out!',
  },
  not_low_enough: {
    title: 'Insufficient Depth',
    feedback: 'Squat deeper! Try to break parallel.',
  },
  dummy_bad_form: {
    title: 'Form Breakdown',
    feedback: 'Bad form detected!',
  },
  back_rounded: {
    title: 'Rounded Lower Back',
    feedback: 'Keep your chest up and back flat! Avoid rounding your spine.',
  },
  knees_locking: {
    title: 'Hips Shooting Up Early',
    feedback: "Extend your hips and knees together! Don't shoot hips up early.",
  },
  hyperextending_back: {
    title: 'Hyperextending Lower Back',
    feedback: 'Stand tall at lockout! Avoid leaning backwards at the top.',
  },
  torso_too_upright: {
    title: 'Torso Too Upright',
    feedback: 'Hinge deeper at your hips! Keep your torso bent forward.',
  },
  jerking_momentum: {
    title: 'Jerking Momentum',
    feedback: 'Stop swinging your torso! Pull strictly with your back and arms.',
  },
  incomplete_rom: {
    title: 'Incomplete Range of Motion',
    feedback: 'Complete the full range of motion on every rep!',
  },
  elbows_drifting: {
    title: 'Elbows Drifting',
    feedback: "Lock your upper arms in place! Don't let elbows drift.",
  },
  incomplete_descent: {
    title: 'Incomplete Descent',
    feedback: 'Lower the weight deeper into the full stretch!',
  },
  upper_arms_drifting: {
    title: 'Upper Arms Drifting',
    feedback: 'Keep your upper arms stationary pointing straight up!',
  },
  incomplete_lockout: {
    title: 'Incomplete Lockout',
    feedback: 'Extend your arms fully at the top!',
  },
  knee_caving: {
    title: 'Knee Caving In',
    feedback: 'Push your front knee out! Keep it tracked over your toes.',
  },
  torso_leaning: {
    title: 'Torso Leaning Forward',
    feedback: 'Keep your chest proud and torso upright!',
  },
  knee_past_toes: {
    title: 'Knee Past Toes',
    feedback: 'Take a longer stride! Avoid jamming front knee too far forward.',
  },
  chest_collapsing: {
    title: 'Chest Collapsing',
    feedback: 'Keep your chest proud and spine neutral! Avoid slouching forward.',
  },
  squat_detected: {
    title: 'Not a Split Squat',
    feedback: 'Not a split squat! Stagger your stance and elevate your rear foot on a bench.',
  },
  wrong_movement: {
    title: 'Wrong Exercise / Movement',
    feedback: 'Wrong movement detected! Follow the exercise guide and perform the selected exercise.',
  },
  squatting_swing: {
    title: 'Squatting the Swing',
    feedback: "Hinge at your hips! Don't bend your knees into a squat.",
  },
  lifting_with_arms: {
    title: 'Lifting With Arms',
    feedback: 'Drive power through your hips and glutes, not your arms!',
  },
  insufficient_hinge: {
    title: 'Insufficient Hip Hinge',
    feedback: 'Hinge deeper! Push your hips back as the bell descends.',
  },
  hips_sagging: {
    title: 'Hips Sagging',
    feedback: "Engage your core and glutes! Don't let your hips sag toward the floor.",
  },
  hips_piked: {
    title: 'Hips Piked Too High',
    feedback: 'Keep your body in a straight line! Lower your hips out of the pike.',
  },
  incomplete_depth: {
    title: 'Insufficient Depth',
    feedback: 'Lower deeper! Reach the full range of motion.',
  },
  kipping_swinging: {
    title: 'Kipping / Body Swinging',
    feedback: 'Stop kipping! Use strict pulling strength without swinging your legs.',
  },
  incomplete_pull: {
    title: 'Incomplete Pull',
    feedback: 'Pull higher! Get your chin clearly over the bar.',
  },
  rounded_back: {
    title: 'Rounded Spine',
    feedback: "Keep your chest lifted! Don't slouch or round your spine.",
  },
  moving_only_arms: {
    title: 'Moving Only Arms',
    feedback: 'Rotate your shoulders and ribcage, not just your hands!',
  },
  shoulders_shrugging: {
    title: 'Shoulders Shrugging',
    feedback: 'Depress your shoulders! Keep your neck long and shoulders down.',
  },
  insufficient_depth: {
    title: 'Insufficient Depth',
    feedback: 'Dip deeper! Lower until your elbows reach approximately 90 degrees.',
  },
  hips_drifting_away: {
    title: 'Hips Drifting Away',
    feedback: 'Keep your back close to the bench as you descend!',
  },
  bending_knees_too_much: {
    title: 'Bending Knees Too Much',
    feedback: "Keep shins nearly vertical! Don't bend your knees into a squat.",
  },
  leaning_back: {
    title: 'Leaning Back',
    feedback: "Stay upright with braced core! Don't lean back to yank the resistance.",
  },
  bending_arms: {
    title: 'Bending Arms',
    feedback: "Keep your arms straight! Don't bend elbows into a row.",
  },
  incomplete_spread: {
    title: 'Incomplete Band Spread',
    feedback: 'Open arms wider until the band touches your chest!',
  },
  bending_elbows_too_much: {
    title: 'Bending Elbows Too Much',
    feedback: "Keep elbows fixed with a soft bend! Don't turn this into a skull crusher.",
  },
  incomplete_stretch: {
    title: 'Incomplete Overhead Stretch',
    feedback: 'Lower the weight deeper behind head to feel the lat stretch!',
  },
  hips_lifting: {
    title: 'Hips Lifting Off Bench',
    feedback: 'Keep your hips grounded on the bench!',
  },
  head_dropping: {
    title: 'Head Dropping',
    feedback: "Keep neck neutral! Don't drop your chin to your chest.",
  },
  pulling_neck: {
    title: 'Pulling on Neck',
    feedback: "Don't yank your neck! Keep space between your chin and chest.",
  },
  incomplete_crunch: {
    title: 'Incomplete Crunch',
    feedback: 'Lift shoulder blades fully off the floor!',
  },
  incomplete_rotation: {
    title: 'Incomplete Torso Rotation',
    feedback: 'Rotate your shoulders across toward the opposite knee!',
  },
  short_stride: {
    title: 'Short Knee Drive',
    feedback: 'Drive knees further forward toward your elbows!',
  },
  arms_not_overhead: {
    title: 'Arms Not Overhead',
    feedback: 'Bring arms fully overhead to touch at the top!',
  },
  narrow_stance: {
    title: 'Stance Too Narrow',
    feedback: 'Jump feet wider into a shoulder-width stance!',
  },
};

// Shared labels (such as incomplete_rep, too_fast, swinging_body, bent_arms) vary per exercise module.
const EXERCISE_VIOLATION_CUES: Record<string, Record<string, string>> = {
  bicep_curl: {
    swinging_body: 'Stop swinging your body! Use strict form.',
    elbows_flaring: 'Keep your elbows pinned to your sides!',
    bad_posture: 'Stand straight! Keep your chest up!',
    shoulder_shrugging: 'Keep your shoulders down and relaxed!',
    incomplete_curl: 'Curl all the way up!',
    incomplete_extension: 'Extend your arms all the way down! And curl the way up',
    bad_wrist_posture: 'Keep your wrists straight!',
    palm_down: 'Keep your palms facing UP!',
    too_fast: 'Slow down your reps!',
  },
  dumbbell_hammer_curls: {
    swinging_body: 'Stop swinging your body! Use strict form.',
    elbows_flaring: 'Keep your elbows pinned to your sides!',
    bad_posture: 'Stand straight! Keep your chest up!',
    shoulder_shrugging: 'Keep your shoulders down and relaxed!',
    incomplete_curl: 'Curl all the way up!',
    incomplete_extension: 'Extend your arms all the way down! And curl all the way up.',
    bad_wrist_posture: 'Keep your wrists straight!',
    too_fast: 'Slow down your reps!',
  },
  hammer_curls: {
    swinging_body: 'Stop swinging your body! Use strict form.',
    elbows_flaring: 'Keep your elbows pinned to your sides!',
    bad_posture: 'Stand straight! Keep your chest up!',
    shoulder_shrugging: 'Keep your shoulders down and relaxed!',
    incomplete_curl: 'Curl all the way up!',
    incomplete_extension: 'Extend your arms all the way down! And curl all the way up.',
    bad_wrist_posture: 'Keep your wrists straight!',
    too_fast: 'Slow down your reps!',
  },
  lateral_raise: {
    arms_too_high: "Don't lift higher than your shoulders!",
    bent_arms: 'Keep your arms mostly straight!',
    swinging_body: 'Stop swinging your body!',
    leaning_forward: "Stand up straight, don't lean forward!",
    leaning_backward: "Keep your back straight, don't lean backward!",
    incomplete_rep: 'Lift all the way to your shoulders!',
    crouching: "Stand up straight, don't crouch!",
  },
  shoulder_press: {
    uneven_press: 'Press both arms evenly together!',
    elbows_too_low: "Don't drop your elbows below chest level!",
    incomplete_rep: 'Press all the way up to full lockout!',
    incomplete_press: 'Press all the way up to full lockout!',
    back_arched: "Keep your core tight! Don't arch your back.",
    elbows_flared: 'Keep your elbows slightly in front of you.',
    too_fast: 'Control the weight! Slow down your reps.',
  },
  dumbbell_shrugs: {
    bent_arms: 'Keep your arms down and mostly straight!',
    swinging_body: 'Stop swinging your body! Stand straight.',
    leaning_forward: "Stand up straight, don't lean forward!",
    leaning_backward: "Keep your back straight, don't lean backward!",
    uneven_shrug: 'Shrug both shoulders up evenly!',
    incomplete_rep: 'Shrug all the way up towards your ears!',
    too_fast: 'Slow down and pause at the top!',
  },
  calf_raises: {
    knees_bent: 'Keep your knees straight! Lift with your calves, not a squat.',
    incomplete_rep: 'Rise higher onto your toes for a full contraction!',
    leaning_forward: "Stand up straight, don't lean forward!",
    leaning_backward: "Keep your back straight, don't lean backward!",
    swinging_body: 'Control the movement! Avoid bouncing or swaying.',
    too_fast: 'Slow down and pause at the top contraction!',
  },
  squats: {
    knees_caving: 'Push your knees out!',
    not_low_enough: 'Squat deeper! Try to break parallel.',
    dummy_bad_form: 'Bad form detected!',
  },
  deadlift: {
    back_rounded: 'Keep your chest up and back flat! Avoid rounding your spine.',
    knees_locking: "Extend your hips and knees together! Don't shoot hips up early.",
    knees_caving: 'Push your knees out! Keep your knees tracked over your toes.',
    hyperextending_back: 'Stand tall at lockout! Avoid leaning backwards at the top.',
    too_fast: 'Control the descent! Do not bounce or drop the barbell.',
    incomplete_rep: 'Hinge deeper! Lower the bar down to your knees before standing up.',
  },
  rows: {
    back_rounded: 'Keep your chest proud and spine flat! Do not round your back.',
    torso_too_upright: 'Hinge deeper at your hips! Keep your torso bent forward.',
    jerking_momentum: 'Stop swinging your torso! Pull strictly with your back and arms.',
    incomplete_rom: 'Pull all the way to your torso, then extend arms fully!',
    elbows_flaring: 'Tuck your elbows back alongside your ribcage!',
    too_fast: "Control the lowering phase! Don't let the weight drop.",
  },
  skull_crushers: {
    elbows_drifting: "Lock your upper arms in place! Don't let elbows drift.",
    elbows_flaring: 'Keep your elbows narrow! Avoid flaring them outward.',
    incomplete_extension: 'Extend your arms all the way up for full tricep lockout!',
    incomplete_descent: 'Lower the weight with control to at least a 90 degree elbow bend!',
    too_fast: 'Control the descent! Protect your joints and forehead.',
  },
  tricep_extensions: {
    elbows_flaring: 'Keep your elbows tucked close to your ears!',
    upper_arms_drifting: 'Keep your upper arms stationary pointing straight up!',
    arching_back: 'Brace your core! Avoid hyperextending your lower back.',
    incomplete_lockout: 'Extend your arms fully at the top!',
    incomplete_descent: 'Lower the weight deeper behind your head!',
    too_fast: "Control the descent behind your head! Don't rush.",
  },
  lunges: {
    knee_caving: 'Push your front knee out! Keep it tracked over your toes.',
    not_low_enough: 'Lunge deeper! Drop your back knee down close to the floor.',
    torso_leaning: 'Keep your chest proud and torso upright!',
    knee_past_toes: 'Take a longer stride! Avoid jamming your knee past your toes.',
    too_fast: 'Control your descent! Step and lower smoothly.',
  },
  bulgarian_split_squats: {
    knee_caving: 'Push your front knee out! Keep it aligned with your toes.',
    not_low_enough: 'Descend deeper! Lower until your front thigh is parallel to the ground.',
    chest_collapsing: 'Keep your chest proud and spine neutral! Avoid slouching forward.',
    squat_detected: 'Not a split squat! Stagger your stance and elevate your rear foot on a bench.',
    too_fast: 'Control your descent! Lower smoothly on your front leg.',
  },
  kettlebell_swings: {
    squatting_swing: "Hinge at your hips! Don't bend your knees into a squat.",
    back_rounded: 'Keep your back flat and chest proud! Avoid rounding your spine.',
    hyperextending_back: 'Stand tall at the top! Do not lean backwards at lockout.',
    lifting_with_arms: 'Drive power through your hips and glutes, not your arms!',
    insufficient_hinge: 'Hinge deeper! Push your hips back as the bell descends.',
    too_fast: 'Maintain rhythm! Snap hips with power and control the return.',
  },
  push_ups: {
    hips_sagging: "Engage your core and glutes! Don't let your hips sag toward the floor.",
    hips_piked: 'Keep your body in a straight line! Lower your hips out of the pike.',
    elbows_flaring: 'Tuck your elbows to a 45-degree angle! Protect your shoulders.',
    incomplete_depth: 'Lower deeper! Lower until your chest is close to the ground.',
    incomplete_extension: 'Push all the way up to full arm extension!',
    too_fast: "Control your tempo! Lower smoothly without bouncing off the floor.",
  },
  pull_ups: {
    kipping_swinging: 'Stop kipping! Use strict pulling strength without swinging your legs.',
    incomplete_pull: 'Pull higher! Get your chin clearly over the bar.',
    incomplete_descent: 'Lower all the way down to a full arm dead hang!',
    shoulder_shrugging: 'Depress your shoulder blades! Keep shoulders away from your ears.',
    too_fast: "Control your descent! Don't drop abruptly from the bar.",
  },
  russian_twists: {
    rounded_back: "Keep your chest lifted! Don't slouch or round your spine.",
    moving_only_arms: 'Rotate your shoulders and ribcage, not just your hands!',
    too_fast: "Control your rotation! Don't rush through your twists.",
  },
  triceps_dips: {
    shoulders_shrugging: 'Depress your shoulders! Keep your neck long and shoulders down.',
    insufficient_depth: 'Dip deeper! Lower until your elbows reach approximately 90 degrees.',
    elbows_flaring: 'Keep your elbows pointing straight back, not flared out!',
    hips_drifting_away: 'Keep your back close to the bench as you descend!',
    too_fast: "Control your descent! Don't bounce at the bottom.",
  },
  romanian_deadlift: {
    back_rounded: 'Keep your back flat and chest proud! Avoid rounding your lower spine.',
    bending_knees_too_much: "Keep shins nearly vertical! Don't bend your knees into a squat.",
    hyperextending_back: 'Stand tall at the top! Do not lean backwards at lockout.',
    not_low_enough: 'Hinge deeper! Push your hips back until you feel a hamstring stretch.',
    too_fast: 'Control the descent! Lower with a steady 2-3 second tempo.',
  },
  bench_press: {
    elbows_flaring: 'Tuck your elbows to a 45 to 75 degree angle! Protect your shoulders.',
    incomplete_depth: 'Lower the weight all the way down until it touches your chest!',
    incomplete_lockout: 'Press all the way up to full arm extension!',
    too_fast: "Control your descent! Don't bounce the weight off your chest.",
  },
};

function resolveExerciseFamily(exerciseNameOrId: string = ''): string {
  const norm = exerciseNameOrId.toLowerCase().replace(/[_-]+/g, ' ');
  if (norm.includes('skull crusher')) return 'skull_crushers';
  if (norm.includes('tricep extension')) return 'tricep_extensions';
  if (norm.includes('dip')) return 'triceps_dips';
  if (norm.includes('curl')) return 'bicep_curl';
  if (norm.includes('lateral raise')) return 'lateral_raise';
  if (norm.includes('shoulder press') || norm.includes('overhead press')) return 'shoulder_press';
  if (norm.includes('shrug')) return 'dumbbell_shrugs';
  if (norm.includes('calf raise')) return 'calf_raises';
  if (norm.includes('split squat')) return 'bulgarian_split_squats';
  if (norm.includes('lunge')) return 'lunges';
  if (norm.includes('swing')) return 'kettlebell_swings';
  if (norm.includes('pull up')) return 'pull_ups';
  if (norm.includes('push up')) return 'push_ups';
  if (norm.includes('bench press')) return 'bench_press';
  if (norm.includes('face pull')) return 'banded_face_pulls';
  if (norm.includes('pull apart')) return 'banded_pull_aparts';
  if (norm.includes('push down') || norm.includes('pushdown')) return 'banded_push_downs';
  if (norm.includes('bridge')) return 'banded_glute_bridges';
  if (norm.includes('pullover')) return 'dumbbell_pullover';
  if (norm.includes('plank')) return 'plank';
  if (norm.includes('bicycle')) return 'bicycle_crunches';
  if (norm.includes('crunch')) return 'crunches';
  if (norm.includes('climber')) return 'mountain_climbers';
  if (norm.includes('jumping jack') || norm.includes('jack')) return 'jumping_jacks';
  if (norm.includes('row')) return 'rows';
  if (norm.includes('romanian') || norm.includes('rdl')) return 'romanian_deadlift';
  if (norm.includes('twist')) return 'russian_twists';
  if (norm.includes('squat')) return 'squats';
  if (norm.includes('deadlift')) return 'deadlift';
  return '';
}

function findCanonicalKey(keyOrTitle: string): string {
  const norm = (keyOrTitle || '').toLowerCase().trim();
  if (!norm) return '';
  if (TRAINED_VIOLATIONS_MAP[norm]) return norm;

  const matched = Object.entries(TRAINED_VIOLATIONS_MAP).find(
    ([, info]) => info.title.toLowerCase() === norm
  );
  return matched ? matched[0] : norm;
}

/**
 * Resolve the canonical violation title and exercise-specific coaching cue.
 */
export function resolveViolationDetails(
  keyOrTitle: string,
  exerciseNameOrId?: string,
  liveFeedback?: string
): { key: string; title: string; feedback: string } {
  const key = findCanonicalKey(keyOrTitle);
  const base = TRAINED_VIOLATIONS_MAP[key];
  const family = resolveExerciseFamily(exerciseNameOrId);
  const exerciseCue = family ? EXERCISE_VIOLATION_CUES[family]?.[key] : undefined;

  const cleanedLive = (liveFeedback || '').trim();
  const hasUsefulLiveCue =
    Boolean(cleanedLive) &&
    cleanedLive !== 'Focus on strict form!' &&
    cleanedLive !== 'No feedback' &&
    cleanedLive.toLowerCase() !== key.replace(/_/g, ' ');

  const title = base?.title || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const feedback =
    exerciseCue ||
    (hasUsefulLiveCue ? cleanedLive : '') ||
    base?.feedback ||
    'Focus on strict form!';

  return { key, title, feedback };
}

/**
 * Normalize raw violation records from backend JSON into resolved violation items.
 */
export function normalizeViolationList(
  rawList: unknown,
  exerciseNameOrId?: string
): ViolationSummaryItem[] | null {
  if (!Array.isArray(rawList)) return null;

  return rawList
    .filter((item: any) => item && (item.key || item.title))
    .map((item: any) => {
      const resolved = resolveViolationDetails(
        String(item.key || item.title || ''),
        exerciseNameOrId,
        typeof item.feedback === 'string' ? item.feedback : undefined
      );
      return {
        key: resolved.key,
        title: resolved.title || String(item.title),
        count: Math.max(1, Math.round(Number(item.count) || 1)),
        feedback: resolved.feedback,
      };
    })
    .sort((a, b) => b.count - a.count);
}

/**
 * Merge multiple set-level violation arrays by canonical key, sorted by highest count.
 */
export function aggregateViolationList(
  lists: (ViolationSummaryItem[] | null | undefined)[],
  exerciseNameOrId?: string
): ViolationSummaryItem[] {
  const merged = new Map<string, ViolationSummaryItem>();

  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const resolved = resolveViolationDetails(item.key || item.title, exerciseNameOrId, item.feedback);
      const existing = merged.get(resolved.key);
      if (existing) {
        existing.count += Math.max(1, Number(item.count) || 1);
      } else {
        merged.set(resolved.key, {
          key: resolved.key,
          title: resolved.title,
          count: Math.max(1, Number(item.count) || 1),
          feedback: resolved.feedback,
        });
      }
    }
  }

  return Array.from(merged.values()).sort((a, b) => b.count - a.count);
}

export function getViolationTotalCount(list: ViolationSummaryItem[] | null | undefined): number {
  if (!Array.isArray(list)) return 0;
  return list.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
}

export interface ViolationDiagnosticResult {
  diagnosticLabel: string;
  tone: 'emerald' | 'amber' | 'rose';
  primaryCue: string;
  totalViolations: number;
  violations: ViolationSummaryItem[];
  hasTelemetry: boolean;
}

/**
 * Derive diagnostic status and violation-matched coaching cue for an exercise or set.
 */
export function buildViolationDiagnostic(
  exerciseName: string,
  rawViolations: ViolationSummaryItem[] | null | undefined,
  hasTelemetry: boolean,
  accuracyScore: number,
  legacyCueObj?: { mastered: string; proficient: string; needsFocus: string },
  scopeLabel?: string
): ViolationDiagnosticResult {
  const prefix = scopeLabel ? `${scopeLabel}: ` : '';

  if (hasTelemetry) {
    const violations = aggregateViolationList([rawViolations], exerciseName);
    const totalViolations = getViolationTotalCount(violations);

    if (totalViolations === 0 || violations.length === 0) {
      return {
        diagnosticLabel: `${prefix}Clean Execution · 0 Violations`,
        tone: 'emerald',
        primaryCue: scopeLabel
          ? `${scopeLabel} finished with 0 recorded camera violations.`
          : legacyCueObj?.mastered || 'Good form! Zero movement violations detected by camera.',
        totalViolations: 0,
        violations: [],
        hasTelemetry: true,
      };
    }

    const top = violations[0];
    return {
      diagnosticLabel: `${prefix}${totalViolations} ${totalViolations === 1 ? 'Violation' : 'Violations'} Recorded`,
      tone: totalViolations >= 3 || accuracyScore < 75 ? 'rose' : 'amber',
      primaryCue: `${top.title}: ${top.feedback}`,
      totalViolations,
      violations,
      hasTelemetry: true,
    };
  }

  const tone: 'emerald' | 'amber' | 'rose' =
    accuracyScore >= 90 ? 'emerald' : accuracyScore >= 75 ? 'amber' : 'rose';
  const diagnosticLabel =
    accuracyScore >= 90
      ? 'Flawless Form · 0 Violations'
      : accuracyScore >= 75
      ? 'Proficient · Minor Deviation'
      : 'Form Breakdown Detected';
  const primaryCue = legacyCueObj
    ? accuracyScore >= 90
      ? legacyCueObj.mastered
      : accuracyScore >= 75
      ? legacyCueObj.proficient
      : legacyCueObj.needsFocus
    : accuracyScore >= 90
    ? 'Good form! Keep it up! Zero major violations detected.'
    : accuracyScore >= 75
    ? 'Great effort! Strict execution and consistent range of motion maintained.'
    : 'Form breakdown detected under fatigue. Maintain strict posture and controlled repetitions.';

  return {
    diagnosticLabel,
    tone,
    primaryCue,
    totalViolations: 0,
    violations: [],
    hasTelemetry: false,
  };
}

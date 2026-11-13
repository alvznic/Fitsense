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
};

function resolveExerciseFamily(exerciseNameOrId: string = ''): string {
  const norm = exerciseNameOrId.toLowerCase().replace(/[_-]+/g, ' ');
  if (norm.includes('curl')) return 'bicep_curl';
  if (norm.includes('lateral raise')) return 'lateral_raise';
  if (norm.includes('shoulder press') || norm.includes('overhead press')) return 'shoulder_press';
  if (norm.includes('shrug')) return 'dumbbell_shrugs';
  if (norm.includes('calf raise')) return 'calf_raises';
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

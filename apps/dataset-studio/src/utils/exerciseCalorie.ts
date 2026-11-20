/**
 * Computes realistic calorie expenditure for resistance training and conditioning exercises
 * based on biomechanics, recruited muscle mass, set volume, and repetition target.
 */
export interface ExerciseBurnEstimate {
  totalKcal: number;
  kcalPerSet: number;
  category: 'Heavy Compound' | 'Upper Compound' | 'Core' | 'Isolation' | 'High Intensity';
}

export const estimateExerciseBurn = (
  exerciseName = '',
  sets = 4,
  reps: number | string = 12
): ExerciseBurnEstimate => {
  const name = (exerciseName || '').toLowerCase().trim();
  const parsedReps = typeof reps === 'number' ? reps : parseInt(String(reps), 10) || 12;

  let kcalPerSet = 12;
  let category: ExerciseBurnEstimate['category'] = 'Upper Compound';

  // 1. High-metabolic calisthenics / plyometric / full body cardio
  if (
    name.includes('burpee') ||
    name.includes('jump') ||
    name.includes('high knee') ||
    name.includes('mountain climber')
  ) {
    kcalPerSet = 15;
    category = 'High Intensity';
  }
  // 2. Heavy lower body compound movements (Quads, Glutes, Hamstrings, Spinal Erectors)
  else if (
    name.includes('deadlift') ||
    name.includes('squat') ||
    name.includes('lunge') ||
    name.includes('split squat') ||
    name.includes('romanian deadlift') ||
    name.includes('goblet squat')
  ) {
    kcalPerSet = 14;
    category = 'Heavy Compound';
  }
  // 3. Multi-joint upper body compound (Chest, Upper Back, Lats, Shoulders)
  else if (
    name.includes('pull-up') ||
    name.includes('pull up') ||
    name.includes('chin-up') ||
    name.includes('bench press') ||
    name.includes('row') ||
    name.includes('push-up') ||
    name.includes('push up') ||
    name.includes('overhead press') ||
    name.includes('shoulder press') ||
    name.includes('dip')
  ) {
    kcalPerSet = 13;
    category = 'Upper Compound';
  }
  // 4. Core, trunk stabilizers, and abdominal training
  else if (
    name.includes('plank') ||
    name.includes('crunch') ||
    name.includes('russian twist') ||
    name.includes('leg raise')
  ) {
    kcalPerSet = 9;
    category = 'Core';
  }
  // 5. Small isolation muscle groups (Biceps, Triceps, Delts, Calves)
  else if (
    name.includes('curl') ||
    name.includes('extension') ||
    name.includes('lateral raise') ||
    name.includes('calf raise') ||
    name.includes('face pull')
  ) {
    kcalPerSet = 13;
    category = 'Isolation';
  }

  // Adjust for rep volume (higher volume = slightly higher metabolic load)
  const repFactor = Math.min(1.3, Math.max(0.8, parsedReps / 12));
  const calibratedPerSet = Math.round(kcalPerSet * repFactor * 10) / 10;
  const numSets = typeof sets === 'number' && sets > 0 ? sets : 4;
  const totalKcal = Math.round(calibratedPerSet * numSets);

  return {
    totalKcal,
    kcalPerSet: calibratedPerSet,
    category,
  };
};

/**
 * Computes calorie expenditure for an exercise based strictly on the sets completed.
 * If all sets are completed, returns the full totalPrescribedKcal.
 * If only partial sets are completed (e.g. 1 out of 3 sets), computes strictly the kcal
 * for what was performed (e.g. 13 kcal out of 39 kcal).
 */
export interface CompletedBurnEstimate {
  completedKcal: number;
  totalPrescribedKcal: number;
  kcalPerSet: number;
}

export const estimateCompletedBurn = (
  exerciseName = '',
  completedSets = 0,
  targetSets: number | null = null,
  targetReps: number | string | null = null
): CompletedBurnEstimate => {
  const tSets = targetSets && targetSets > 0 ? targetSets : (completedSets > 0 ? completedSets : 3);
  const tReps = targetReps && Number(targetReps) > 0 ? targetReps : 12;
  const burn = estimateExerciseBurn(exerciseName, tSets, tReps);

  if (completedSets <= 0) {
    return {
      completedKcal: 0,
      totalPrescribedKcal: burn.totalKcal,
      kcalPerSet: burn.kcalPerSet,
    };
  }

  if (targetSets && completedSets >= targetSets) {
    return {
      completedKcal: burn.totalKcal,
      totalPrescribedKcal: burn.totalKcal,
      kcalPerSet: burn.kcalPerSet,
    };
  }

  // Exactly proportional to completed sets
  const completedKcal = Math.max(1, Math.round(completedSets * burn.kcalPerSet));
  return {
    completedKcal,
    totalPrescribedKcal: burn.totalKcal,
    kcalPerSet: burn.kcalPerSet,
  };
};

/**
 * Computes realistic duration estimate for resistance training and conditioning exercises
 * based on rep tempo, number of sets, and required inter-set rest intervals.
 */
export interface ExerciseTimeEstimate {
  totalSeconds: number;
  workSeconds: number;
  restSeconds: number;
  minutes: number;
  formattedText: string;
}

export const estimateExerciseDuration = (
  exerciseName = '',
  sets = 4,
  reps: number | string = 12,
  restSecs = 60
): ExerciseTimeEstimate => {
  const name = (exerciseName || '').toLowerCase().trim();
  const parsedSets = typeof sets === 'number' && sets > 0 ? sets : 4;
  const parsedReps = typeof reps === 'number' ? reps : parseInt(String(reps), 10) || 12;
  const parsedRest = typeof restSecs === 'number' && restSecs > 0 ? restSecs : 60;

  // Work time per set
  let workSecsPerSet = 40;
  if (name.includes('plank') || name.includes('hold')) {
    workSecsPerSet = Math.max(30, parsedReps);
  } else {
    // Standard cadence: ~3.5 seconds per repetition (eccentric + concentric + brief pause)
    workSecsPerSet = Math.min(90, Math.max(20, Math.round(parsedReps * 3.5)));
  }

  const totalWorkSecs = parsedSets * workSecsPerSet;
  // Between-set rest intervals (rests occur between sets)
  const totalRestSecs = Math.max(0, parsedSets - 1) * parsedRest;
  const totalSeconds = totalWorkSecs + totalRestSecs;
  const minutes = Math.max(1, Math.round(totalSeconds / 60));

  return {
    totalSeconds,
    workSeconds: totalWorkSecs,
    restSeconds: totalRestSecs,
    minutes,
    formattedText: minutes === 1 ? '1 min' : `${minutes} mins`,
  };
};

/**
 * Computes duration expenditure for an exercise based strictly on the sets completed.
 * If all sets are completed, returns the full totalPrescribedMinutes.
 * If only partial sets are completed (e.g. 1 out of 3 sets), computes strictly the time
 * for what was performed (e.g. 1m out of 4m).
 * If 0 sets are completed, returns 0m.
 */
export interface CompletedDurationEstimate {
  completedSeconds: number;
  completedMinutes: number;
  totalPrescribedSeconds: number;
  totalPrescribedMinutes: number;
  formattedCompletedText: string;
  formattedPrescribedText: string;
}

export const estimateCompletedDuration = (
  exerciseName = '',
  completedSets = 0,
  targetSets: number | null = null,
  targetReps: number | string | null = null,
  restSecs = 60
): CompletedDurationEstimate => {
  const tSets = targetSets && targetSets > 0 ? targetSets : (completedSets > 0 ? completedSets : 3);
  const tReps = targetReps && Number(targetReps) > 0 ? targetReps : 12;
  const fullDuration = estimateExerciseDuration(exerciseName, tSets, tReps, restSecs);

  if (completedSets <= 0) {
    return {
      completedSeconds: 0,
      completedMinutes: 0,
      totalPrescribedSeconds: fullDuration.totalSeconds,
      totalPrescribedMinutes: fullDuration.minutes,
      formattedCompletedText: '0m',
      formattedPrescribedText: fullDuration.formattedText,
    };
  }

  if (targetSets && completedSets >= targetSets) {
    return {
      completedSeconds: fullDuration.totalSeconds,
      completedMinutes: fullDuration.minutes,
      totalPrescribedSeconds: fullDuration.totalSeconds,
      totalPrescribedMinutes: fullDuration.minutes,
      formattedCompletedText: formatDuration(fullDuration.totalSeconds),
      formattedPrescribedText: fullDuration.formattedText,
    };
  }

  // Work time per completed set + inter-set rest intervals
  const name = (exerciseName || '').toLowerCase().trim();
  const parsedReps = typeof tReps === 'number' ? tReps : parseInt(String(tReps), 10) || 12;
  const parsedRest = typeof restSecs === 'number' && restSecs > 0 ? restSecs : 60;
  let workSecsPerSet = 40;
  if (name.includes('plank') || name.includes('hold')) {
    workSecsPerSet = Math.max(30, parsedReps);
  } else {
    workSecsPerSet = Math.min(90, Math.max(20, Math.round(parsedReps * 3.5)));
  }

  const workSecs = completedSets * workSecsPerSet;
  const restDuration = Math.max(0, completedSets - 1) * parsedRest;
  const completedSeconds = workSecs + restDuration;
  const completedMinutes = Math.max(1, Math.round(completedSeconds / 60));

  return {
    completedSeconds,
    completedMinutes,
    totalPrescribedSeconds: fullDuration.totalSeconds,
    totalPrescribedMinutes: fullDuration.minutes,
    formattedCompletedText: formatDuration(completedSeconds),
    formattedPrescribedText: fullDuration.formattedText,
  };
};

/**
 * Format duration in seconds into clean human-readable text matching mobile (e.g. 55s, 1m 35s, 2m).
 */
export function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return '0m';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

/**
 * Formats an ISO completedAt timestamp in the client browser's local timezone (e.g. "Nov 20, 2026").
 */
export function formatExecutedDate(isoString?: string | null, fallbackDate?: string | null): string {
  if (!isoString) return fallbackDate || 'Recent';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return fallbackDate || 'Recent';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Formats an ISO completedAt timestamp time in the client browser's local timezone (e.g. "12:24 PM").
 */
export function formatExecutedTime(isoString?: string | null, fallbackTime?: string | null): string {
  if (!isoString) return fallbackTime || '12:00 PM';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return fallbackTime || '12:00 PM';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

/**
 * Converts ISO completedAt timestamp to client browser's local YYYY-MM-DD for date-picker filtering.
 */
export function getLocalDateString(isoString?: string | null, fallbackDate?: string | null): string {
  if (!isoString) return fallbackDate || '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return fallbackDate || '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

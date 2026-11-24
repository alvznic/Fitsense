import { api } from './api';
import { ScanResult, compareScans } from './bodyScanner';

export interface MesocycleStatus {
  isMilestoneDue: boolean;
  daysElapsed: number;
  daysTarget: number;
  scansCount: number;
  sessionsCount: number;
  baselineScanDate?: string;
  latestScanDate?: string;
  customerWeight?: number;
  customerWeightUnit?: string;
  currentFitnessLevel?: number;
  currentProgramName?: string;
}

export interface RecalibratePayload {
  weight?: number;
  weightUnit?: string;
  rpeRating?: 'too_easy' | 'just_right' | 'exhausting';
  injuries?: string[];
  equipment?: string[];
  progressionDecision: 'apply_overload' | 'deload' | 'swap_variations' | 'repeat_phase';
  scanMetrics?: {
    leanMassDelta?: number;
    vTaperDelta?: number;
    postureScoreDelta?: number;
    armSymmetryDelta?: number;
    daysApart?: number;
  };
}

export interface ProgressionEvaluation {
  hasImprovement: boolean;
  leanMassDelta: number;
  vTaperDelta: number;
  postureScoreDelta: number;
  armSymmetryDelta: number;
  daysApart: number;
  primaryDiagnosis: 'hypertrophy_confirmed' | 'plateau' | 'inconsistent' | 'asymmetry_risk';
  headline: string;
  summaryMessage: string;
  recommendedDecision: 'apply_overload' | 'deload' | 'swap_variations' | 'repeat_phase';
}

/**
 * Evaluates physiological adaptation across 2 scans using sports-science thresholds
 */
export const evaluateProgression = (
  older: ScanResult,
  newer: ScanResult,
  sessionsCompleted = 12
): ProgressionEvaluation => {
  const comp = compareScans(older, newer);
  const leanMassDelta = Number(comp.leanMassDelta.toFixed(2));
  const vTaperDelta = Number(comp.vTaperDelta.toFixed(3));
  const postureScoreDelta = comp.postureScoreDelta;
  const armSymmetryDelta = comp.armSymmetryDelta;
  const daysApart = comp.daysApart;

  // Case A: Clear hypertrophy / posture improvement
  if (leanMassDelta >= 0.2 || vTaperDelta >= 0.02 || (postureScoreDelta >= 4 && leanMassDelta >= 0)) {
    return {
      hasImprovement: true,
      leanMassDelta,
      vTaperDelta,
      postureScoreDelta,
      armSymmetryDelta,
      daysApart,
      primaryDiagnosis: 'hypertrophy_confirmed',
      headline: 'Physique Progression Confirmed!',
      summaryMessage:
        leanMassDelta > 0
          ? `Estimated lean mass increased by +${leanMassDelta} kg and silhouette proportions improved. Ready for Mesocycle Progressive Overload.`
          : `Posture alignment improved by +${postureScoreDelta} pts while maintaining lean mass. Ready to increase training volume.`,
      recommendedDecision: 'apply_overload',
    };
  }

  // Case B: Imbalance / Form Compensation
  if (armSymmetryDelta <= -8 || postureScoreDelta <= -6) {
    return {
      hasImprovement: false,
      leanMassDelta,
      vTaperDelta,
      postureScoreDelta,
      armSymmetryDelta,
      daysApart,
      primaryDiagnosis: 'asymmetry_risk',
      headline: 'Form Compensation Detected',
      summaryMessage:
        'A bilateral asymmetry shift was detected. We recommend unilateral exercise variations and prehab mobility before increasing heavy barbell load.',
      recommendedDecision: 'swap_variations',
    };
  }

  // Case C: Low consistency / skipped sessions
  if (sessionsCompleted < 8 && daysApart >= 21) {
    return {
      hasImprovement: false,
      leanMassDelta,
      vTaperDelta,
      postureScoreDelta,
      armSymmetryDelta,
      daysApart,
      primaryDiagnosis: 'inconsistent',
      headline: 'Consistency Consolidation Needed',
      summaryMessage:
        'Workout completion was below the target threshold. We recommend repeating this foundational block to build frequency before advancing weights.',
      recommendedDecision: 'repeat_phase',
    };
  }

  // Case D: Adaptation Plateau
  return {
    hasImprovement: false,
    leanMassDelta,
    vTaperDelta,
    postureScoreDelta,
    armSymmetryDelta,
    daysApart,
    primaryDiagnosis: 'plateau',
    headline: 'Adaptive Plateau Detected',
    summaryMessage:
      'Your muscles have adapted to the current mechanical angles. To break through, we recommend either a 1-week recovery deload or swapping movement variations.',
    recommendedDecision: 'swap_variations',
  };
};

/**
 * Fetches the 28-day mesocycle progress status from backend
 */
export const fetchMesocycleStatus = async (): Promise<MesocycleStatus | null> => {
  try {
    const res = await api.get('/workouts/mesocycle-status');
    return res.data;
  } catch (err) {
    return null;
  }
};

/**
 * Submits the 28-day recalibration decision to regenerate the workout plan.
 * Automatically falls back to standard endpoints (/auth/profile + /workouts/generate)
 * if the live server is running a build prior to /workouts/recalibrate.
 */
export const recalibrateMesocycle = async (payload: RecalibratePayload): Promise<any> => {
  try {
    const res = await api.post('/workouts/recalibrate', payload);
    return res.data;
  } catch (err: any) {
    console.log('[MesocycleProgression] Remote /workouts/recalibrate returned error, executing resilient profile + generator pipeline...');

    // 1. Fetch active customer profile
    let currentProfile: any = {};
    try {
      const pRes = await api.get('/auth/profile');
      currentProfile = pRes?.data || {};
    } catch {}

    let nextFitnessLevel = currentProfile.fitnessLevel || 2;
    let nextProgramName = currentProfile.currentProgramName || 'Mesocycle 1: Foundations';

    if (payload.progressionDecision === 'apply_overload') {
      nextFitnessLevel = Math.min(5, nextFitnessLevel + 1);
      const match = (currentProfile.currentProgramName || '').match(/Mesocycle\s*(\d+)/i);
      const nextNum = match ? parseInt(match[1], 10) + 1 : 2;
      nextProgramName = `Mesocycle ${nextNum}: Progressive Overload (Phase ${nextNum})`;
    } else if (payload.progressionDecision === 'deload') {
      nextProgramName = 'Mesocycle Active Recovery: Deload Week';
    } else if (payload.progressionDecision === 'swap_variations') {
      nextProgramName = `${currentProfile.currentProgramName || 'Mesocycle'}: Angle Variation Block`;
    } else {
      nextProgramName = currentProfile.currentProgramName || 'Mesocycle Consolidation Phase';
    }

    // 2. Update profile metrics in database
    const profileUpdate: Record<string, any> = {
      currentProgramName: nextProgramName,
      fitnessLevel: nextFitnessLevel,
    };
    if (typeof payload.weight === 'number' && payload.weight > 0) {
      profileUpdate.weight = payload.weight;
    }
    if (payload.weightUnit) {
      profileUpdate.weightUnit = payload.weightUnit;
    }
    if (Array.isArray(payload.injuries) && payload.injuries.length > 0) {
      profileUpdate.injuries = payload.injuries;
    }

    try {
      await api.put('/auth/profile', profileUpdate);
    } catch {}

    // 3. Force regenerate new workout plan for customer
    let genData = null;
    try {
      const genRes = await api.post('/workouts/generate', { forceRegenerate: true });
      genData = genRes?.data?.data || null;
    } catch {}

    // 4. Re-enforce programName and fitnessLevel in case /workouts/generate overwrote it
    try {
      await api.put('/auth/profile', {
        currentProgramName: nextProgramName,
        fitnessLevel: nextFitnessLevel,
      });
    } catch {}

    return {
      success: true,
      decision: payload.progressionDecision,
      programName: nextProgramName,
      data: genData,
    };
  }
};

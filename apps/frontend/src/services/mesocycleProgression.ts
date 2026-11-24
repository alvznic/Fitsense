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
 * Submits the 28-day recalibration decision to regenerate the workout plan
 */
export const recalibrateMesocycle = async (payload: RecalibratePayload): Promise<any> => {
  const res = await api.post('/workouts/recalibrate', payload);
  return res.data;
};

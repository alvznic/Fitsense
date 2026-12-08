import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { DeviceEventEmitter } from 'react-native';
import { getUserScopedKey } from './auth';
import { api } from './api';
import { readOnboardingDraft } from '../context/OnboardingContext';

const BASE_STORAGE_KEY = '@fitsense_body_scans_v1';
const DELETED_SCANS_KEY = '@fitsense_deleted_scans_v1';

export const getDeletedScanIds = async (userId?: string | number): Promise<string[]> => {
  try {
    const { key } = await getUserScopedKey(DELETED_SCANS_KEY, userId);
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const markScanAsDeleted = async (scanId: string, userId?: string | number): Promise<void> => {
  try {
    const { key } = await getUserScopedKey(DELETED_SCANS_KEY, userId);
    const existing = await getDeletedScanIds(userId);
    const idStr = String(scanId);
    const stripped = idStr.replace(/^scan_/, '');
    const updated = Array.from(new Set([...existing, idStr, stripped, `scan_${stripped}`]));
    await AsyncStorage.setItem(key, JSON.stringify(updated));
  } catch { }
};

const clearLegacySharedScanKeys = async (clearGuestKey: boolean): Promise<void> => {
  const keys = ['@fitsense_body_scans_v1_latest', BASE_STORAGE_KEY];
  if (clearGuestKey) {
    keys.push(`${BASE_STORAGE_KEY}_guest`);
  }
  await Promise.all(keys.map((k) => AsyncStorage.removeItem(k).catch(() => { })));
};

export const getScopedStorageKey = async (userId?: string | number): Promise<string> => {
  const { key } = await getUserScopedKey(BASE_STORAGE_KEY, userId);
  return key;
};

export interface PostureData {
  score: number;
  shoulder_tilt_degrees: number;
  shoulder_status: string;
  pelvis_tilt_degrees: number;
  pelvis_status: string;
  head_tilt_degrees: number;
  head_status: string;
  forward_head_cm?: number;
  forward_head_status?: string;
  pelvic_tilt_type?: string;
  knee_alignment: string;
  left_knee_angle: number;
  right_knee_angle: number;
  is_360_scan?: boolean;
}

export interface MuscleMetrics {
  arm_symmetry_score: number;
  leg_symmetry_score: number;
  estimated_lean_mass_kg: number;
  estimated_fat_mass_kg: number;
  estimated_body_fat_pct: number;
  v_taper_ratio: number;
  waist_to_hip_ratio: number;
  somatotype: string;
  calibrated_height_cm?: number;
  somatotype_scores: {
    ectomorph: number;
    mesomorph: number;
    endomorph: number;
  };
}

export interface CorrectivePrescription {
  exercise: string;
  sets: number;
  reps?: number;
  duration?: string;
  reason: string;
  target?: string;
  category?: string;
  tempo?: string;
  coaching_cue?: string;
}

export interface ScanResult {
  id: string;
  scannedAt: string;
  calibratedWeight?: number;
  calibratedHeight?: number;
  weightUnit?: string;
  posture: PostureData;
  muscle_metrics: MuscleMetrics;
  silhouette_outline: number[][];
  key_joints: Record<string, [number, number]>;
  prescriptions: CorrectivePrescription[];
}

export const getAiEngineHttpUrl = (): string => {
  if (process.env.EXPO_PUBLIC_AI_ENGINE_URL) {
    return process.env.EXPO_PUBLIC_AI_ENGINE_URL.replace(/\/$/, '');
  }
  if (process.env.EXPO_PUBLIC_WS_URL) {
    try {
      const parsed = new URL(process.env.EXPO_PUBLIC_WS_URL);
      const protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
      return `${protocol}//${parsed.host}`;
    } catch {
      // Ignore URL parse error and fall back to default host
    }
  }
  return process.env.EXPO_PUBLIC_AI_ENGINE_URL || 'https://ai.178.128.124.121.sslip.io';
};

export const calibrateSomatotype = (
  heightCm = 175,
  weightKg = 70,
  rawSomatotype?: string,
  detectedScores?: { ectomorph: number; mesomorph: number; endomorph: number },
  silhouetteOutline?: number[][],
  keyJoints?: Record<string, [number, number]>,
  muscleMetrics?: any
): { name: string; scores: { ectomorph: number; mesomorph: number; endomorph: number } } => {
  // ─── 1. ANTHROPOMETRIC & HEATH-CARTER BIOMETRIC GROUND TRUTH ─────────────────
  const heightM = Math.max(0.5, heightCm / 100);
  const bmi = weightKg / (heightM * heightM);
  const hwr = heightCm / Math.cbrt(Math.max(1, weightKg)); // Ponderal Index

  // Heath-Carter Ectomorphy score based on Ponderal Index (Height-to-Weight linearity)
  let ecto = 1.0;
  if (hwr >= 40.75) {
    ecto = 0.732 * hwr - 28.58;
  } else if (hwr >= 38.25) {
    ecto = 0.463 * hwr - 17.63;
  } else {
    ecto = 0.5;
  }
  ecto = Math.min(7.0, Math.max(1.0, Number(ecto.toFixed(1))));

  // Endomorphy score based on body adiposity / BMI (accommodates dense athletic muscle mass in 22-28 range)
  let endo = 1.0;
  if (bmi < 18.5) {
    endo = 1.0 + Math.max(0, (bmi - 14) * 0.2);
  } else if (bmi < 24.0) {
    endo = 1.8 + (bmi - 18.5) * 0.25;
  } else if (bmi < 28.0) {
    endo = 3.2 + (bmi - 24.0) * 0.35;
  } else {
    endo = Math.min(7.0, 4.6 + (bmi - 28.0) * 0.45);
  }
  endo = Math.min(7.0, Math.max(1.0, Number(endo.toFixed(1))));

  // Mesomorphy base score (musculoskeletal development & athletic frame, penalized when V-taper is absent)
  const vTaperRatio =
    typeof muscleMetrics?.v_taper_ratio === 'number' && Number.isFinite(muscleMetrics.v_taper_ratio)
      ? muscleMetrics.v_taper_ratio
      : null;
  const estBodyFatPct =
    typeof muscleMetrics?.estimated_body_fat_pct === 'number' && Number.isFinite(muscleMetrics.estimated_body_fat_pct)
      ? muscleMetrics.estimated_body_fat_pct
      : null;

  let meso = 3.2;
  if (bmi >= 21.5 && bmi <= 28.0) {
    meso = 5.2;
  } else if (bmi > 28.0 && bmi <= 30.5) {
    meso = 4.5;
  } else if (bmi > 30.5) {
    meso = 3.5;
  } else {
    meso = 2.8;
  }
  if (vTaperRatio !== null) {
    const vTaperAdj = Math.max(-1.2, Math.min(1.8, (vTaperRatio - 1.2) * 3.5));
    meso += vTaperAdj;
  }
  meso = Math.min(7.0, Math.max(1.0, Number(meso.toFixed(1))));

  // ─── 2. REAL COMPUTER VISION SILHOUETTE ANALYSIS ─────────────────────────────
  let visualEndoEvidence = 0;
  let visualMesoEvidence = 0;
  let visualEctoEvidence = 0;

  if (silhouetteOutline && silhouetteOutline.length >= 10) {
    const ys = silhouetteOutline.map((p) => p[1]);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const standingSpan = Math.max(0.1, maxY - minY);

    const getWidthAtY = (targetY: number, tol = 0.04) => {
      const pts = silhouetteOutline.filter((p) => Math.abs(p[1] - targetY) <= tol);
      if (pts.length < 2) return 0;
      const xVals = pts.map((p) => p[0]);
      return Math.max(...xVals) - Math.min(...xVals);
    };

    const leftShoulder = keyJoints?.left_shoulder;
    const rightShoulder = keyJoints?.right_shoulder;
    const leftHip = keyJoints?.left_hip;
    const rightHip = keyJoints?.right_hip;
    const leftKnee = keyJoints?.left_knee;

    const shoulderY = leftShoulder && rightShoulder ? (leftShoulder[1] + rightShoulder[1]) / 2 : minY + standingSpan * 0.22;
    const hipY = leftHip && rightHip ? (leftHip[1] + rightHip[1]) / 2 : minY + standingSpan * 0.54;
    const waistY = leftShoulder && leftHip ? (leftShoulder[1] + leftHip[1]) / 2 : minY + standingSpan * 0.44;
    const thighY = leftHip && leftKnee ? (leftHip[1] + leftKnee[1]) / 2 : minY + standingSpan * 0.66;

    const waistWidth = getWidthAtY(waistY);
    const shoulderWidth = getWidthAtY(shoulderY);
    const hipWidth = getWidthAtY(hipY);
    const thighWidth = getWidthAtY(thighY);

    if (waistWidth > 0 && standingSpan > 0) {
      const wsr = waistWidth / standingSpan;
      const swr = shoulderWidth > 0 ? shoulderWidth / waistWidth : 1.2;
      const whr = hipWidth > 0 ? waistWidth / hipWidth : 0.9;
      const thighRatio = thighWidth / standingSpan;

      // Endomorphic silhouette traits: wide midsection, straight or rounded torso, no sharp V-taper
      if (wsr >= 0.182) visualEndoEvidence += 2.0;
      else if (wsr >= 0.172) visualEndoEvidence += 1.0;

      if (swr <= 1.15) visualEndoEvidence += 2.0;
      else if (swr <= 1.19) visualEndoEvidence += 1.0;

      if (whr >= 0.94) visualEndoEvidence += 1.5;
      else if (whr >= 0.90) visualEndoEvidence += 0.8;
      if (thighRatio >= 0.082) visualEndoEvidence += 1.0;

      // Mesomorphic silhouette traits: distinct athletic V-Taper (broad shoulders vs narrow waist)
      if (swr >= 1.28) visualMesoEvidence += 2.5;
      else if (swr >= 1.22) visualMesoEvidence += 1.8;
      else if (swr >= 1.18) visualMesoEvidence += 1.0;
      if (whr <= 0.86) visualMesoEvidence += 1.5;
      if (wsr >= 0.145 && wsr <= 0.175) visualMesoEvidence += 1.0;

      // Ectomorphic silhouette traits: narrow waist, high linearity & slender limbs
      if (wsr <= 0.150) visualEctoEvidence += 2.5;
      else if (wsr <= 0.160) visualEctoEvidence += 1.2;
      if (thighRatio <= 0.070) visualEctoEvidence += 2.0;
    }
  }

  // Adjust scores with visual silhouette & body composition evidence:
  if (visualEctoEvidence >= 2.0) {
    ecto = Math.min(7.0, ecto + 1.2);
    endo = Math.max(1.0, endo - 0.8);
  }
  if (visualMesoEvidence >= 1.5) {
    meso = Math.min(7.0, meso + 1.0);
  }
  if (visualEndoEvidence >= 2.0 && bmi >= 26.0) {
    endo = Math.min(7.0, endo + 1.2);
    ecto = Math.max(1.0, ecto - 0.8);
  }
  if (estBodyFatPct !== null && estBodyFatPct >= 28.0 && bmi >= 25.0) {
    endo = Math.min(7.0, Math.max(endo + 0.9, 5.2));
  }

  // ─── 3. BIOMETRIC GROUND TRUTH PROTECTION GUARDS ───────────────────────────
  // Lean / Ectomorph Protection:
  const isLeanProfile = bmi <= 21.0 || (hwr >= 43.5 && bmi <= 21.5);
  if (isLeanProfile) {
    endo = Math.min(2.5, endo);
    ecto = Math.max(4.5, ecto);
  }

  // Heavy / Compact Endomorph Protection (matches Heath-Carter HWR < 38.0 when athletic V-taper is absent):
  const lacksAthleticVTaper = (vTaperRatio === null || vTaperRatio < 1.22) && visualMesoEvidence < 2.0;
  const isHeavyProfile =
    bmi >= 30.0 ||
    (bmi >= 28.5 && visualMesoEvidence < 1.5) ||
    (bmi >= 27.0 && hwr < 38.0 && lacksAthleticVTaper);
  if (isHeavyProfile) {
    ecto = Math.min(1.8, ecto);
    endo = Math.max(5.5, endo);
  }

  // ─── 4. AI VISION SCANNER HINTS (RESILIENT INGESTION) ──────────────────────
  if (rawSomatotype) {
    const lower = rawSomatotype.toLowerCase();
    // Accept "endo" only if user is NOT in a lean/athletic profile and BMI >= 28.5 or visualEndo >= 2.0
    if (lower.includes('endo') && !isLeanProfile && (bmi >= 28.5 || visualEndoEvidence >= 2.0)) {
      endo = Math.max(endo, 5.0);
    }
    // Accept "ecto" only if user is NOT in a heavy profile
    if (lower.includes('ecto') && !isHeavyProfile && (bmi <= 22.0 || visualEctoEvidence >= 1.5)) {
      ecto = Math.max(ecto, 5.0);
    }
    // Accept "meso" if athletic evidence or athletic BMI range (without heavy/low-V-taper endomorph guard)
    if (
      lower.includes('meso') &&
      !isHeavyProfile &&
      (visualMesoEvidence >= 1.0 || (bmi >= 21.5 && bmi <= 28.0 && (vTaperRatio === null || vTaperRatio >= 1.15)))
    ) {
      meso = Math.max(meso, 5.2);
    }
  }

  // ─── 5. FINAL RESOLUTION ──────────────────────────────────────────────────
  let name = 'Mesomorph (Athletic / V-Taper)';
  if (isLeanProfile || (ecto >= Math.max(meso, endo) && !isHeavyProfile)) {
    name = 'Ectomorph (Lean / Fast Metabolism)';
  } else if (isHeavyProfile || (endo >= Math.max(meso, ecto) && !isLeanProfile)) {
    name = 'Endomorph (Solid / Strength-Oriented)';
  } else {
    name = 'Mesomorph (Athletic / V-Taper)';
  }

  return {
    name,
    scores: {
      ectomorph: Number(ecto.toFixed(1)),
      mesomorph: Number(meso.toFixed(1)),
      endomorph: Number(endo.toFixed(1)),
    },
  };
};

export const performBodyScan = async (
  imageBase64: string,
  sideImageBase64?: string,
  weightKg = 70,
  heightCm = 175,
  gender = 'male',
  weightUnit = 'kg'
): Promise<ScanResult> => {
  const baseUrl = getAiEngineHttpUrl();
  const endpoint = `${baseUrl}/api/v1/scan/posture`;

  const response = await axios.post(
    endpoint,
    {
      image: imageBase64,
      side_image: sideImageBase64 || null,
      weight_kg: weightKg,
      height_cm: heightCm,
      gender: gender.toLowerCase(),
      view_type: 'front',
    },
    {
      timeout: 35000,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );

  if (!response.data.success) {
    throw new Error(response.data.error || 'Full body scan could not be processed.');
  }

  const calibrated = calibrateSomatotype(
    heightCm,
    weightKg,
    response.data.muscle_metrics?.somatotype,
    response.data.muscle_metrics?.somatotype_scores,
    response.data.silhouette_outline,
    response.data.key_joints,
    response.data.muscle_metrics
  );
  const result: ScanResult = {
    ...response.data,
    id: `scan_${Date.now()}`,
    scannedAt: new Date().toISOString(),
    calibratedWeight: weightKg,
    calibratedHeight: heightCm,
    weightUnit,
    muscle_metrics: {
      ...response.data.muscle_metrics,
      somatotype: calibrated.name,
      calibrated_height_cm: heightCm,
      somatotype_scores: calibrated.scores,
    },
  };

  await saveScanResult(result);
  return result;
};

export const generateSampleScanResult = async (): Promise<ScanResult> => {
  const sampleSilhouette: number[][] = [
    [0.5, 0.12], [0.55, 0.14], [0.58, 0.2], [0.68, 0.26], [0.74, 0.4], [0.72, 0.52],
    [0.62, 0.44], [0.6, 0.54], [0.62, 0.7], [0.6, 0.86], [0.55, 0.88], [0.52, 0.62],
    [0.48, 0.62], [0.45, 0.88], [0.4, 0.86], [0.38, 0.7], [0.4, 0.54], [0.38, 0.44],
    [0.28, 0.52], [0.26, 0.4], [0.32, 0.26], [0.42, 0.2], [0.45, 0.14],
  ];

  const sampleJoints: Record<string, [number, number]> = {
    nose: [0.5, 0.15],
    left_shoulder: [0.42, 0.26],
    right_shoulder: [0.58, 0.26],
    left_elbow: [0.38, 0.38],
    right_elbow: [0.62, 0.38],
    left_wrist: [0.34, 0.5],
    right_wrist: [0.66, 0.5],
    left_hip: [0.45, 0.52],
    right_hip: [0.55, 0.52],
    left_knee: [0.44, 0.7],
    right_knee: [0.56, 0.7],
    left_ankle: [0.43, 0.86],
    right_ankle: [0.57, 0.86],
  };

  const sample: ScanResult = {
    id: `scan_${Date.now()}`,
    scannedAt: new Date().toISOString(),
    posture: {
      score: 87,
      shoulder_tilt_degrees: 1.6,
      shoulder_status: 'OPTIMAL',
      pelvis_tilt_degrees: 2.2,
      pelvis_status: 'OPTIMAL',
      head_tilt_degrees: 1.4,
      head_status: 'OPTIMAL',
      forward_head_cm: 2.1,
      forward_head_status: 'OPTIMAL',
      knee_alignment: 'OPTIMAL',
      left_knee_angle: 176,
      right_knee_angle: 177,
      is_360_scan: true,
    },
    muscle_metrics: {
      arm_symmetry_score: 96.4,
      leg_symmetry_score: 94.8,
      estimated_lean_mass_kg: 59.5,
      estimated_fat_mass_kg: 10.5,
      estimated_body_fat_pct: 15.0,
      v_taper_ratio: 1.44,
      waist_to_hip_ratio: 0.81,
      somatotype: 'Mesomorph (Athletic V-Taper)',
      somatotype_scores: {
        ectomorph: 2.4,
        mesomorph: 5.6,
        endomorph: 2.0,
      },
    },
    silhouette_outline: sampleSilhouette,
    key_joints: sampleJoints,
    prescriptions: [
      {
        exercise: 'Face Pulls with External Rotation',
        category: 'Strengthening',
        target: 'Infraspinatus, Teres Minor & Mid Trapezius',
        sets: 3,
        reps: 15,
        tempo: '2-1-2-1 Controlled',
        coaching_cue: 'Pull towards bridge of nose, rolling thumbs backwards at peak contraction.',
        reason: 'Maintains posterior rotator cuff balance and prevents anterior shoulder drift.',
      },
      {
        exercise: 'Single-Leg Glute Bridges',
        category: 'Activation',
        target: 'Gluteus Maximus & Pelvic Stabilizers',
        sets: 3,
        reps: 12,
        tempo: '2-2-1-1 (2s squeeze at apex)',
        coaching_cue: 'Drive through active heel; keep pelvic iliac crests strictly level throughout ascent.',
        reason: 'Reinforces bilateral hip extension symmetry and pelvis neutrality.',
      },
      {
        exercise: 'Wall Angel Slides',
        category: 'Mobility',
        target: 'Thoracic Spine & Serratus Anterior',
        sets: 3,
        reps: 10,
        tempo: 'Slow Fluid Glide',
        coaching_cue: 'Keep wrists, elbows, and lumbar spine flat against wall throughout full range.',
        reason: 'Promotes thoracic spine mobility and active scapular upward rotation.',
      },
    ],
  };

  await saveScanResult(sample);
  return sample;
};

export const saveScanResult = async (result: ScanResult, userId?: string | number): Promise<void> => {
  try {
    const { key, isAuthenticated } = await getUserScopedKey(BASE_STORAGE_KEY, userId);
    let existing: ScanResult[] = [];
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw) existing = JSON.parse(raw);
    } catch { }

    const updated = [result, ...existing.filter((s) => s.id !== result.id)];

    // Store strictly under this account's key so scans never leak across users on the same device.
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    await clearLegacySharedScanKeys(isAuthenticated);
  } catch (err) {
    console.error('[BodyScanner] Failed to save scan to storage:', err);
  }

  // Cloud database sync in background (non-blocking)
  try {
    const shortSoma = result.muscle_metrics?.somatotype
      ? result.muscle_metrics.somatotype.split(' ')[0]
      : undefined;
    api
      .post('/scans', {
        scanId: result.id,
        postureScore: result.posture.score,
        postureData: result.posture,
        muscleMetrics: result.muscle_metrics,
        prescriptions: result.prescriptions || [],
        scannedAt: result.scannedAt,
      })
      .then(() => {
        DeviceEventEmitter.emit('profile_updated', shortSoma ? { somatotype: shortSoma } : undefined);
      })
      .catch((dbErr) => {
        console.log('[BodyScanner] Cloud DB sync notice:', dbErr?.message || dbErr);
      });
  } catch { }
};

export const sanitizeScanResult = (scan: ScanResult): ScanResult => {
  if (!scan || !scan.muscle_metrics) return scan;
  const weight =
    scan.calibratedWeight ||
    (scan.muscle_metrics.estimated_lean_mass_kg && scan.muscle_metrics.estimated_fat_mass_kg
      ? Math.round(scan.muscle_metrics.estimated_lean_mass_kg + scan.muscle_metrics.estimated_fat_mass_kg)
      : undefined);
  const height = scan.calibratedHeight || scan.muscle_metrics.calibrated_height_cm;

  // Preserve the saved scan somatotype as-is; never re-classify with a hardcoded 175 cm fallback.
  if (scan.muscle_metrics.somatotype && scan.muscle_metrics.somatotype.trim().length > 0) {
    return {
      ...scan,
      calibratedWeight: scan.calibratedWeight || weight,
      calibratedHeight: height,
    };
  }

  if (weight && height) {
    const calibrated = calibrateSomatotype(
      height,
      weight,
      scan.muscle_metrics.somatotype,
      scan.muscle_metrics.somatotype_scores,
      scan.silhouette_outline,
      scan.key_joints,
      scan.muscle_metrics
    );
    return {
      ...scan,
      calibratedWeight: scan.calibratedWeight || weight,
      calibratedHeight: height,
      muscle_metrics: {
        ...scan.muscle_metrics,
        somatotype: calibrated.name,
        calibrated_height_cm: height,
        somatotype_scores: calibrated.scores,
      },
    };
  }
  return scan;
};

export const getScanHistory = async (userId?: string | number): Promise<ScanResult[]> => {
  const { key, isAuthenticated } = await getUserScopedKey(BASE_STORAGE_KEY, userId);
  let localHistory: ScanResult[] = [];

  clearLegacySharedScanKeys(isAuthenticated).catch(() => { });

  // 1. Read strictly from this user's own local cache
  try {
    const data = await AsyncStorage.getItem(key);
    if (data) {
      localHistory = JSON.parse(data) as ScanResult[];
    }
  } catch (err) {
    console.error('[BodyScanner] Failed to load scan history:', err);
  }

  if (localHistory.length > 0) {
    return localHistory.map(sanitizeScanResult);
  }

  if (!isAuthenticated) {
    return [];
  }

  // 2. Restore strictly from this authenticated user's cloud database records
  try {
    const deletedIds = await getDeletedScanIds(userId);
    const res = await api.get('/scans', { timeout: 4000 });
    if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
      const activeCloud = res.data.data.filter((dbScan: any) => {
        const sid = dbScan.scanId || `scan_${dbScan.id}`;
        const rawId = String(dbScan.id);
        return !deletedIds.includes(sid) && !deletedIds.includes(rawId) && !deletedIds.includes(`scan_${rawId}`);
      });

      if (activeCloud.length > 0) {
        const restored: ScanResult[] = activeCloud.map((dbScan: any) =>
          sanitizeScanResult({
            id: dbScan.scanId || `scan_${dbScan.id}`,
            scannedAt: dbScan.scannedAt || dbScan.createdAt,
            calibratedWeight: dbScan.calibratedWeight,
            calibratedHeight: dbScan.muscleMetrics?.calibrated_height_cm,
            posture: dbScan.postureData,
            muscle_metrics: dbScan.muscleMetrics,
            prescriptions: dbScan.prescriptions || [],
            silhouette_outline: [],
            key_joints: {},
          })
        );
        await AsyncStorage.setItem(key, JSON.stringify(restored)).catch(() => { });
        return restored;
      }
    }
  } catch {
    // Offline or unauthenticated
  }

  return [];
};

export const getLatestScan = async (userId?: string | number): Promise<ScanResult | null> => {
  const { key, isAuthenticated } = await getUserScopedKey(BASE_STORAGE_KEY, userId);

  // 1. Check user-scoped scan history first
  const history = await getScanHistory(userId);
  if (history.length > 0) return sanitizeScanResult(history[0]);

  if (!isAuthenticated) {
    return null;
  }

  // 2. Cloud database fallback scoped by JWT customer ID
  try {
    const deletedIds = await getDeletedScanIds(userId);
    const res = await api.get('/scans/latest', { timeout: 4000 });
    if (res.data?.data) {
      const dbScan = res.data.data;
      const sid = dbScan.scanId || `scan_${dbScan.id}`;
      const rawId = String(dbScan.id);
      if (deletedIds.includes(sid) || deletedIds.includes(rawId) || deletedIds.includes(`scan_${rawId}`)) {
        return null;
      }

      const restored: ScanResult = sanitizeScanResult({
        id: dbScan.scanId || `scan_${dbScan.id}`,
        scannedAt: dbScan.scannedAt || dbScan.createdAt,
        calibratedWeight: dbScan.calibratedWeight,
        calibratedHeight: dbScan.muscleMetrics?.calibrated_height_cm,
        posture: dbScan.postureData,
        muscle_metrics: dbScan.muscleMetrics,
        prescriptions: dbScan.prescriptions || [],
        silhouette_outline: [],
        key_joints: {},
      });
      await AsyncStorage.setItem(key, JSON.stringify([restored])).catch(() => { });
      return restored;
    }
  } catch { }

  return null;
};

export const deleteScan = async (
  scanId: string,
  userId?: string | number
): Promise<{
  remainingScans: ScanResult[];
  revertedWeight?: number;
  revertedUnit?: string;
  revertedSomatotype?: string;
}> => {
  let remainingScans: ScanResult[] = [];
  let revertedWeight: number | undefined;
  let revertedUnit = 'kg';
  let revertedSomatotype: string | undefined;

  try {
    const { key, isAuthenticated } = await getUserScopedKey(BASE_STORAGE_KEY, userId);
    const history = await getScanHistory(userId);
    const wasLatest = history.length > 0 && history[0].id === scanId;
    const filtered = history.filter((s) => s.id !== scanId);
    remainingScans = filtered;
    await AsyncStorage.setItem(key, JSON.stringify(filtered));
    await clearLegacySharedScanKeys(isAuthenticated);

    // If we just deleted the latest active scan, revert to the now-latest scan or onboarding baseline
    if (wasLatest) {
      if (filtered.length > 0) {
        const nextScan = filtered[0];
        revertedWeight =
          nextScan.calibratedWeight ??
          (nextScan.muscle_metrics
            ? Number(
              (
                nextScan.muscle_metrics.estimated_lean_mass_kg +
                nextScan.muscle_metrics.estimated_fat_mass_kg
              ).toFixed(1)
            )
            : undefined);
        revertedUnit = nextScan.weightUnit || 'kg';
        if (nextScan.muscle_metrics?.somatotype) {
          revertedSomatotype = nextScan.muscle_metrics.somatotype.split(' ')[0];
        }
      } else {
        // All scans were removed; revert to onboarding baseline
        let baseWeight: number | undefined;
        let baseUnit = 'kg';
        let baseSoma = 'Mesomorph';

        const baseKey = `@fitsense_baseline_biometrics_${userId || 'default'}`;
        try {
          const rawBase = await AsyncStorage.getItem(baseKey);
          if (rawBase) {
            const parsed = JSON.parse(rawBase);
            if (parsed.weight) baseWeight = Number(parsed.weight);
            if (parsed.weightUnit) baseUnit = parsed.weightUnit;
            if (parsed.somatotype) baseSoma = parsed.somatotype;
          }
        } catch { }

        if (!baseWeight) {
          const draft: any = await readOnboardingDraft(userId).catch(() => ({}));
          if (draft.weight) {
            baseWeight = Number(draft.weight);
            baseUnit = draft.weightUnit || 'kg';
            baseSoma = draft.somatotype ? String(draft.somatotype).split(' ')[0] : 'Mesomorph';
          }
        }

        // Final resilient default: baseline weight & phenotype
        revertedWeight = baseWeight || 57;
        revertedUnit = baseUnit;
        revertedSomatotype = baseSoma || 'Mesomorph';
      }

      if (revertedWeight !== undefined) {
        const payload: any = {
          weight: revertedWeight,
          weightUnit: revertedUnit,
          somatotype: revertedSomatotype,
        };

        try {
          await api.post('/auth/onboarding', payload).catch(async () => {
            await api.put('/auth/profile', payload).catch(() => { });
          });
          DeviceEventEmitter.emit('profile_updated', payload);
        } catch (syncErr) {
          console.warn('[BodyScanner] Failed to sync reverted weight to backend:', syncErr);
        }
      }
    }
  } catch (err) {
    console.error('[BodyScanner] Failed to delete scan:', err);
  }

  try {
    await markScanAsDeleted(scanId, userId);
    await api.delete(`/scans/${scanId}`);
  } catch { }

  return { remainingScans, revertedWeight, revertedUnit, revertedSomatotype };
};

export const clearScanHistory = async (userId?: string | number): Promise<void> => {
  try {
    const history = await getScanHistory(userId);
    for (const s of history) {
      await markScanAsDeleted(s.id, userId);
    }
    const { key, isAuthenticated } = await getUserScopedKey(BASE_STORAGE_KEY, userId);
    await AsyncStorage.removeItem(key);
    await clearLegacySharedScanKeys(isAuthenticated);

    let baseWeight = 57;
    let baseUnit = 'kg';
    let baseSoma = 'Mesomorph';

    const baseKey = `@fitsense_baseline_biometrics_${userId || 'default'}`;
    try {
      const rawBase = await AsyncStorage.getItem(baseKey);
      if (rawBase) {
        const parsed = JSON.parse(rawBase);
        if (parsed.weight) baseWeight = Number(parsed.weight);
        if (parsed.weightUnit) baseUnit = parsed.weightUnit;
        if (parsed.somatotype) baseSoma = parsed.somatotype;
      }
    } catch { }

    const payload: any = {
      weight: baseWeight,
      weightUnit: baseUnit,
      somatotype: baseSoma,
    };
    await api.post('/auth/onboarding', payload).catch(async () => {
      await api.put('/auth/profile', payload).catch(() => { });
    });
    DeviceEventEmitter.emit('profile_updated', payload);
  } catch (err) {
    console.error('[BodyScanner] Failed to clear scan history:', err);
  }
};

export const compareScans = (older: ScanResult, newer: ScanResult) => {
  return {
    postureScoreDelta: newer.posture.score - older.posture.score,
    leanMassDelta:
      newer.muscle_metrics.estimated_lean_mass_kg - older.muscle_metrics.estimated_lean_mass_kg,
    vTaperDelta:
      newer.muscle_metrics.v_taper_ratio - older.muscle_metrics.v_taper_ratio,
    armSymmetryDelta:
      newer.muscle_metrics.arm_symmetry_score - older.muscle_metrics.arm_symmetry_score,
    daysApart: Math.max(
      1,
      Math.round(
        (new Date(newer.scannedAt).getTime() - new Date(older.scannedAt).getTime()) /
        (1000 * 60 * 60 * 24)
      )
    ),
  };
};

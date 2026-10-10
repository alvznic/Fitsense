/**
 * FitSense Body & Posture Scanner Service
 * Communicates with Python AI Engine and manages local scan history.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const STORAGE_KEY = '@fitsense_body_scans_v1';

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
}

export interface ScanResult {
  id: string;
  scannedAt: string;
  posture: PostureData;
  muscle_metrics: MuscleMetrics;
  silhouette_outline: number[][]; // [x, y] normalized coordinates
  key_joints: Record<string, [number, number]>;
  prescriptions: CorrectivePrescription[];
}

/**
 * Determine Python AI Engine HTTP endpoint.
 */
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
      // fallback
    }
  }
  return 'https://fit-sense-mobile-app.onrender.com';
};

/**
 * Send full body photo (and optional side profile) to AI Engine for posture, muscle symmetry, and body type analysis.
 */
export const performBodyScan = async (
  imageBase64: string,
  sideImageBase64?: string,
  weightKg = 70,
  heightCm = 175,
  gender = 'male'
): Promise<ScanResult> => {
  const baseUrl = getAiEngineHttpUrl();
  const endpoint = `${baseUrl}/api/v1/scan/posture`;

  console.log(`[BodyScanner] Sending scan request to ${endpoint} (360 dual-angle: ${!!sideImageBase64})`);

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
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );

  if (!response.data.success) {
    throw new Error(response.data.error || 'Body scan analysis failed.');
  }

  const result: ScanResult = {
    ...response.data,
    id: `scan_${Date.now()}`,
    scannedAt: new Date().toISOString(),
  };

  // Persist locally
  await saveScanResult(result);

  return result;
};

/**
 * Save scan result to AsyncStorage.
 */
export const saveScanResult = async (result: ScanResult): Promise<void> => {
  try {
    const existing = await getScanHistory();
    const updated = [result, ...existing];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('[BodyScanner] Failed to save scan to storage:', err);
  }
};

/**
 * Retrieve all saved scans (newest first).
 */
export const getScanHistory = async (): Promise<ScanResult[]> => {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    return JSON.parse(data) as ScanResult[];
  } catch (err) {
    console.error('[BodyScanner] Failed to load scan history:', err);
    return [];
  }
};

/**
 * Get the most recent scan result.
 */
export const getLatestScan = async (): Promise<ScanResult | null> => {
  const history = await getScanHistory();
  return history.length > 0 ? history[0] : null;
};

/**
 * Compare two scans to compute month-over-month progression deltas.
 */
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

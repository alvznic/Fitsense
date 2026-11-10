import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { getUser } from './auth';
import { api } from './api';

const BASE_STORAGE_KEY = '@fitsense_body_scans_v1';

export const getScopedStorageKey = async (userId?: string | number): Promise<string> => {
  if (userId) {
    return `${BASE_STORAGE_KEY}_${userId}`;
  }
  try {
    const user = await getUser();
    const identifier = user?.id || user?.email;
    if (identifier) {
      return `${BASE_STORAGE_KEY}_${identifier}`;
    }
  } catch {}
  return `${BASE_STORAGE_KEY}_guest`;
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
  return 'http://192.168.1.5:8000';
};

export const performBodyScan = async (
  imageBase64: string,
  sideImageBase64?: string,
  weightKg = 70,
  heightCm = 175,
  gender = 'male'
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

  const result: ScanResult = {
    ...response.data,
    id: `scan_${Date.now()}`,
    scannedAt: new Date().toISOString(),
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
    const key = await getScopedStorageKey(userId);
    let existing: ScanResult[] = [];
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw) existing = JSON.parse(raw);
    } catch {}

    const updated = [result, ...existing.filter((s) => s.id !== result.id)];
    
    // Save to user-scoped key, legacy key, and global latest key to ensure 100% retrieval reliability
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    await AsyncStorage.setItem('@fitsense_body_scans_v1_latest', JSON.stringify(result)).catch(() => {});
    await AsyncStorage.setItem(BASE_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  } catch (err) {
    console.error('[BodyScanner] Failed to save scan to storage:', err);
  }

  // Cloud database sync in background (non-blocking)
  try {
    api.post('/scans', {
      scanId: result.id,
      postureScore: result.posture.score,
      postureData: result.posture,
      muscleMetrics: result.muscle_metrics,
      prescriptions: result.prescriptions || [],
      scannedAt: result.scannedAt,
    }).catch((dbErr) => {
      console.log('[BodyScanner] Cloud DB sync notice:', dbErr?.message || dbErr);
    });
  } catch {}
};

export const getScanHistory = async (userId?: string | number): Promise<ScanResult[]> => {
  const key = await getScopedStorageKey(userId);
  let localHistory: ScanResult[] = [];

  // 1. Try user-scoped storage key
  try {
    const data = await AsyncStorage.getItem(key);
    if (data) {
      localHistory = JSON.parse(data) as ScanResult[];
    }
  } catch (err) {
    console.error('[BodyScanner] Failed to load scan history:', err);
  }

  if (localHistory.length > 0) {
    return localHistory;
  }

  // 2. Fallback to guest storage key
  try {
    const guestData = await AsyncStorage.getItem(`${BASE_STORAGE_KEY}_guest`);
    if (guestData) {
      const parsed = JSON.parse(guestData) as ScanResult[];
      if (parsed.length > 0) return parsed;
    }
  } catch {}

  // 3. Fallback to legacy base storage key
  try {
    const legacyData = await AsyncStorage.getItem(BASE_STORAGE_KEY);
    if (legacyData) {
      const parsed = JSON.parse(legacyData) as ScanResult[];
      if (parsed.length > 0) return parsed;
    }
  } catch {}

  // 4. Fallback to latest scan cache
  try {
    const latestData = await AsyncStorage.getItem('@fitsense_body_scans_v1_latest');
    if (latestData) {
      const parsed = JSON.parse(latestData) as ScanResult;
      if (parsed?.id) return [parsed];
    }
  } catch {}

  // 5. If local storage is empty, restore history from cloud database
  try {
    const res = await api.get('/scans', { timeout: 4000 });
    if (res.data?.data && Array.isArray(res.data.data) && res.data.data.length > 0) {
      const restored: ScanResult[] = res.data.data.map((dbScan: any) => ({
        id: dbScan.scanId || `scan_${dbScan.id}`,
        scannedAt: dbScan.scannedAt || dbScan.createdAt,
        posture: dbScan.postureData,
        muscle_metrics: dbScan.muscleMetrics,
        prescriptions: dbScan.prescriptions || [],
        silhouette_outline: [],
        key_joints: {},
      }));
      await AsyncStorage.setItem(key, JSON.stringify(restored)).catch(() => {});
      return restored;
    }
  } catch {
    // Offline or unauthenticated
  }

  return [];
};

export const getLatestScan = async (userId?: string | number): Promise<ScanResult | null> => {
  // 1. Check global latest scan cache directly
  try {
    const latestData = await AsyncStorage.getItem('@fitsense_body_scans_v1_latest');
    if (latestData) {
      const parsed = JSON.parse(latestData) as ScanResult;
      if (parsed?.id && parsed.posture) return parsed;
    }
  } catch {}

  // 2. Check scan history fallbacks
  const history = await getScanHistory(userId);
  if (history.length > 0) return history[0];

  // 3. Cloud database fallback
  try {
    const res = await api.get('/scans/latest', { timeout: 4000 });
    if (res.data?.data) {
      const dbScan = res.data.data;
      const restored: ScanResult = {
        id: dbScan.scanId || `scan_${dbScan.id}`,
        scannedAt: dbScan.scannedAt || dbScan.createdAt,
        posture: dbScan.postureData,
        muscle_metrics: dbScan.muscleMetrics,
        prescriptions: dbScan.prescriptions || [],
        silhouette_outline: [],
        key_joints: {},
      };
      const key = await getScopedStorageKey(userId);
      await AsyncStorage.setItem(key, JSON.stringify([restored])).catch(() => {});
      return restored;
    }
  } catch {}

  return null;
};

export const deleteScan = async (scanId: string, userId?: string | number): Promise<void> => {
  try {
    const key = await getScopedStorageKey(userId);
    const history = await getScanHistory(userId);
    const filtered = history.filter((s) => s.id !== scanId);
    await AsyncStorage.setItem(key, JSON.stringify(filtered));
  } catch (err) {
    console.error('[BodyScanner] Failed to delete scan:', err);
  }

  try {
    await api.delete(`/scans/${scanId}`);
  } catch {}
};

export const clearScanHistory = async (userId?: string | number): Promise<void> => {
  try {
    const key = await getScopedStorageKey(userId);
    await AsyncStorage.removeItem(key);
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

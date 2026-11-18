import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, ScrollView, StatusBar, DeviceEventEmitter, Alert } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../services/api';
import { wsService, FeedbackData } from '../../../services/websocket';
import { HUD } from '../../../components/HUD';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { markSetCompleted, getCompletedSets } from '../../../services/workoutChecklist';
import { estimateCompletedBurn } from '../../../services/exerciseCalorie';
import {
    NON_VIOLATION_LABELS,
    ViolationSummaryItem,
    resolveViolationDetails,
} from '../../../constants/formViolations';
import { ExerciseDetailModal } from '../../../components/workout/ExerciseDetailModal';
import {
    getExerciseDetails,
    fetchReferenceVideos,
    fetchExerciseImages,
    resolveTrackerModelId,
} from '../../../services/exerciseCatalog';

// Helper to get exercise details from ID
const getExerciseMeta = (id: string) => {
    const map: Record<string, { title: string, shadowColor: string }> = {
        'bicep_curl': { title: 'DUMBBELL BICEP CURLS', shadowColor: '#00F0FF' },
        'dumbbell_bicep_curls': { title: 'DUMBBELL BICEP CURLS', shadowColor: '#00F0FF' },
        'barbell_bicep_curls': { title: 'BARBELL BICEP CURLS', shadowColor: '#0284C7' },
        'barbell_bicep_curl': { title: 'BARBELL BICEP CURLS', shadowColor: '#0284C7' },
        'barbell_curl': { title: 'BARBELL BICEP CURLS', shadowColor: '#0284C7' },
        'resistance_band_bicep_curls': { title: 'RESISTANCE BAND BICEP CURLS', shadowColor: '#0EA5E9' },
        'resistance_band_bicep_curl': { title: 'RESISTANCE BAND BICEP CURLS', shadowColor: '#0EA5E9' },
        'resistance_band_curl': { title: 'RESISTANCE BAND BICEP CURLS', shadowColor: '#0EA5E9' },
        'lateral_raise': { title: 'DUMBBELL LATERAL RAISES', shadowColor: '#FF0055' },
        'dumbbell_lateral_raises': { title: 'DUMBBELL LATERAL RAISES', shadowColor: '#FF0055' },
        'resistance_band_lateral_raises': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'resistance_band_lateral_raise': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'band_lateral_raises': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'band_lateral_raise': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'lateral_raise_resistance_band': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'lateral_raises_resistance_band': { title: 'RESISTANCE BAND LATERAL RAISES', shadowColor: '#FF0055' },
        'shoulder_press': { title: 'DUMBBELL SHOULDER PRESS', shadowColor: '#7000FF' },
        'dumbbell_shoulder_press': { title: 'DUMBBELL SHOULDER PRESS', shadowColor: '#7000FF' },
        'kettlebell_overhead_press': { title: 'KETTLEBELL OVERHEAD PRESS', shadowColor: '#F43F5E' },
        'resistance_band_shoulder_press': { title: 'RESISTANCE BAND SHOULDER PRESS', shadowColor: '#7000FF' },
        'resistance_band_shoulder_pres': { title: 'RESISTANCE BAND SHOULDER PRESS', shadowColor: '#7000FF' },
        'band_shoulder_press': { title: 'RESISTANCE BAND SHOULDER PRESS', shadowColor: '#7000FF' },
        'shoulder_press_resistance_band': { title: 'RESISTANCE BAND SHOULDER PRESS', shadowColor: '#7000FF' },
        'shoulder_presses_resistance_band': { title: 'RESISTANCE BAND SHOULDER PRESS', shadowColor: '#7000FF' },
        'pushup': { title: 'BODYWEIGHT PUSH-UPS', shadowColor: '#FFB800' },
        'bodyweight_push_ups': { title: 'BODYWEIGHT PUSH-UPS', shadowColor: '#FFB800' },
        'bodyweight_squats': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
        'squat': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
        'dumbbell_goblet_squats': { title: 'DUMBBELL GOBLET SQUATS', shadowColor: '#FF0055' },
        'dumbbell_goblet_squat': { title: 'DUMBBELL GOBLET SQUATS', shadowColor: '#FF0055' },
        'goblet_squats_dumbbell': { title: 'DUMBBELL GOBLET SQUATS', shadowColor: '#FF0055' },
        'goblet_squats': { title: 'DUMBBELL GOBLET SQUATS', shadowColor: '#FF0055' },
        'goblet_squats_kettlebell': { title: 'GOBLET SQUATS KETTLEBELL', shadowColor: '#F43F5E' },
        'kettlebell_goblet_squats': { title: 'GOBLET SQUATS KETTLEBELL', shadowColor: '#F43F5E' },
        'deadlift': { title: 'BARBELL DEADLIFT', shadowColor: '#10B981' },
        'barbell_deadlift': { title: 'BARBELL DEADLIFT', shadowColor: '#10B981' },
        'dumbbell_deadlift': { title: 'DUMBBELL DEADLIFT', shadowColor: '#10B981' },
        'kettlebell_deadlift': { title: 'KETTLEBELL DEADLIFT', shadowColor: '#10B981' },
        'dumbbell_shrugs': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
        'dumbbell_shrug': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
        'shrug': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
        'bodyweight_calf_raises': { title: 'BODYWEIGHT CALF RAISES', shadowColor: '#14B8A6' },
        'dumbbell_calf_raises': { title: 'DUMBBELL CALF RAISES', shadowColor: '#14B8A6' },
        'kettlebell_calf_raises': { title: 'KETTLEBELL CALF RAISES', shadowColor: '#14B8A6' },
        'calf_raises': { title: 'BODYWEIGHT CALF RAISES', shadowColor: '#14B8A6' },
        'calf_raise': { title: 'BODYWEIGHT CALF RAISES', shadowColor: '#14B8A6' },
    };
    return map[id] || { title: 'WORKOUT', shadowColor: '#00F0FF' };
};

const defaultRepsMap: Record<string, number> = {
    'bicep_curl': 12,
    'dumbbell_bicep_curls': 12,
    'barbell_bicep_curls': 10,
    'barbell_bicep_curl': 10,
    'barbell_curl': 10,
    'resistance_band_bicep_curls': 15,
    'resistance_band_bicep_curl': 15,
    'resistance_band_curl': 15,
    'lateral_raise': 15,
    'dumbbell_lateral_raises': 15,
    'resistance_band_lateral_raises': 15,
    'resistance_band_lateral_raise': 15,
    'band_lateral_raises': 15,
    'band_lateral_raise': 15,
    'lateral_raise_resistance_band': 15,
    'lateral_raises_resistance_band': 15,
    'shoulder_press': 10,
    'dumbbell_shoulder_press': 10,
    'kettlebell_overhead_press': 10,
    'resistance_band_shoulder_press': 12,
    'resistance_band_shoulder_pres': 12,
    'band_shoulder_press': 12,
    'shoulder_press_resistance_band': 12,
    'shoulder_presses_resistance_band': 12,
    'pushup': 15,
    'bodyweight_push_ups': 15,
    'bodyweight_squats': 15,
    'squat': 15,
    'dumbbell_goblet_squats': 12,
    'dumbbell_goblet_squat': 12,
    'goblet_squats_dumbbell': 12,
    'goblet_squats': 12,
    'goblet_squats_kettlebell': 12,
    'kettlebell_goblet_squats': 12,
    'deadlift': 8,
    'barbell_deadlift': 8,
    'dumbbell_deadlift': 10,
    'kettlebell_deadlift': 12,
    'dumbbell_shrugs': 12,
    'dumbbell_shrug': 12,
    'shrug': 12,
    'bodyweight_calf_raises': 15,
    'dumbbell_calf_raises': 15,
    'kettlebell_calf_raises': 15,
    'calf_raises': 15,
    'calf_raise': 15,
    'barbell_bent_over_row': 10,
    'dumbbell_bent_over_row': 10,
    'dumbbell_rows': 10,
    'kettlebell_rows': 10,
    'dumbbell_skull_crushers': 12,
    'skull_crushers': 12,
    'kettlebell_tricep_extensions': 12,
    'tricep_extensions': 12,
    'forward_lunges': 12,
    'dumbbell_forward_lunges': 12,
    'walking_lunges': 12,
    'reverse_lunges': 12,
    'bulgarian_split_squats': 10,
    'bodyweight_bulgarian_split_squats': 10,
    'kettlebell_bulgarian_split_squats': 10,
    'kettlebell_swings': 15,
    'push_ups': 12,
    'pull_ups': 8,
    'russian_twists': 20,
    'kettlebell_russian_twists': 20,
    'triceps_dips': 12,
    'barbell_romanian_deadlift': 10,
    'dumbbell_romanian_deadlifts': 10,
    'kettlebell_romanian_deadlift': 10,
    'barbell_bench_press': 10,
    'dumbbell_bench_press': 10,
    'banded_face_pulls': 15,
    'banded_pull_aparts': 15,
    'banded_push_downs': 12,
    'banded_glute_bridges': 15,
    'dumbbell_pullover': 10,
    'bodyweight_plank': 6,
    'plank': 6,
    'bodyweight_crunches': 15,
    'crunches': 15,
    'bicycle_crunches': 20,
    'bodyweight_bicycle_crunches': 20,
    'mountain_climbers': 20,
    'bodyweight_mountain_climbers': 20,
    'bodyweight_jumping_jacks': 25,
    'jumping_jacks': 25,
};

export type { ViolationSummaryItem };

export interface SetResultRecord {
    setNumber: number;
    repsCompleted: number;
    targetReps: number;
    durationSecs: number;
    performedAt: string;
    accuracyScore: number;
    violations?: ViolationSummaryItem[];
}

export interface PostTrackingSummary {
    exerciseName: string;
    totalReps: number;
    setsCompleted: number;
    targetSets: number;
    durationSecs: number;
    energyKcal: number;
    averageAccuracy: number;
    violations: ViolationSummaryItem[];
    setRecords: SetResultRecord[];
}

export default function WorkoutTrackingScreen() {
    const {
        id,
        planId,
        planName,
        exerciseId,
        exerciseName,
        targetReps: paramTargetReps,
        targetSets: paramTargetSets,
        setIndex: paramSetIndex,
        setKey: paramSetKey,
        restSecs: paramRestSecs,
        showGuide: paramShowGuide,
    } = useLocalSearchParams<{
        id: string;
        planId?: string;
        planName?: string;
        exerciseId?: string;
        exerciseName?: string;
        targetReps?: string;
        targetSets?: string;
        setIndex?: string;
        setKey?: string;
        restSecs?: string;
        showGuide?: string;
    }>();

    const router = useRouter();
    const resolvedModelId = useMemo(() => {
        const cleanId = String(id || '').toLowerCase().trim();
        const cleanName = String(exerciseName || '').toLowerCase().trim();
        return resolveTrackerModelId(`${cleanId} ${cleanName}`.trim());
    }, [id, exerciseName]);
    const exercise = getExerciseMeta(resolvedModelId);
    const displayName = exerciseName || exercise.title;
    const resolvedModelIdRef = useRef(resolvedModelId);
    useEffect(() => {
        resolvedModelIdRef.current = resolvedModelId;
    }, [resolvedModelId]);

    const [referenceVideosVersion, setReferenceVideosVersion] = useState(0);
    const guideExerciseDetail = useMemo(() => {
        void referenceVideosVersion;
        return getExerciseDetails(displayName || resolvedModelId);
    }, [displayName, resolvedModelId, referenceVideosVersion]);
    const [isGuideVisible, setIsGuideVisible] = useState<boolean>(paramShowGuide === '1');
    const routeGuideKey = `${paramShowGuide || ''}|${exerciseId || ''}|${id || ''}`;
    const [syncedGuideKey, setSyncedGuideKey] = useState(routeGuideKey);
    if (routeGuideKey !== syncedGuideKey) {
        setSyncedGuideKey(routeGuideKey);
        if (paramShowGuide === '1') {
            setIsGuideVisible(true);
        } else if (paramShowGuide === '0') {
            setIsGuideVisible(false);
        }
    }
    const [isGuidePausedMidSet, setIsGuidePausedMidSet] = useState<boolean>(false);
    const wasTrackingBeforeGuideRef = useRef<boolean>(false);
    const guidePauseStartedAtRef = useRef<number | null>(null);

    useEffect(() => {
        Promise.all([
            fetchReferenceVideos().catch(() => { }),
            fetchExerciseImages().catch(() => { }),
        ]).then(() => {
            setReferenceVideosVersion((v) => v + 1);
        });
    }, [displayName, resolvedModelId]);

    const handleSafeBack = async () => {
        Speech.stop();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });

        // Ensure completed sets meeting the 80% threshold are saved before leaving
        const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
        const hasQualifyingPastSets = setRecordsRef.current.some(r => r.repsCompleted >= minSetReps);
        const hasQualifyingCurrentReps = repsInCurrentSet >= minSetReps;
        if (!hasSavedSessionRef.current && (hasQualifyingPastSets || hasQualifyingCurrentReps)) {
            await persistWorkoutSession();
        }

        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/(customers)/(tabs)/workouts');
        }
    };

    // Target Reps and Sets
    const targetReps = paramTargetReps ? parseInt(paramTargetReps, 10) : (defaultRepsMap[resolvedModelId] || 12);
    const totalSets = paramTargetSets ? parseInt(paramTargetSets, 10) : 4;
    const initialSetIndex = paramSetIndex ? parseInt(paramSetIndex, 10) : 0;

    // Rest Time Configuration
    const defaultRestSecs = paramRestSecs ? Math.max(10, parseInt(String(paramRestSecs), 10)) : 60;
    const [restRemaining, setRestRemaining] = useState<number | null>(null);
    const [activeRestDuration, setActiveRestDuration] = useState<number>(defaultRestSecs);
    const [isResting, setIsResting] = useState<boolean>(false);

    useEffect(() => {
        if (!isResting && restRemaining === null) {
            setActiveRestDuration(defaultRestSecs);
        }
    }, [defaultRestSecs]);

    // Safety unmount persistence: ensure completed sets are never lost if screen unmounts
    useEffect(() => {
        return () => {
            const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
            const hasQualifyingPastSets = setRecordsRef.current.some(r => r.repsCompleted >= minSetReps);
            const hasQualifyingCurrentReps = repsInCurrentSet >= minSetReps;
            if (!hasSavedSessionRef.current && (hasQualifyingPastSets || hasQualifyingCurrentReps)) {
                persistWorkoutSession();
            }
        };
    }, []);

    const [currentSetIndex, setCurrentSetIndex] = useState(initialSetIndex);

    useEffect(() => {
        if (paramSetIndex !== undefined) {
            const parsed = parseInt(paramSetIndex, 10);
            if (!isNaN(parsed)) {
                setCurrentSetIndex(parsed);
                setIsSetCompleted(false);
            }
        }
    }, [paramSetIndex]);
    const [setBaseReps, setSetBaseReps] = useState(0);
    const [isSetCompleted, setIsSetCompleted] = useState(false);
    const [totalSessionReps, setTotalSessionReps] = useState(0);

    // Track completed checklist sets to accurately evaluate overall exercise progress
    const [completedChecklistMap, setCompletedChecklistMap] = useState<Record<string, boolean>>({});

    useEffect(() => {
        getCompletedSets().then((map) => {
            if (map) setCompletedChecklistMap(map);
        }).catch(() => { });
    }, [currentSetIndex, isSetCompleted]);

    // Per-Set Historical Telemetry Records
    const [setRecords, setSetRecords] = useState<SetResultRecord[]>([]);
    const setRecordsRef = useRef<SetResultRecord[]>([]);
    const workoutStartTimeRef = useRef<number | null>(null);
    const currentSetStartTimeRef = useRef<number | null>(null);
    const restEndTimeRef = useRef<number | null>(null);
    const currentSetConfidenceRef = useRef<number[]>([]);
    const [currentSetElapsedSecs, setCurrentSetElapsedSecs] = useState<number>(0);

    // Post-Tracking Live Analysis Modal State
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [summaryData, setSummaryData] = useState<PostTrackingSummary | null>(null);

    // Live Tracking Telemetry Accumulators (Strictly from AI engine stream)
    const isTrackingRef = useRef(false);
    const sessionViolationsRef = useRef<Map<string, ViolationSummaryItem>>(new Map());
    const currentSetViolationsRef = useRef<Map<string, ViolationSummaryItem>>(new Map());
    const activeViolationStateRef = useRef<Map<string, { isActive: boolean; missFrames: number; lastCountedAt: number }>>(new Map());
    const confidenceSamplesRef = useRef<number[]>([]);

    const snapshotViolationsMap = (source: Map<string, ViolationSummaryItem>): ViolationSummaryItem[] => {
        return Array.from(source.values())
            .map((v) => ({ ...v }))
            .sort((a, b) => b.count - a.count);
    };

    const resetCurrentSetViolations = () => {
        currentSetViolationsRef.current.clear();
        activeViolationStateRef.current.clear();
    };

    const { hasPermission, requestPermission } = useCameraPermission();
    const device = useCameraDevice('front');
    const photoOutput = usePhotoOutput();
    const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
    const cameraRef = useRef<any>(null);

    const [isTracking, setIsTracking] = useState(false);
    const [feedbackData, setFeedbackData] = useState<FeedbackData | null>(null);
    const [isConnected, setIsConnected] = useState(false);

    // Live Clock Interval for active set execution
    useEffect(() => {
        let interval: any;
        if (isTracking && currentSetStartTimeRef.current) {
            interval = setInterval(() => {
                const now = Date.now();
                const start = currentSetStartTimeRef.current || now;
                setCurrentSetElapsedSecs(Math.max(0, Math.floor((now - start) / 1000)));
            }, 500);
        } else if (!isTracking) {
            // Keep the final set elapsed time intact when paused/completed
        }
        return () => clearInterval(interval);
    }, [isTracking]);

    const [countdown, setCountdown] = useState<number | null>(null);
    const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

    // Current reps in the active set
    const repsInCurrentSet = Math.max(0, (feedbackData?.reps || 0) - setBaseReps);
    const minSetRepsForCompletion = Math.max(1, Math.ceil(targetReps * 0.8));
    const isCurrentSetFinished = repsInCurrentSet >= minSetRepsForCompletion || (isSetCompleted && setRecordsRef.current.some(r => r.setNumber === currentSetIndex + 1 && r.repsCompleted >= minSetRepsForCompletion));

    // Effective data for HUD (shows reps within this specific set)
    const effectiveFeedbackData = useMemo(() => {
        if (!feedbackData) return null;
        return {
            ...feedbackData,
            reps: repsInCurrentSet,
        };
    }, [feedbackData, repsInCurrentSet]);

    // Build Post-Tracking Summary strictly based on what was detected during this workout
    const buildPostTrackingSummary = (overrideRecords?: SetResultRecord[]): PostTrackingSummary => {
        const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
        const records = (overrideRecords && overrideRecords.length > 0)
            ? overrideRecords
            : (setRecordsRef.current.length > 0 ? setRecordsRef.current : setRecords);
        const totalDurationSecs = workoutStartTimeRef.current
            ? Math.max(1, Math.floor((Date.now() - workoutStartTimeRef.current) / 1000))
            : records.reduce((acc, r) => acc + r.durationSecs, 0);

        const qualifyingRecords = records.filter(r => r.repsCompleted >= minSetReps);
        const totalReps = records.length > 0
            ? records.reduce((acc, r) => acc + r.repsCompleted, 0)
            : Math.max(feedbackData?.reps || 0, repsInCurrentSet);

        // Calculate average accuracy from set records or streamed confidence samples
        let avgAcc = 88;
        if (records.length > 0) {
            avgAcc = Math.round(records.reduce((acc, r) => acc + r.accuracyScore, 0) / records.length);
        } else if (confidenceSamplesRef.current.length > 0) {
            const sum = confidenceSamplesRef.current.reduce((acc, val) => acc + val, 0);
            avgAcc = Math.round((sum / confidenceSamplesRef.current.length) * 100);
        } else if (feedbackData?.confidence) {
            avgAcc = Math.round(feedbackData.confidence * 100);
        }
        avgAcc = Math.min(100, Math.max(0, avgAcc));

        // Format detected violations strictly based on what was detected during session
        const detectedList: ViolationSummaryItem[] = [];
        sessionViolationsRef.current.forEach((val, key) => {
            const resolved = resolveViolationDetails(key, resolvedModelId, val.feedback);
            detectedList.push({
                key: resolved.key,
                title: resolved.title,
                count: val.count,
                feedback: resolved.feedback,
            });
        });
        detectedList.sort((a, b) => b.count - a.count);

        // Count all completed sets for this exercise across prior sets and current session
        let totalCompletedSetsCount = 0;
        for (let s = 0; s < totalSets; s++) {
            const doneInSession = qualifyingRecords.some(r => r.setNumber === s + 1);
            const donePrior = s < initialSetIndex || Boolean(completedChecklistMap[`${exerciseId}-${s}`]) || Boolean(completedChecklistMap[`${id}-${s}`]);
            if (doneInSession || donePrior) {
                totalCompletedSetsCount++;
            }
        }
        const setsCompleted = Math.min(totalSets, Math.max(qualifyingRecords.length, totalCompletedSetsCount));
        const maxAllowedReps = (targetReps && setsCompleted) ? setsCompleted * targetReps : ((totalSets && targetReps) ? totalSets * targetReps : null);
        const cappedReps = maxAllowedReps ? Math.min(totalReps, maxAllowedReps) : totalReps;
        const burnEstimate = estimateCompletedBurn(displayName, setsCompleted, totalSets, targetReps);
        const energyKcal = burnEstimate.completedKcal;

        return {
            exerciseName: displayName,
            totalReps: cappedReps,
            setsCompleted,
            targetSets: totalSets,
            durationSecs: totalDurationSecs,
            energyKcal,
            averageAccuracy: avgAcc,
            violations: detectedList,
            setRecords: records,
        };
    };

    const hasSavedSessionRef = useRef(false);

    // Guaranteed session persistence helper: saves all qualifying sets to backend database
    const persistWorkoutSession = async (overrideRecords?: SetResultRecord[]) => {
        const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
        const recordsToSave = (overrideRecords && overrideRecords.length > 0)
            ? overrideRecords
            : (setRecordsRef.current.length > 0 ? setRecordsRef.current : setRecords);

        let finalRecords = [...recordsToSave];
        // Only include active current set if it reached at least 80% of target reps
        if (repsInCurrentSet >= minSetReps && !finalRecords.some(r => r.setNumber === currentSetIndex + 1)) {
            const now = Date.now();
            const setDuration = currentSetStartTimeRef.current
                ? Math.max(1, Math.round((now - currentSetStartTimeRef.current) / 1000))
                : Math.max(1, currentSetElapsedSecs);
            finalRecords.push({
                setNumber: currentSetIndex + 1,
                repsCompleted: repsInCurrentSet,
                targetReps: targetReps,
                durationSecs: setDuration,
                performedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                accuracyScore: 88,
                violations: snapshotViolationsMap(currentSetViolationsRef.current),
            });
            resetCurrentSetViolations();
            finalRecords.sort((a, b) => a.setNumber - b.setNumber);
            setRecordsRef.current = finalRecords;
            setSetRecords(finalRecords);
        }

        // STRICT 80% RULE: Discard any session that does not have at least one set meeting >= 80% reps
        const qualifyingRecords = finalRecords.filter(r => r.repsCompleted >= minSetReps);
        if (qualifyingRecords.length === 0) {
            console.log('[TRACKER] Discarding session: no set reached 80% reps threshold.');
            return;
        }

        if (hasSavedSessionRef.current) return;
        hasSavedSessionRef.current = true;

        for (const rec of qualifyingRecords) {
            const sIdx = rec.setNumber - 1;
            const recKey = exerciseId ? `${exerciseId}-${sIdx}` : `${id}-${sIdx}`;
            markSetCompleted(recKey);
        }

        const summary = buildPostTrackingSummary(qualifyingRecords);
        const exercisesPayload = qualifyingRecords.map((rec) => ({
            workoutExerciseId: exerciseId ? parseInt(exerciseId) : undefined,
            exerciseName: displayName,
            repsCompleted: rec.repsCompleted,
            accuracyScore: rec.accuracyScore,
            durationSecs: rec.durationSecs,
            violations: Array.isArray(rec.violations) ? rec.violations : [],
        }));

        try {
            await api.post('/workouts/sessions', {
                name: planName ? planName : `Quick Start: ${displayName}`,
                workoutPlanId: planId ? parseInt(planId) : undefined,
                durationSecs: summary.durationSecs,
                energyKcal: summary.energyKcal,
                averageAccuracy: summary.averageAccuracy,
                exercises: exercisesPayload,
            });
            console.log("Workout session saved to history with", exercisesPayload.length, "qualifying sets!");
            DeviceEventEmitter.emit('WORKOUTS_UPDATED');
        } catch (e) {
            console.error("Failed to save session:", e);
            hasSavedSessionRef.current = false;
        }
    };

    // Show Post-Tracking Live Form Analysis Result Modal & save to backend
    const handleShowTrackingResult = (overrideRecords?: SetResultRecord[]) => {
        setIsTracking(false);
        isTrackingRef.current = false;
        setCountdown(null);
        setIsResting(false);
        setRestRemaining(null);
        restEndTimeRef.current = null;
        Speech.stop();

        const activeRecords = (overrideRecords && overrideRecords.length > 0)
            ? overrideRecords
            : (setRecordsRef.current.length > 0 ? setRecordsRef.current : setRecords);
        const summary = buildPostTrackingSummary(activeRecords);
        setSummaryData(summary);
        setShowSummaryModal(true);

        persistWorkoutSession(activeRecords);
    };

    // Complete Current Set with accurate performance logging and rest countdown
    const handleCompleteCurrentSet = (overrideReps?: number) => {
        if (isSetCompleted) return;
        setIsSetCompleted(true);
        setIsTracking(false);
        isTrackingRef.current = false;

        const activeKey = exerciseId ? `${exerciseId}-${currentSetIndex}` : `${id}-${currentSetIndex}`;
        markSetCompleted(activeKey);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });

        // Calculate accurate duration of this specific set
        const now = Date.now();
        const setDuration = currentSetStartTimeRef.current
            ? Math.max(1, Math.round((now - currentSetStartTimeRef.current) / 1000))
            : Math.max(1, currentSetElapsedSecs);

        // Calculate set accuracy
        const samples = currentSetConfidenceRef.current;
        let setAccuracy = 88;
        if (samples.length > 0) {
            setAccuracy = Math.round((samples.reduce((a, b) => a + b, 0) / samples.length) * 100);
        } else if (feedbackData?.confidence) {
            setAccuracy = Math.round(feedbackData.confidence * 100);
        }
        setAccuracy = Math.min(100, Math.max(0, setAccuracy));

        const completedReps = overrideReps !== undefined ? overrideReps : repsInCurrentSet;
        const performedTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const completedSetViolations = snapshotViolationsMap(currentSetViolationsRef.current);
        resetCurrentSetViolations();

        const newRecord: SetResultRecord = {
            setNumber: currentSetIndex + 1,
            repsCompleted: completedReps,
            targetReps: targetReps,
            durationSecs: setDuration,
            performedAt: performedTimeStr,
            accuracyScore: setAccuracy,
            violations: completedSetViolations,
        };

        const updatedRecords = [
            ...setRecordsRef.current.filter(r => r.setNumber !== newRecord.setNumber),
            newRecord
        ].sort((a, b) => a.setNumber - b.setNumber);

        setRecordsRef.current = updatedRecords;
        setSetRecords(updatedRecords);

        const isLastSet = currentSetIndex + 1 >= totalSets;

        if (!isLastSet) {
            // Immediately start rest countdown so it counts down reliably
            const restDuration = activeRestDuration;
            restEndTimeRef.current = now + restDuration * 1000;
            setRestRemaining(restDuration);
            setIsResting(true);

            Speech.stop();
            Speech.speak(
                `Target reached! Set ${currentSetIndex + 1} completed in ${setDuration} seconds. Rest for ${restDuration} seconds.`,
                { language: 'en-US', rate: 1.05 }
            );
        } else {
            setIsResting(false);
            setRestRemaining(null);
            restEndTimeRef.current = null;

            Speech.stop();
            Speech.speak(`Target reached! All ${totalSets} sets completed! Fantastic job!`, {
                language: 'en-US',
                rate: 1.05,
            });

            handleShowTrackingResult(updatedRecords);
        }
    };

    // Auto-complete trigger when target reps are reached
    useEffect(() => {
        if (isTracking && repsInCurrentSet >= targetReps && !isSetCompleted) {
            handleCompleteCurrentSet();
        }
    }, [repsInCurrentSet, targetReps, isSetCompleted, isTracking]);

    // Proceed to next set
    const handleNextSet = () => {
        const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
        if (!isSetCompleted && repsInCurrentSet < minSetReps) {
            Alert.alert(
                'Set Incomplete',
                `Please complete at least ${minSetReps} reps (80% of target) of Set ${currentSetIndex + 1} before proceeding to the next set. (Current: ${repsInCurrentSet}/${targetReps} reps)`,
                [{ text: 'OK' }]
            );
            return;
        }

        const activeKey = exerciseId ? `${exerciseId}-${currentSetIndex}` : `${id}-${currentSetIndex}`;
        markSetCompleted(activeKey);
        setSetBaseReps(feedbackData?.reps || 0);
        setCurrentSetIndex(prev => prev + 1);
        setIsSetCompleted(false);
        setIsResting(false);
        setRestRemaining(null);
        restEndTimeRef.current = null;
        setActiveRestDuration(defaultRestSecs);
        currentSetStartTimeRef.current = null;
        currentSetConfidenceRef.current = [];
        resetCurrentSetViolations();
        setCurrentSetElapsedSecs(0);
        Speech.speak(`Starting Set ${currentSetIndex + 2}. Target is ${targetReps} reps.`, { rate: 1.1 });
        setCountdown(3);
    };

    // Skip Rest Action
    const handleSkipRest = () => {
        setIsResting(false);
        setRestRemaining(null);
        restEndTimeRef.current = null;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => { });
        Speech.stop();
        Speech.speak(`Rest skipped! Starting Set ${currentSetIndex + 2}.`, { rate: 1.1 });
        handleNextSet();
    };

    // Add +15 Seconds to Rest Action
    const handleAddRest = (seconds: number = 15) => {
        if (restEndTimeRef.current) {
            restEndTimeRef.current += seconds * 1000;
        } else {
            restEndTimeRef.current = Date.now() + ((restRemaining || activeRestDuration) + seconds) * 1000;
        }
        setRestRemaining(prev => (prev !== null ? prev + seconds : activeRestDuration + seconds));
        setActiveRestDuration(prev => prev + seconds);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    };

    // Rest Countdown Timer Effect using accurate timestamps (pauses cleanly while Guide is open)
    useEffect(() => {
        if (!isResting || isGuideVisible) return;

        const tick = () => {
            if (!restEndTimeRef.current) return;
            const diffMs = restEndTimeRef.current - Date.now();
            const remaining = Math.max(0, Math.ceil(diffMs / 1000));
            setRestRemaining(remaining);

            if (remaining <= 0) {
                setIsResting(false);
                setRestRemaining(null);
                restEndTimeRef.current = null;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => { });
                Speech.stop();
                Speech.speak(`Rest complete! Starting Set ${currentSetIndex + 2}.`, { rate: 1.1 });
                handleNextSet();
            }
        };

        tick();
        const interval = setInterval(tick, 500);
        return () => clearInterval(interval);
    }, [isResting, isGuideVisible, currentSetIndex]);

    const handleOpenGuide = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        Speech.stop();

        if (isTrackingRef.current) {
            wasTrackingBeforeGuideRef.current = true;
            setIsGuidePausedMidSet(true);
            guidePauseStartedAtRef.current = Date.now();
            isTrackingRef.current = false;
            setIsTracking(false);
        } else {
            wasTrackingBeforeGuideRef.current = false;
            setIsGuidePausedMidSet(false);
            guidePauseStartedAtRef.current = isResting ? Date.now() : null;
            if (countdown !== null) {
                setCountdown(null);
            }
        }

        fetchReferenceVideos()
            .then(() => {
                setReferenceVideosVersion((v) => v + 1);
            })
            .catch(() => { });
        setIsGuideVisible(true);
    };

    const handleCloseGuide = (shouldStartCountdown: boolean = false) => {
        setIsGuideVisible(false);
        const wasPausedMidSet = wasTrackingBeforeGuideRef.current;
        const pausedAt = guidePauseStartedAtRef.current;
        wasTrackingBeforeGuideRef.current = false;
        setIsGuidePausedMidSet(false);
        guidePauseStartedAtRef.current = null;

        const pausedDelta = pausedAt ? Math.max(0, Date.now() - pausedAt) : 0;

        if (wasPausedMidSet) {
            if (pausedDelta > 0) {
                if (currentSetStartTimeRef.current) {
                    currentSetStartTimeRef.current += pausedDelta;
                }
                if (workoutStartTimeRef.current) {
                    workoutStartTimeRef.current += pausedDelta;
                }
            }
            isTrackingRef.current = true;
            setIsTracking(true);
            return;
        }

        if (isResting && restEndTimeRef.current && pausedDelta > 0) {
            restEndTimeRef.current += pausedDelta;
        }

        if (shouldStartCountdown && !isTrackingRef.current && !isSetCompleted && countdown === null) {
            setCountdown(3);
        }
    };

    // Stop tracking helper
    const handleStopTracking = () => {
        setIsTracking(false);
        isTrackingRef.current = false;
        setCountdown(null);
        setIsResting(false);
        setRestRemaining(null);
        Speech.stop();
        setSessionStartTime(null);
    };

    // Safely end workout and show live tracking results if any exercise was tracked
    const handleEndWorkoutEarly = () => {
        const minSetReps = Math.max(1, Math.ceil(targetReps * 0.8));
        const hasQualifyingCurrentSet = repsInCurrentSet >= minSetReps;
        const hasQualifyingPastSets = setRecordsRef.current.some(r => r.repsCompleted >= minSetReps);

        if (hasQualifyingCurrentSet || hasQualifyingPastSets) {
            if (hasQualifyingCurrentSet && !isSetCompleted) {
                const activeKey = exerciseId ? `${exerciseId}-${currentSetIndex}` : `${id}-${currentSetIndex}`;
                markSetCompleted(activeKey);
                const now = Date.now();
                const setDuration = currentSetStartTimeRef.current
                    ? Math.max(1, Math.round((now - currentSetStartTimeRef.current) / 1000))
                    : Math.max(1, currentSetElapsedSecs);
                const setViolations = snapshotViolationsMap(currentSetViolationsRef.current);
                resetCurrentSetViolations();
                const currentRecord: SetResultRecord = {
                    setNumber: currentSetIndex + 1,
                    repsCompleted: repsInCurrentSet,
                    targetReps: targetReps,
                    durationSecs: setDuration,
                    performedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                    accuracyScore: 88,
                    violations: setViolations,
                };
                const updated = [
                    ...setRecordsRef.current.filter(r => r.setNumber !== currentRecord.setNumber),
                    currentRecord
                ].sort((a, b) => a.setNumber - b.setNumber);
                setRecordsRef.current = updated;
                setSetRecords(updated);
                handleShowTrackingResult(updated);
            } else {
                handleShowTrackingResult(setRecordsRef.current);
            }
        } else {
            // Strict 80% rule: do not record or save incomplete effort (< 80% reps)
            handleStopTracking();
            handleSafeBack();
        }
    };

    // Reset tracking counters and start new attempt
    const handleRetryExercise = () => {
        setShowSummaryModal(false);
        sessionViolationsRef.current.clear();
        confidenceSamplesRef.current = [];
        currentSetConfidenceRef.current = [];
        setRecordsRef.current = [];
        setSetRecords([]);
        workoutStartTimeRef.current = null;
        currentSetStartTimeRef.current = null;
        currentSetConfidenceRef.current = [];
        resetCurrentSetViolations();
        setCurrentSetElapsedSecs(0);
        setCurrentSetIndex(0);
        setSetBaseReps(feedbackData?.reps || 0);
        setIsSetCompleted(false);
        setIsResting(false);
        setRestRemaining(null);
        restEndTimeRef.current = null;
        setActiveRestDuration(defaultRestSecs);
        setCountdown(3);
    };

    // Countdown Timer Logic
    useEffect(() => {
        if (countdown === null || isGuideVisible) return;
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            setIsTracking(true);
            isTrackingRef.current = true;
            const now = Date.now();
            if (!workoutStartTimeRef.current) {
                workoutStartTimeRef.current = now;
            }
            currentSetStartTimeRef.current = now;
            currentSetConfidenceRef.current = [];
            resetCurrentSetViolations();
            setSessionStartTime(now);
            setCountdown(null);
        }
    }, [countdown, isGuideVisible]);

    // Manage WebSocket Connection
    const isAwaitingResponse = useRef(false);

    useEffect(() => {
        wsService.connect();
        setIsConnected(true);

        wsService.onMessage((data) => {
            setFeedbackData(data);
            isAwaitingResponse.current = false;

            // Only capture live detection metrics while actively tracking reps
            if (isTrackingRef.current && data) {
                if (typeof data.confidence === 'number' && data.confidence > 0) {
                    confidenceSamplesRef.current.push(data.confidence);
                    currentSetConfidenceRef.current.push(data.confidence);
                }

                const rawEntries: { label: string; feedback?: string }[] = [];
                if (Array.isArray(data.raw_labels) && data.raw_labels.length > 0) {
                    data.raw_labels.forEach((lbl: string, idx: number) => {
                        rawEntries.push({
                            label: lbl,
                            feedback: Array.isArray(data.feedbacks) ? data.feedbacks[idx] : undefined,
                        });
                    });
                } else if (data.raw_label) {
                    rawEntries.push({ label: data.raw_label, feedback: data.feedback });
                }

                const frameViolations = new Map<string, { title: string; feedback: string }>();
                rawEntries.forEach(({ label, feedback }) => {
                    const normalized = (label || '').toLowerCase().trim();
                    if (normalized && !NON_VIOLATION_LABELS.has(normalized) && !frameViolations.has(normalized)) {
                        const resolved = resolveViolationDetails(normalized, resolvedModelIdRef.current, feedback);
                        frameViolations.set(resolved.key, {
                            title: resolved.title,
                            feedback: resolved.feedback,
                        });
                    }
                });

                // Clear violations after 2 clean frames so brief transitions do not double-count one mistake.
                activeViolationStateRef.current.forEach((state, activeKey) => {
                    if (!frameViolations.has(activeKey)) {
                        const missFrames = state.missFrames + 1;
                        if (missFrames >= 2) {
                            activeViolationStateRef.current.set(activeKey, {
                                ...state,
                                isActive: false,
                                missFrames,
                            });
                        } else {
                            activeViolationStateRef.current.set(activeKey, { ...state, missFrames });
                        }
                    }
                });

                const now = Date.now();
                frameViolations.forEach((info, key) => {
                    const state = activeViolationStateRef.current.get(key);
                    const shouldCount = !state || !state.isActive || (now - state.lastCountedAt >= 2500);
                    if (shouldCount) {
                        activeViolationStateRef.current.set(key, {
                            isActive: true,
                            missFrames: 0,
                            lastCountedAt: now,
                        });
                        [currentSetViolationsRef.current, sessionViolationsRef.current].forEach((bucket) => {
                            const existing = bucket.get(key);
                            bucket.set(key, {
                                key,
                                title: info.title,
                                count: (existing?.count || 0) + 1,
                                feedback: info.feedback,
                            });
                        });
                        // Immediate tactile haptic warning vibration so user feels bad form alerts
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => { });
                    } else {
                        activeViolationStateRef.current.set(key, {
                            isActive: true,
                            missFrames: 0,
                            lastCountedAt: state.lastCountedAt,
                        });
                    }
                });
            }
        });

        return () => {
            wsService.disconnect();
            setIsConnected(false);
        };
    }, []);

    // Frame Capture Loop
    const isCapturing = useRef(false);

    useEffect(() => {
        let active = true;

        const captureFrame = async () => {
            if (!active || !isTracking || !isConnected) return;

            if (isCapturing.current || isAwaitingResponse.current) {
                if (active) setTimeout(captureFrame, 50);
                return;
            }

            isCapturing.current = true;
            try {
                const photoFile = await photoOutput.capturePhotoToFile({
                    qualityPrioritization: 'speed',
                    flashMode: 'off',
                    enableShutterSound: false
                } as any, {});

                if (photoFile && active) {
                    const manipResult = await ImageManipulator.manipulateAsync(
                        `file://${photoFile.filePath}`,
                        [{ resize: { width: 480 } }],
                        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
                    );

                    if (manipResult.base64) {
                        isAwaitingResponse.current = true;

                        setTimeout(() => {
                            if (isAwaitingResponse.current) {
                                console.log("Forcing frame unlock (Network Timeout)");
                                isAwaitingResponse.current = false;
                            }
                        }, 2000);

                        wsService.sendFrame(resolvedModelId, manipResult.base64);
                    }
                }
            } catch (e) {
                console.log("Failed to capture frame:", e);
                isAwaitingResponse.current = false;
            } finally {
                isCapturing.current = false;
            }

            if (active) {
                setTimeout(captureFrame, 30);
            }
        };

        if (isTracking && isConnected) {
            setTimeout(captureFrame, 30);
        }

        return () => {
            active = false;
        };
    }, [isTracking, isConnected, id]);

    // Handle Permissions
    useEffect(() => {
        if (!hasPermission) {
            requestPermission();
        }
    }, [hasPermission]);

    if (!hasPermission) {
        return (
            <View className="flex-1 justify-center bg-black">
                <Text className="text-white text-center mb-5">We need your permission to show the camera</Text>
                <TouchableOpacity className="bg-[#2196F3] p-4 mx-10 rounded-lg" onPress={requestPermission}>
                    <Text className="text-white text-center font-bold">Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (device == null) {
        return (
            <View className="flex-1 justify-center bg-black">
                <Text className="text-white text-center mb-5">No front camera found!</Text>
            </View>
        );
    }
    // Phase & Direction calculation for UI
    const rawState = feedbackData?.state?.toLowerCase() || '';
    const isDown = rawState.includes('down');
    const isUp = rawState.includes('up');
    const phaseArrow = isDown ? '↓' : isUp ? '↑' : '•';
    const phaseTitle = isDown ? 'Down' : isUp ? 'Up' : rawState ? (rawState.charAt(0).toUpperCase() + rawState.slice(1)) : 'Ready';

    // Form evaluation: good form vs wrong form (mistakes) vs idling
    const rawLabel = (feedbackData?.raw_label || '').toLowerCase();
    const rawFb = (feedbackData?.feedback || '').toLowerCase();
    const rawLabels = feedbackData?.raw_labels || [];

    const hasMistakeInLabels = rawLabels.some(l => {
        const s = l.toLowerCase();
        return s !== 'good_form' && s !== 'idling' && s !== '';
    });

    const isIdle = !isTracking || (rawLabel !== 'wrong_movement' && (rawLabel === 'idling' || rawFb.includes('ready') || rawFb.includes('position') || rawFb.includes('idling') || rawFb.includes('no pose')));
    const isExplicitGood = rawLabel === 'good_form' || rawFb.includes('good') || rawFb.includes('great');

    // Form is wrong if actively tracking, not idling, and either explicit mistake label or not good
    const isWrongForm = isTracking && !isIdle && (hasMistakeInLabels || (!isExplicitGood && (rawLabel !== '' || rawFb !== '')));
    const isGoodForm = isTracking && !isIdle && isExplicitGood && !hasMistakeInLabels;

    // Status Pill Text
    let statusText = 'Tracking ready · tap to start';
    if (countdown !== null) {
        statusText = `Starting in ${countdown}...`;
    } else if (isTracking) {
        if (isWrongForm) {
            statusText = feedbackData?.feedback ? `Form alert · ${feedbackData.feedback}` : 'Form alert · Adjust posture';
        } else if (isGoodForm) {
            statusText = 'Tracking on · Good form';
        } else {
            statusText = feedbackData?.feedback ? `Tracking on · ${feedbackData.feedback}` : 'Tracking on · Get in position';
        }
    }

    // Horizontal Reps Progress Math
    const repProgress = targetReps > 0 ? Math.min(100, Math.max(0, (repsInCurrentSet / targetReps) * 100)) : 0;

    return (
        <View className="flex-1 bg-black">
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
            <Camera
                ref={cameraRef}
                style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
                device={device}
                isActive={true}
                outputs={cameraOutputs}
                resizeMode="cover"
            />

            {/* Draw HUD on top of the camera */}
            {(isTracking || isSetCompleted) && (
                <View style={StyleSheet.absoluteFill as any} pointerEvents="none">
                    <HUD
                        data={effectiveFeedbackData}
                        isConnected={isConnected}
                        targetReps={targetReps}
                        currentSet={currentSetIndex + 1}
                        totalSets={totalSets}
                        isSetCompleted={isSetCompleted}
                    />
                </View>
            )}

            {/* Countdown Overlay */}
            {countdown !== null && countdown > 0 && (
                <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }]} pointerEvents="none">
                    <Text style={{ fontSize: 120, fontWeight: '900', color: 'white', textShadowColor: 'black', textShadowRadius: 10 }}>{countdown}</Text>
                </View>
            )}

            {/* Top Bar with Back Button, Exercise Info, and Options */}
            <View className="absolute top-[48px] left-4 right-4 z-20">
                <View className="flex-row items-center justify-between">
                    {/* Circular Back Button */}
                    <TouchableOpacity
                        className="w-11 h-11 rounded-full items-center justify-center shadow-lg"
                        style={{ backgroundColor: 'rgba(0, 0, 0, 0.40)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.15)' }}
                        activeOpacity={0.8}
                        onPress={handleEndWorkoutEarly}
                    >
                        <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
                    </TouchableOpacity>

                    {/* Exercise Title and Set / Reps Subtitle - 100% Fully Visible, Fluid & Responsive */}
                    <View className="items-center justify-center flex-1 mx-2 px-1">
                        <Text
                            className="text-white text-sm sm:text-base font-black uppercase tracking-wide text-center leading-snug"
                            numberOfLines={2}
                            adjustsFontSizeToFit={true}
                            minimumFontScale={0.8}
                        >
                            {displayName}
                        </Text>
                        <Text className="text-slate-300 text-xs font-semibold text-center mt-0.5">
                            Set {currentSetIndex + 1} of {totalSets} · {targetReps} reps · ⏱️ {Math.floor(currentSetElapsedSecs / 60).toString().padStart(2, '0')}:{(currentSetElapsedSecs % 60).toString().padStart(2, '0')}
                        </Text>
                    </View>

                    {/* Exercise Form Guide Button */}
                    <TouchableOpacity
                        className="h-11 px-3 rounded-full flex-row items-center justify-center shadow-lg"
                        style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.25)' }}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel="Open exercise form guide"
                        onPress={handleOpenGuide}
                    >
                        <Ionicons name="book-outline" size={15} color="#FFFFFF" />
                        <Text className="text-white text-xs font-extrabold ml-1.5">Guide</Text>
                    </TouchableOpacity>
                </View>

                {/* Tracking & Form Status Pill */}
                <View
                    className="self-center mt-3 px-4 py-1.5 rounded-full flex-row items-center shadow-md"
                    style={{
                        backgroundColor: 'rgba(0, 0, 0, 0.50)',
                        borderWidth: 1,
                        borderColor: isWrongForm
                            ? 'rgba(239, 68, 68, 0.6)'
                            : isGoodForm
                                ? 'rgba(16, 185, 129, 0.6)'
                                : 'rgba(255, 255, 255, 0.15)'
                    }}
                >
                    <View
                        className="w-2 h-2 rounded-full mr-2"
                        style={{
                            backgroundColor: isWrongForm
                                ? '#EF4444'
                                : isGoodForm
                                    ? '#10B981'
                                    : countdown !== null
                                        ? '#00F0FF'
                                        : '#10B981'
                        }}
                    />
                    <Text
                        className="text-xs font-bold tracking-wide"
                        style={{
                            color: isWrongForm
                                ? '#EF4444'
                                : isGoodForm
                                    ? '#10B981'
                                    : countdown !== null
                                        ? '#67E8F9'
                                        : '#E2E8F0'
                        }}
                    >
                        {statusText}
                    </Text>
                </View>
            </View>

            {/* Set Completion & Rest Countdown Overlay */}
            {isSetCompleted && (
                <View className="absolute top-[105px] left-4 right-4 bg-white p-5 rounded-[28px] border border-slate-200 shadow-2xl items-center z-30">
                    <View className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-200 items-center justify-center mb-2">
                        <Ionicons
                            name={currentSetIndex + 1 >= totalSets ? "trophy" : isResting ? "hourglass-outline" : "checkmark-done"}
                            size={24}
                            color="#059669"
                        />
                    </View>

                    <Text className="text-slate-900 text-lg font-black text-center uppercase tracking-tight">
                        {currentSetIndex + 1 >= totalSets
                            ? 'All Sets Completed'
                            : `Set ${currentSetIndex + 1} of ${totalSets} Complete`}
                    </Text>

                    {/* Per-Set Performance Result Card */}
                    {(() => {
                        const latest = setRecords.find(r => r.setNumber === currentSetIndex + 1) || (setRecords.length > 0 ? setRecords[setRecords.length - 1] : null);
                        const displayDuration = latest ? latest.durationSecs : Math.max(1, currentSetElapsedSecs);
                        const displayReps = latest ? latest.repsCompleted : repsInCurrentSet;
                        const displayAccuracy = latest ? latest.accuracyScore : 90;
                        const displayTime = latest ? latest.performedAt : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                        return (
                            <View className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 my-3">
                                <View className="flex-row items-center justify-between mb-2 pb-1.5 border-b border-slate-200/60">
                                    <Text className="text-slate-700 text-[10px] font-black uppercase tracking-wider">
                                        SET {currentSetIndex + 1} TELEMETRY
                                    </Text>
                                    <Text className="text-slate-400 text-[10px] font-medium font-mono">
                                        {displayTime}
                                    </Text>
                                </View>

                                <View className="flex-row items-center justify-between gap-2">
                                    <View className="flex-1 bg-white p-2 rounded-xl border border-slate-200/70 items-center">
                                        <Text className="text-slate-400 text-[9px] font-bold uppercase">Reps</Text>
                                        <Text className="text-slate-900 text-sm font-black mt-0.5">
                                            {displayReps}/{targetReps}
                                        </Text>
                                    </View>

                                    <View className="flex-1 bg-white p-2 rounded-xl border border-slate-200/70 items-center">
                                        <Text className="text-slate-400 text-[9px] font-bold uppercase">Set Time</Text>
                                        <Text className="text-blue-600 text-sm font-mono font-black mt-0.5">
                                            {Math.floor(displayDuration / 60).toString().padStart(2, '0')}:{(displayDuration % 60).toString().padStart(2, '0')}
                                        </Text>
                                    </View>

                                    <View className="flex-1 bg-white p-2 rounded-xl border border-slate-200/70 items-center">
                                        <Text className="text-slate-400 text-[9px] font-bold uppercase">Form</Text>
                                        <Text className="text-emerald-600 text-sm font-black mt-0.5">
                                            {displayAccuracy}%
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        );
                    })()}

                    {/* Next Set & Rest Timer Section when more sets remain */}
                    {currentSetIndex + 1 < totalSets ? (
                        <View className="w-full items-center">
                            {/* Recovery Countdown Card */}
                            <View className="bg-slate-900 w-full py-4 px-4 rounded-2xl items-center justify-center">
                                <Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                    RECOVERY TIME REMAINING
                                </Text>
                                <Text className="font-mono text-4xl font-black tracking-tight text-white">
                                    {Math.floor((restRemaining ?? activeRestDuration) / 60).toString().padStart(2, '0')}:{((restRemaining ?? activeRestDuration) % 60).toString().padStart(2, '0')}
                                </Text>

                                {/* Progress Bar */}
                                <View className="w-full h-2 bg-slate-800 rounded-full mt-3 overflow-hidden">
                                    <View
                                        className="h-full bg-[#10B981] rounded-full"
                                        style={{
                                            width: `${Math.max(0, Math.min(100, Math.round(((activeRestDuration - (restRemaining ?? activeRestDuration)) / (activeRestDuration || 1)) * 100)))}%`
                                        }}
                                    />
                                </View>

                                {/* Next Set Preview */}
                                <View className="mt-3 flex-row items-center bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700">
                                    <Ionicons name="barbell-outline" size={13} color="#E61E4D" />
                                    <Text className="text-slate-200 text-[11px] font-extrabold ml-1.5">
                                        Up Next: Set {currentSetIndex + 2} of {totalSets} · {targetReps} Reps
                                    </Text>
                                </View>
                            </View>

                            {/* Primary Action Row: +15s and Proceed to Next Set */}
                            <View className="flex-row items-center justify-between mt-3.5 w-full gap-2.5">
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => handleAddRest(15)}
                                    className="bg-slate-100 border border-slate-200 px-4 py-3 rounded-xl flex-row items-center justify-center"
                                >
                                    <Ionicons name="add" size={16} color="#0F172A" />
                                    <Text className="text-slate-800 font-extrabold text-xs ml-1 uppercase tracking-wider">
                                        +15s
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handleSkipRest}
                                    className="flex-1 bg-[#E61E4D] py-3 rounded-xl flex-row items-center justify-center shadow-sm"
                                >
                                    <Ionicons name="play-forward" size={16} color="#FFFFFF" />
                                    <Text className="text-white font-black text-xs uppercase tracking-wider ml-1.5">
                                        PROCEED TO NEXT SET
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* View Tracking Result & Form Analysis */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    setIsResting(false);
                                    setRestRemaining(null);
                                    restEndTimeRef.current = null;
                                    handleShowTrackingResult();
                                }}
                                className="mt-2.5 py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 items-center justify-center flex-row w-full"
                            >
                                <Ionicons name="analytics-outline" size={15} color="#0F172A" style={{ marginRight: 6 }} />
                                <Text className="text-slate-800 text-xs font-extrabold uppercase tracking-wider">
                                    View Full Workout Summary
                                </Text>
                            </TouchableOpacity>

                            {/* End Workout Early */}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={handleEndWorkoutEarly}
                                className="mt-2 py-2 px-5 rounded-xl border border-rose-200 bg-rose-50 items-center justify-center flex-row w-full"
                                hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
                            >
                                <Ionicons name="stop-circle-outline" size={15} color="#E11D48" style={{ marginRight: 5 }} />
                                <Text className="text-rose-700 text-xs font-extrabold uppercase tracking-wider">
                                    End Workout Early
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        /* All Sets Complete Actions */
                        <View className="mt-5 w-full gap-2.5">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => handleShowTrackingResult()}
                                className="w-full bg-[#E61E4D] py-3.5 rounded-xl items-center justify-center flex-row shadow-sm"
                            >
                                <Ionicons name="trophy" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                                <Text className="text-white font-black text-xs uppercase tracking-wider">
                                    VIEW OVERALL WORKOUT RESULTS
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleSafeBack}
                                className="w-full bg-slate-900 py-3.5 rounded-xl items-center justify-center flex-row"
                            >
                                <Text className="text-white font-black text-xs uppercase tracking-wider">
                                    RETURN TO WORKOUT ROUTINE
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            )}

            {/* Bottom Controls & Telemetry Dashboard */}
            {!isSetCompleted && (
                <View className="absolute bottom-6 left-4 right-4 z-20">
                    {/* Floating Telemetry Card (Transparent Glassmorphic & Slim) */}
                    <View
                        className="rounded-[24px] py-3 px-4 flex-row items-center justify-between mb-3 shadow-2xl"
                        style={{
                            backgroundColor: 'rgba(0, 0, 0, 0.40)',
                            borderWidth: 1,
                            borderColor: 'rgba(255, 255, 255, 0.15)',
                        }}
                    >
                        {/* Left Column: SET */}
                        <View className="w-16 pl-1 justify-center">
                            <Text className="text-slate-400 text-[10px] font-extrabold tracking-widest uppercase mb-0.5">
                                SET
                            </Text>
                            <View className="flex-row items-baseline">
                                <Text className="text-white text-2xl font-black">
                                    {currentSetIndex + 1}
                                </Text>
                                <Text className="text-slate-400 text-sm font-bold ml-0.5">
                                    /{totalSets}
                                </Text>
                            </View>
                            {/* Dash indicators */}
                            <View className="flex-row items-center gap-1 mt-1.5">
                                {Array.from({ length: totalSets }).map((_, idx) => (
                                    <View
                                        key={idx}
                                        className={`h-1.5 rounded-full ${idx <= currentSetIndex
                                            ? 'w-4 bg-[#10B981]'
                                            : 'w-2.5 bg-white/20'
                                            }`}
                                    />
                                ))}
                            </View>
                        </View>

                        {/* Center Column: Slim Horizontal Reps Progress Bar */}
                        <View className="flex-1 px-3 justify-center">
                            <View className="flex-row items-baseline justify-between mb-1.5">
                                <Text className="text-slate-400 text-[10px] font-extrabold tracking-widest uppercase">
                                    REPS
                                </Text>
                                <View className="flex-row items-baseline">
                                    <Text className="text-white text-2xl font-black">
                                        {repsInCurrentSet}
                                    </Text>
                                    <Text className="text-slate-400 text-xs font-bold ml-0.5">
                                        /{targetReps}
                                    </Text>
                                </View>
                            </View>
                            {/* Slim Horizontal Progress Bar */}
                            <View className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
                                <View
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${repProgress}%`,
                                        backgroundColor: isWrongForm ? '#EF4444' : '#10B981',
                                    }}
                                />
                            </View>
                        </View>

                        {/* Right Column: PHASE & DYNAMIC FORM FEEDBACK */}
                        <View className="w-28 pr-1 items-end justify-center">
                            <Text className="text-slate-400 text-[10px] font-extrabold tracking-widest uppercase mb-0.5">
                                PHASE
                            </Text>
                            <View className="flex-row items-center">
                                <Text
                                    className="text-xl font-black mr-1"
                                    style={{ color: isWrongForm ? '#EF4444' : '#10B981' }}
                                >
                                    {phaseArrow}
                                </Text>
                                <Text
                                    className="text-xl font-black"
                                    style={{ color: isWrongForm ? '#EF4444' : '#10B981' }}
                                >
                                    {phaseTitle}
                                </Text>
                            </View>
                            <View className="flex-row items-center justify-end mt-1 max-w-[110px]">
                                {isWrongForm && (
                                    <Ionicons name="warning" size={11} color="#EF4444" style={{ marginRight: 2 }} />
                                )}
                                {isGoodForm && (
                                    <Ionicons name="checkmark-circle" size={11} color="#10B981" style={{ marginRight: 2 }} />
                                )}
                                <Text
                                    className="text-[10px] font-extrabold text-right leading-tight"
                                    style={{
                                        color: isWrongForm
                                            ? '#EF4444'
                                            : isGoodForm
                                                ? '#10B981'
                                                : '#CBD5E1'
                                    }}
                                    numberOfLines={2}
                                >
                                    {feedbackData?.feedback || (isUp ? "Raise to shoulder height" : isDown ? "Lower with control" : "Get in position")}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Bottom Action Button: Tap to start / Hold to end (Transparent Glassmorphic & Slim) */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        className="w-full py-3.5 rounded-full items-center justify-center flex-row shadow-xl overflow-hidden"
                        style={{
                            backgroundColor: 'rgba(0, 0, 0, 0.40)',
                            borderWidth: 1,
                            borderColor: 'rgba(255, 255, 255, 0.15)',
                        }}
                        onPress={() => {
                            if (!isTracking && countdown === null) {
                                setCountdown(3);
                            } else if (isTracking) {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
                            }
                        }}
                        onLongPress={() => {
                            if (isTracking) {
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
                                handleEndWorkoutEarly();
                            }
                        }}
                        delayLongPress={700}
                        disabled={countdown !== null}
                    >
                        {countdown !== null ? (
                            <Text className="text-cyan-400 text-sm font-black uppercase tracking-wider">
                                STARTING IN {countdown}...
                            </Text>
                        ) : isTracking ? (
                            <>
                                <View className="w-3.5 h-3.5 border-2 border-white/80 rounded-xs mr-2 items-center justify-center" />
                                <Text className="text-white text-sm font-bold tracking-wide">
                                    Hold to end session
                                </Text>
                            </>
                        ) : (
                            <>
                                <Ionicons name="play" size={15} color="#10B981" style={{ marginRight: 6 }} />
                                <Text className="text-white text-sm font-bold tracking-wide">
                                    Tap to start
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            )}

            {/* Post-Tracking Result & Form Analysis Modal (Consistent FitSense Light Theme) */}
            <Modal
                visible={showSummaryModal}
                animationType="slide"
                transparent={false}
                onRequestClose={() => {
                    setShowSummaryModal(false);
                    handleSafeBack();
                }}
            >
                <SafeAreaView className="flex-1 bg-[#F8FAFC]">
                    <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

                    {/* Top Navigation Header */}
                    <View className="px-6 py-3.5 flex-row items-center justify-between border-b border-slate-200/80 bg-white">
                        <View className="flex-row items-center flex-1 mr-3">
                            <View className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-100 items-center justify-center mr-3">
                                <Ionicons name="analytics-outline" size={20} color="#E61E4D" />
                            </View>
                            <View className="flex-1">
                                <Text className="text-[#E61E4D] text-[10px] font-black uppercase tracking-widest">
                                    TRACKING RESULT
                                </Text>
                                <Text className="text-slate-900 text-base font-black tracking-tight" numberOfLines={1}>
                                    {summaryData?.exerciseName || displayName}
                                </Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => {
                                setShowSummaryModal(false);
                                handleSafeBack();
                            }}
                            className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 items-center justify-center"
                            accessibilityLabel="Close tracking result"
                        >
                            <Ionicons name="close" size={18} color="#1E293B" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView
                        className="flex-1 px-6 pt-4"
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 44 }}
                    >
                        {/* 1. Session Form Accuracy Score Card */}
                        <View className="bg-white rounded-[26px] p-5 mb-4 border border-slate-200/80 shadow-sm">
                            <View className="flex-row items-start justify-between mb-3">
                                <View className="flex-1 pr-3">
                                    <Text className="text-slate-400 text-[11px] font-black uppercase tracking-wider mb-1">
                                        SESSION FORM ACCURACY
                                    </Text>
                                    <View className="flex-row items-baseline">
                                        <Text className="text-slate-900 text-4xl font-black tracking-tight">
                                            {summaryData?.averageAccuracy || 0}
                                        </Text>
                                        <Text className="text-slate-400 text-lg font-bold ml-1">%</Text>
                                    </View>

                                    <View
                                        className={`self-start px-2.5 py-1 rounded-full border flex-row items-center mt-2 ${(summaryData?.averageAccuracy || 0) >= 85
                                            ? 'bg-emerald-50 border-emerald-200'
                                            : (summaryData?.averageAccuracy || 0) >= 70
                                                ? 'bg-amber-50 border-amber-200'
                                                : 'bg-rose-50 border-rose-200'
                                            }`}
                                    >
                                        <Ionicons
                                            name={(summaryData?.averageAccuracy || 0) >= 85 ? "checkmark-circle" : (summaryData?.averageAccuracy || 0) >= 70 ? "shield-checkmark" : "alert-circle"}
                                            size={12}
                                            color={(summaryData?.averageAccuracy || 0) >= 85 ? "#065F46" : (summaryData?.averageAccuracy || 0) >= 70 ? "#92400E" : "#9F1239"}
                                            style={{ marginRight: 4 }}
                                        />
                                        <Text
                                            className={`text-[10px] font-black uppercase tracking-wider ${(summaryData?.averageAccuracy || 0) >= 85
                                                ? 'text-emerald-800'
                                                : (summaryData?.averageAccuracy || 0) >= 70
                                                    ? 'text-amber-800'
                                                    : 'text-rose-800'
                                                }`}
                                        >
                                            {(summaryData?.averageAccuracy || 0) >= 85 ? 'Optimal Form' : (summaryData?.averageAccuracy || 0) >= 70 ? 'Good Execution' : 'Form Revision Needed'}
                                        </Text>
                                    </View>
                                </View>

                                {/* Score Status Shield */}
                                <View
                                    className={`w-14 h-14 rounded-2xl border items-center justify-center ${(summaryData?.averageAccuracy || 0) >= 85
                                        ? 'bg-emerald-50 border-emerald-100'
                                        : (summaryData?.averageAccuracy || 0) >= 70
                                            ? 'bg-amber-50 border-amber-100'
                                            : 'bg-rose-50 border-rose-100'
                                        }`}
                                >
                                    <Ionicons
                                        name={(summaryData?.averageAccuracy || 0) >= 85 ? "shield-checkmark" : (summaryData?.averageAccuracy || 0) >= 70 ? "checkmark-done" : "warning"}
                                        size={26}
                                        color={(summaryData?.averageAccuracy || 0) >= 85 ? "#059669" : (summaryData?.averageAccuracy || 0) >= 70 ? "#D97706" : "#E11D48"}
                                    />
                                </View>
                            </View>

                            {/* Accuracy Progress Bar */}
                            <View className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                                <View
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, summaryData?.averageAccuracy || 0))}%`,
                                        backgroundColor: (summaryData?.averageAccuracy || 0) >= 85 ? '#10B981' : (summaryData?.averageAccuracy || 0) >= 70 ? '#D97706' : '#E11D48'
                                    }}
                                />
                            </View>

                            <Text className="text-slate-500 text-xs font-medium mt-2.5">
                                {summaryData && summaryData.setRecords && summaryData.setRecords.length > 1
                                    ? `Sets ${summaryData.setRecords.map(r => r.setNumber).join(', ')} of ${summaryData.targetSets || totalSets} · Camera pose accuracy across tracked repetitions`
                                    : `Set ${summaryData?.setRecords?.[0]?.setNumber || currentSetIndex + 1} of ${summaryData?.targetSets || totalSets} · Camera pose accuracy across tracked repetitions`
                                }
                            </Text>
                        </View>

                        {/* 2. Quick Telemetry Grid (Reps, Sets, Time, Burn) */}
                        <View className="flex-row items-center gap-2 mb-5">
                            {/* Reps Card */}
                            <View className="flex-1 bg-white rounded-2xl p-3 border border-slate-200/80 items-center shadow-2xs">
                                <View className="w-7 h-7 rounded-lg bg-rose-50 items-center justify-center mb-1">
                                    <Ionicons name="barbell-outline" size={14} color="#E61E4D" />
                                </View>
                                <Text className="text-slate-900 text-xl font-black">
                                    {summaryData?.totalReps || 0}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">
                                    Reps
                                </Text>
                            </View>

                            {/* Sets Card */}
                            <View className="flex-1 bg-white rounded-2xl p-3 border border-slate-200/80 items-center shadow-2xs">
                                <View className="w-7 h-7 rounded-lg bg-emerald-50 items-center justify-center mb-1">
                                    <Ionicons name="layers-outline" size={14} color="#059669" />
                                </View>
                                <Text className="text-slate-900 text-xl font-black">
                                    {summaryData?.setsCompleted || 1}/{summaryData?.targetSets || totalSets}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">
                                    Sets
                                </Text>
                            </View>

                            {/* Duration Card */}
                            <View className="flex-1 bg-white rounded-2xl p-3 border border-slate-200/80 items-center shadow-2xs">
                                <View className="w-7 h-7 rounded-lg bg-blue-50 items-center justify-center mb-1">
                                    <Ionicons name="time-outline" size={14} color="#2563EB" />
                                </View>
                                <Text className="text-slate-900 text-xl font-black">
                                    {Math.floor((summaryData?.durationSecs || 0) / 60)}:{((summaryData?.durationSecs || 0) % 60).toString().padStart(2, '0')}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">
                                    Time
                                </Text>
                            </View>

                            {/* Energy Burn Card */}
                            <View className="flex-1 bg-white rounded-2xl p-3 border border-slate-200/80 items-center shadow-2xs">
                                <View className="w-7 h-7 rounded-lg bg-orange-50 items-center justify-center mb-1">
                                    <Ionicons name="flame" size={14} color="#EA580C" />
                                </View>
                                <Text className="text-slate-900 text-xl font-black">
                                    {summaryData?.energyKcal || 0}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-bold uppercase tracking-wider mt-0.5">
                                    Kcal
                                </Text>
                            </View>
                        </View>

                        {/* 3. Per-Set Performance Breakdown Card */}
                        {summaryData && summaryData.setRecords && summaryData.setRecords.length > 0 && (
                            <View className="mb-5 bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
                                <View className="flex-row items-center justify-between mb-3 border-b border-slate-100 pb-2.5">
                                    <View>
                                        <Text className="text-slate-900 text-xs font-black uppercase tracking-wider">
                                            PER-SET PERFORMANCE BREAKDOWN
                                        </Text>
                                        <Text className="text-slate-500 text-[11px] font-medium mt-0.5">
                                            Accurate duration, reps, and timestamp logged per set
                                        </Text>
                                    </View>
                                    <View className="bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                                        <Text className="text-slate-700 text-[10px] font-black uppercase">
                                            {summaryData.setRecords.length} {summaryData.setRecords.length === 1 ? 'Set' : 'Sets'} Logged
                                        </Text>
                                    </View>
                                </View>

                                <View className="gap-2">
                                    {summaryData.setRecords.map((rec) => (
                                        <View
                                            key={rec.setNumber}
                                            className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 flex-row items-center justify-between"
                                        >
                                            <View className="flex-row items-center flex-1 mr-2">
                                                <View className="w-8 h-8 rounded-lg bg-slate-900 items-center justify-center mr-2.5">
                                                    <Text className="text-white font-black text-xs">
                                                        S{rec.setNumber}
                                                    </Text>
                                                </View>
                                                <View className="flex-1">
                                                    <Text className="text-slate-900 text-xs font-black">
                                                        {rec.repsCompleted} / {rec.targetReps} Reps
                                                    </Text>
                                                    <Text className="text-slate-500 text-[10px] font-medium font-mono mt-0.5">
                                                        Logged at {rec.performedAt}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View className="items-end">
                                                <View className="flex-row items-center bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60 mb-1">
                                                    <Ionicons name="time-outline" size={11} color="#2563EB" style={{ marginRight: 3 }} />
                                                    <Text className="text-blue-700 text-[11px] font-mono font-bold">
                                                        {Math.floor(rec.durationSecs / 60).toString().padStart(2, '0')}:{(rec.durationSecs % 60).toString().padStart(2, '0')}
                                                    </Text>
                                                </View>
                                                <View className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                                                    <Text className="text-emerald-700 text-[10px] font-black">
                                                        {rec.accuracyScore}% Accuracy
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* 4. Detected Form Violations & Coaching Cues */}
                        <View className="mb-6">
                            <View className="flex-row items-center justify-between mb-3">
                                <View className="flex-1 mr-2">
                                    <Text className="text-slate-900 text-xs font-black uppercase tracking-wider">
                                        DETECTED FORM VIOLATIONS
                                    </Text>
                                    <Text className="text-slate-500 text-xs font-medium mt-0.5">
                                        Based on camera pose tracking during this session
                                    </Text>
                                </View>
                                <View
                                    className={`px-2.5 py-1 rounded-full border ${summaryData && summaryData.violations.length > 0
                                        ? 'bg-rose-50 border-rose-200'
                                        : 'bg-emerald-50 border-emerald-200'
                                        }`}
                                >
                                    <Text
                                        className={`text-[10px] font-black uppercase ${summaryData && summaryData.violations.length > 0
                                            ? 'text-rose-800'
                                            : 'text-emerald-800'
                                            }`}
                                    >
                                        {summaryData?.violations.length || 0} Detected
                                    </Text>
                                </View>
                            </View>

                            {summaryData && summaryData.violations.length > 0 ? (
                                summaryData.violations.map((item, idx) => (
                                    <View
                                        key={idx}
                                        className="bg-white rounded-2xl p-4 border border-rose-200 mb-3 shadow-xs"
                                    >
                                        {/* Violation Name & Count Badge */}
                                        <View className="flex-row items-center justify-between mb-2">
                                            <View className="flex-row items-center flex-1 mr-2">
                                                <View className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-100 items-center justify-center mr-2.5">
                                                    <Ionicons name="alert-circle" size={15} color="#E11D48" />
                                                </View>
                                                <Text className="text-slate-900 text-sm font-black flex-1" numberOfLines={1}>
                                                    {item.title}
                                                </Text>
                                            </View>
                                            <View className="bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                                                <Text className="text-rose-800 text-[10px] font-black uppercase tracking-wider">
                                                    {item.count} {item.count === 1 ? 'time' : 'times'}
                                                </Text>
                                            </View>
                                        </View>

                                        {/* Trained Feedback Cue */}
                                        <View className="bg-slate-50 rounded-xl p-3 border border-slate-200 mt-1 flex-row items-start">
                                            <Ionicons name="bulb-outline" size={15} color="#8B0000" style={{ marginRight: 8, marginTop: 1 }} />
                                            <View className="flex-1">
                                                <Text className="text-[#8B0000] text-[10px] font-black uppercase tracking-wider mb-0.5">
                                                    COACHING CUE
                                                </Text>
                                                <Text className="text-slate-700 text-xs font-bold leading-5">
                                                    {item.feedback}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <View className="bg-white rounded-2xl p-5 border border-emerald-200 items-center shadow-xs">
                                    <View className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 items-center justify-center mb-2.5">
                                        <Ionicons name="checkmark-done" size={24} color="#059669" />
                                    </View>
                                    <Text className="text-slate-900 text-base font-black tracking-tight text-center">
                                        Clean Form Execution
                                    </Text>
                                    <Text className="text-emerald-800 text-xs font-semibold text-center mt-1 px-2">
                                        Zero movement violations were flagged by the camera during this session.
                                    </Text>
                                    <Text className="text-slate-500 text-[11px] text-center mt-1.5 px-3 leading-4">
                                        Your posture and range of motion matched the trained model standards.
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Incomplete Set Notice */}
                        {!isCurrentSetFinished && (
                            <View className="bg-amber-50 rounded-2xl p-4 mb-4 border border-amber-200 flex-row items-center shadow-xs">
                                <View className="w-9 h-9 rounded-xl bg-amber-100 items-center justify-center mr-3">
                                    <Ionicons name="alert-circle" size={20} color="#D97706" />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-amber-900 font-extrabold text-xs">Set {currentSetIndex + 1} Incomplete</Text>
                                    <Text className="text-amber-700 text-[11px] font-medium mt-0.5">
                                        Completed {repsInCurrentSet} of {targetReps} reps. You must reach at least {minSetRepsForCompletion} reps (80%) before advancing to Set {currentSetIndex + 2}.
                                    </Text>
                                </View>
                            </View>
                        )}

                        {/* 4. Action Buttons */}
                        <View className="mt-1 gap-3">
                            {/* Proceed to Next Set only when more sets remain AND current set is finished */}
                            {isCurrentSetFinished && currentSetIndex + 1 < totalSets && (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => {
                                        setShowSummaryModal(false);
                                        handleNextSet();
                                    }}
                                    className="w-full bg-[#E61E4D] py-4 rounded-2xl items-center justify-center flex-row shadow-sm"
                                >
                                    <Ionicons name="play-forward" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                    <Text className="text-white font-black text-xs uppercase tracking-wider">
                                        PROCEED TO NEXT SET (SET {currentSetIndex + 2} OF {totalSets})
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {/* Resume Set button when current set is unfinished */}
                            {!isCurrentSetFinished && (
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => {
                                        setShowSummaryModal(false);
                                        setIsTracking(true);
                                        isTrackingRef.current = true;
                                        if (!currentSetStartTimeRef.current) {
                                            currentSetStartTimeRef.current = Date.now();
                                        }
                                    }}
                                    className="w-full bg-[#E61E4D] py-4 rounded-2xl items-center justify-center flex-row shadow-sm"
                                >
                                    <Ionicons name="play" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                    <Text className="text-white font-black text-xs uppercase tracking-wider">
                                        RESUME SET {currentSetIndex + 1} ({repsInCurrentSet}/{targetReps} REPS)
                                    </Text>
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                    setShowSummaryModal(false);
                                    handleSafeBack();
                                }}
                                className={`w-full py-4 rounded-2xl items-center justify-center flex-row ${isCurrentSetFinished && currentSetIndex + 1 < totalSets
                                    ? 'bg-slate-900'
                                    : 'bg-[#E61E4D] shadow-sm'
                                    }`}
                            >
                                <Ionicons
                                    name="checkmark-sharp"
                                    size={18}
                                    color="#FFFFFF"
                                    style={{ marginRight: 6 }}
                                />
                                <Text className="text-white font-black text-xs uppercase tracking-wider">
                                    DONE & RETURN TO ROUTINE
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleRetryExercise}
                                className="w-full bg-white py-3.5 rounded-2xl items-center justify-center flex-row border border-slate-200"
                            >
                                <Ionicons name="refresh" size={16} color="#475569" style={{ marginRight: 6 }} />
                                <Text className="text-slate-700 font-bold text-xs uppercase tracking-wider">
                                    RETRY EXERCISE
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </SafeAreaView>
            </Modal>

            {/* Interactive Pre-Track & In-Session Exercise Form Guide Modal */}
            <ExerciseDetailModal
                visible={isGuideVisible}
                exercise={guideExerciseDetail}
                onClose={() => handleCloseGuide(false)}
                onLaunchTracker={() => handleCloseGuide(!isGuidePausedMidSet && !isSetCompleted)}
                dismissLabel={isSetCompleted ? 'Close' : 'Open Camera'}
                hideSecondaryAction={isGuidePausedMidSet || isSetCompleted}
                launchLabel={
                    isGuidePausedMidSet
                        ? 'Resume Tracking'
                        : isSetCompleted
                            ? 'Back to Rest Timer'
                            : 'Start 3s Countdown'
                }
                launchIconName={isGuidePausedMidSet || !isSetCompleted ? 'play' : 'arrow-back'}
                statusBannerText={
                    isGuidePausedMidSet
                        ? 'Tracking is paused while viewing this guide. Your reps and timer are saved.'
                        : isSetCompleted
                            ? 'Rest timer is paused while viewing form cues.'
                            : 'Review form cues and camera framing before starting your set.'
                }
            />
        </View>
    );
}

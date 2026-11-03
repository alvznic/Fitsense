import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, ScrollView, StatusBar } from 'react-native';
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
import { markSetCompleted } from '../../../services/workoutChecklist';
import { estimateCompletedBurn } from '../../../services/exerciseCalorie';

// Helper to get exercise details from ID
const getExerciseMeta = (id: string) => {
    const map: Record<string, {title: string, shadowColor: string}> = {
        'bicep_curl': { title: 'DUMBBELL BICEP CURLS', shadowColor: '#00F0FF' },
        'dumbbell_bicep_curls': { title: 'DUMBBELL BICEP CURLS', shadowColor: '#00F0FF' },
        'lateral_raise': { title: 'DUMBBELL LATERAL RAISES', shadowColor: '#FF0055' },
        'dumbbell_lateral_raises': { title: 'DUMBBELL LATERAL RAISES', shadowColor: '#FF0055' },
        'shoulder_press': { title: 'DUMBBELL SHOULDER PRESS', shadowColor: '#7000FF' },
        'dumbbell_shoulder_press': { title: 'DUMBBELL SHOULDER PRESS', shadowColor: '#7000FF' },
        'pushup': { title: 'BODYWEIGHT PUSH-UPS', shadowColor: '#FFB800' },
        'bodyweight_push_ups': { title: 'BODYWEIGHT PUSH-UPS', shadowColor: '#FFB800' },
        'bodyweight_squats': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
        'squat': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
        'deadlift': { title: 'BARBELL DEADLIFT', shadowColor: '#10B981' },
        'barbell_deadlift': { title: 'BARBELL DEADLIFT', shadowColor: '#10B981' },
        'dumbbell_shrugs': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
        'dumbbell_shrug': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
        'shrug': { title: 'DUMBBELL SHRUGS', shadowColor: '#10B981' },
    };
    return map[id] || { title: 'WORKOUT', shadowColor: '#00F0FF' };
};

const defaultRepsMap: Record<string, number> = {
    'bicep_curl': 12,
    'dumbbell_bicep_curls': 12,
    'lateral_raise': 15,
    'dumbbell_lateral_raises': 15,
    'shoulder_press': 10,
    'dumbbell_shoulder_press': 10,
    'pushup': 15,
    'bodyweight_push_ups': 15,
    'bodyweight_squats': 15,
    'squat': 15,
    'deadlift': 8,
    'barbell_deadlift': 8,
    'dumbbell_shrugs': 12,
    'dumbbell_shrug': 12,
    'shrug': 12,
};

// Trained exercise feedback cues strictly from the AI engine modules (bicep_curl.py, lateral_raise.py, bodyweight_squats.py)
interface TrainedViolationInfo {
    title: string;
    feedback: string;
}

const TRAINED_VIOLATIONS_MAP: Record<string, TrainedViolationInfo> = {
    // Lateral Raise (lateral_raise.py)
    arms_too_high: {
        title: 'Arms Raised Too High',
        feedback: "Don't lift higher than your shoulders!",
    },
    bent_arms: {
        title: 'Bent/Flared Arms',
        feedback: 'Keep your arms down and mostly straight!',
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
        feedback: 'Press all the way up to full lockout!',
    },
    crouching: {
        title: 'Crouching Posture',
        feedback: "Stand up straight, don't crouch!",
    },

    // Bicep Curl (bicep_curl.py)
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

    // Dumbbell Shoulder Press (shoulder_press.py)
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

    // Dumbbell Shrugs (dumbbell_shrugs.py)
    uneven_shrug: {
        title: 'Uneven Shrug',
        feedback: 'Shrug both shoulders up evenly!',
    },

    // Bodyweight Squats (bodyweight_squats.py)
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
        feedback: 'Bad form detected! Reset posture.',
    },
};

const NON_VIOLATION_LABELS = new Set([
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

export interface ViolationSummaryItem {
    key: string;
    title: string;
    count: number;
    feedback: string;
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
        restSecs: paramRestSecs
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
    }>();

    const router = useRouter();
    const exercise = getExerciseMeta(id);
    const displayName = exerciseName || exercise.title;

    const handleSafeBack = () => {
        Speech.stop();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/(customers)/(tabs)/workouts');
        }
    };

    // Target Reps and Sets
    const targetReps = paramTargetReps ? parseInt(paramTargetReps, 10) : (defaultRepsMap[id] || 12);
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

    const [currentSetIndex, setCurrentSetIndex] = useState(initialSetIndex);

    useEffect(() => {
        if (paramSetIndex !== undefined) {
            const parsed = parseInt(paramSetIndex, 10);
            if (!isNaN(parsed) && parsed !== currentSetIndex) {
                setCurrentSetIndex(parsed);
                setIsSetCompleted(false);
            }
        }
    }, [paramSetIndex]);
    const [setBaseReps, setSetBaseReps] = useState(0);
    const [isSetCompleted, setIsSetCompleted] = useState(false);
    const [totalSessionReps, setTotalSessionReps] = useState(0);

    // Post-Tracking Live Analysis Modal State
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [summaryData, setSummaryData] = useState<PostTrackingSummary | null>(null);

    // Live Tracking Telemetry Accumulators (Strictly from AI engine stream)
    const isTrackingRef = useRef(false);
    const sessionViolationsRef = useRef<Map<string, { count: number; feedback: string }>>(new Map());
    const confidenceSamplesRef = useRef<number[]>([]);

    const { hasPermission, requestPermission } = useCameraPermission();
    const device = useCameraDevice('front');
    const photoOutput = usePhotoOutput();
    const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
    const cameraRef = useRef<any>(null);
    
    const [isTracking, setIsTracking] = useState(false);
    const [feedbackData, setFeedbackData] = useState<FeedbackData | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    
    const [countdown, setCountdown] = useState<number | null>(null);
    const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

    // Current reps in the active set
    const repsInCurrentSet = Math.max(0, (feedbackData?.reps || 0) - setBaseReps);

    // Effective data for HUD (shows reps within this specific set)
    const effectiveFeedbackData = useMemo(() => {
        if (!feedbackData) return null;
        return {
            ...feedbackData,
            reps: repsInCurrentSet,
        };
    }, [feedbackData, repsInCurrentSet]);

    // Build Post-Tracking Summary strictly based on what was detected during this workout
    const buildPostTrackingSummary = (): PostTrackingSummary => {
        const durationSecs = sessionStartTime ? Math.max(1, Math.floor((Date.now() - sessionStartTime) / 1000)) : 0;
        const reps = Math.max(feedbackData?.reps || 0, repsInCurrentSet);

        // Calculate average accuracy from live confidence samples streamed by AI engine
        const samples = confidenceSamplesRef.current;
        let avgAcc = 85;
        if (samples.length > 0) {
            const sum = samples.reduce((acc, val) => acc + val, 0);
            avgAcc = Math.round((sum / samples.length) * 100);
        } else if (feedbackData?.confidence) {
            avgAcc = Math.round(feedbackData.confidence * 100);
        }
        avgAcc = Math.min(100, Math.max(0, avgAcc));

        // Format detected violations strictly based on what was detected during session
        const detectedList: ViolationSummaryItem[] = [];
        sessionViolationsRef.current.forEach((val, key) => {
            const trained = TRAINED_VIOLATIONS_MAP[key];
            detectedList.push({
                key,
                title: trained?.title || key.replace(/_/g, ' ').toUpperCase(),
                count: val.count,
                feedback: trained?.feedback || val.feedback,
            });
        });
        detectedList.sort((a, b) => b.count - a.count);

        const setsCompleted = Math.min(totalSets, currentSetIndex + 1);
        const cappedReps = (totalSets && targetReps) ? Math.min(reps, totalSets * targetReps) : reps;
        const burnEstimate = estimateCompletedBurn(displayName, setsCompleted, totalSets, targetReps);
        const energyKcal = burnEstimate.completedKcal;

        return {
            exerciseName: displayName,
            totalReps: cappedReps,
            setsCompleted,
            targetSets: totalSets,
            durationSecs,
            energyKcal,
            averageAccuracy: avgAcc,
            violations: detectedList,
        };
    };

    // Show Post-Tracking Live Form Analysis Result Modal & save to backend
    const handleShowTrackingResult = () => {
        setIsTracking(false);
        isTrackingRef.current = false;
        setCountdown(null);
        setIsResting(false);
        setRestRemaining(null);
        Speech.stop();

        const summary = buildPostTrackingSummary();
        setSummaryData(summary);
        setShowSummaryModal(true);

        // Save completed session to database history
        if (summary.durationSecs >= 3 && summary.totalReps > 0) {
            api.post('/workouts/sessions', {
                name: planName ? planName : `Quick Start: ${displayName}`,
                workoutPlanId: planId ? parseInt(planId) : undefined,
                durationSecs: summary.durationSecs,
                energyKcal: summary.energyKcal,
                averageAccuracy: summary.averageAccuracy,
                exercises: [
                    {
                        workoutExerciseId: exerciseId ? parseInt(exerciseId) : undefined,
                        exerciseName: displayName,
                        repsCompleted: summary.totalReps,
                        accuracyScore: summary.averageAccuracy,
                    }
                ]
            }).then(() => {
                console.log("Workout session saved to history!");
            }).catch(e => {
                console.error("Failed to save session:", e);
            });
        }
    };

    // Auto-checklist trigger when dedicated target reps are reached
    useEffect(() => {
        if (isTracking && repsInCurrentSet >= targetReps && !isSetCompleted) {
            setIsSetCompleted(true);
            setIsTracking(false);
            isTrackingRef.current = false;
            
            // Mark set in persistent auto-checklist
            const activeKey = exerciseId ? `${exerciseId}-${currentSetIndex}` : `${id}-${currentSetIndex}`;
            markSetCompleted(activeKey);

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

            // Allow the final rep number to be heard first before announcing set completion
            const timer = setTimeout(() => {
                const isLastSet = currentSetIndex + 1 >= totalSets;
                if (!isLastSet) {
                    Speech.speak(`Target reached! Set ${currentSetIndex + 1} completed! Rest for ${activeRestDuration} seconds.`, { language: 'en-US', rate: 1.05 });
                    setRestRemaining(activeRestDuration);
                    setIsResting(true);
                } else {
                    Speech.speak(`Target reached! All ${totalSets} sets completed! Fantastic job!`, { language: 'en-US', rate: 1.05 });
                    setIsResting(false);
                    setRestRemaining(null);
                    handleShowTrackingResult();
                }
            }, 850);
            return () => clearTimeout(timer);
        }
    }, [repsInCurrentSet, targetReps, isSetCompleted, currentSetIndex, exerciseId, id, isTracking, totalSets, activeRestDuration]);

    // Proceed to next set
    const handleNextSet = () => {
        setSetBaseReps(feedbackData?.reps || 0);
        setCurrentSetIndex(prev => prev + 1);
        setIsSetCompleted(false);
        setIsResting(false);
        setRestRemaining(null);
        setActiveRestDuration(defaultRestSecs);
        Speech.speak(`Starting Set ${currentSetIndex + 2}. Target is ${targetReps} reps.`, { rate: 1.1 });
        setCountdown(3);
    };

    // Skip Rest Action
    const handleSkipRest = () => {
        setIsResting(false);
        setRestRemaining(null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        Speech.stop();
        Speech.speak(`Rest skipped! Starting Set ${currentSetIndex + 2}.`, { rate: 1.1 });
        handleNextSet();
    };

    // Add +15 Seconds to Rest Action
    const handleAddRest = (seconds: number = 15) => {
        setRestRemaining(prev => (prev !== null ? prev + seconds : seconds));
        setActiveRestDuration(prev => prev + seconds);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    };

    // Rest Countdown Timer Effect
    useEffect(() => {
        if (!isResting || restRemaining === null) return;

        if (restRemaining <= 0) {
            setIsResting(false);
            setRestRemaining(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            Speech.stop();
            Speech.speak(`Rest complete! Starting Set ${currentSetIndex + 2}.`, { rate: 1.1 });
            handleNextSet();
            return;
        }

        const timer = setTimeout(() => {
            setRestRemaining(prev => (prev !== null ? prev - 1 : null));
        }, 1000);

        return () => clearTimeout(timer);
    }, [isResting, restRemaining, currentSetIndex]);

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
        const reps = Math.max(feedbackData?.reps || 0, repsInCurrentSet);
        const hasSessionData = reps > 0 || confidenceSamplesRef.current.length > 5;

        if (hasSessionData) {
            handleShowTrackingResult();
        } else {
            handleStopTracking();
            handleSafeBack();
        }
    };

    // Reset tracking counters and start new attempt
    const handleRetryExercise = () => {
        setShowSummaryModal(false);
        sessionViolationsRef.current.clear();
        confidenceSamplesRef.current = [];
        setCurrentSetIndex(0);
        setSetBaseReps(feedbackData?.reps || 0);
        setIsSetCompleted(false);
        setIsResting(false);
        setRestRemaining(null);
        setActiveRestDuration(defaultRestSecs);
        setCountdown(3);
    };

    // Countdown Timer Logic
    useEffect(() => {
        if (countdown === null) return;
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            setIsTracking(true);
            isTrackingRef.current = true;
            setSessionStartTime(Date.now());
            setCountdown(null);
        }
    }, [countdown]);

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
                }

                // Check for detected form violations from AI Engine
                const labels: string[] = [];
                if (Array.isArray(data.raw_labels) && data.raw_labels.length > 0) {
                    labels.push(...data.raw_labels);
                } else if (data.raw_label) {
                    labels.push(data.raw_label);
                }

                labels.forEach((rawL) => {
                    const normalized = (rawL || '').toLowerCase().trim();
                    if (normalized && !NON_VIOLATION_LABELS.has(normalized)) {
                        const trained = TRAINED_VIOLATIONS_MAP[normalized];
                        const feedbackText =
                            (Array.isArray(data.feedbacks) && data.feedbacks[0]) ||
                            data.feedback ||
                            trained?.feedback ||
                            'Focus on strict form!';

                        const existing = sessionViolationsRef.current.get(normalized);
                        sessionViolationsRef.current.set(normalized, {
                            count: (existing?.count || 0) + 1,
                            feedback: feedbackText || trained?.feedback,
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
                        
                        const normalizedExerciseId = id === 'squat' ? 'bodyweight_squats' : id;
                        wsService.sendFrame(normalizedExerciseId, manipResult.base64);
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

    const isIdle = !isTracking || rawLabel === 'idling' || rawFb.includes('ready') || rawFb.includes('position') || rawFb.includes('idling') || rawFb.includes('no pose');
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
                            Set {currentSetIndex + 1} of {totalSets} · {targetReps} reps
                        </Text>
                    </View>

                    {/* Options / Settings Circular Button */}
                    <TouchableOpacity 
                        className="w-11 h-11 rounded-full items-center justify-center shadow-lg"
                        style={{ backgroundColor: 'rgba(0, 0, 0, 0.40)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.15)' }}
                        activeOpacity={0.8}
                        onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        }}
                    >
                        <Ionicons name="options-outline" size={18} color="#FFFFFF" />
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
                <View className="absolute top-[130px] left-5 right-5 bg-slate-950/95 p-6 rounded-3xl border border-cyan-400/50 shadow-2xl items-center z-30">
                    <View className="w-14 h-14 rounded-full bg-cyan-400/20 border-2 border-cyan-400 items-center justify-center mb-2">
                        <Ionicons 
                            name={currentSetIndex + 1 >= totalSets ? "trophy" : isResting ? "hourglass-outline" : "checkmark-done"} 
                            size={28} 
                            color="#00F0FF" 
                        />
                    </View>

                    <Text className="text-white text-lg font-black text-center uppercase tracking-wide">
                        {currentSetIndex + 1 >= totalSets 
                            ? 'ALL SETS COMPLETED! 🎉' 
                            : isResting 
                                ? `REST TIME • SET ${currentSetIndex + 1} DONE` 
                                : `SET ${currentSetIndex + 1} COMPLETE! 🎉`}
                    </Text>

                    <Text className="text-cyan-300 text-xs font-semibold text-center mt-1">
                        {repsInCurrentSet} / {targetReps} reps completed • Auto-checked in routine
                    </Text>

                    {/* REST TIMER SECTION (Active between sets) */}
                    {isResting && restRemaining !== null && currentSetIndex + 1 < totalSets ? (
                        <View className="w-full mt-4 items-center">
                            {/* Digital Recovery Countdown Card */}
                            <View className="bg-slate-900/90 w-full py-4 px-4 rounded-2xl border border-cyan-500/30 items-center justify-center">
                                <Text className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">
                                    RECOVERY TIME REMAINING
                                </Text>
                                <Text className="font-mono text-5xl font-black tracking-tight" style={{ color: '#00F0FF' }}>
                                    {Math.floor(restRemaining / 60).toString().padStart(2, '0')}:{(restRemaining % 60).toString().padStart(2, '0')}
                                </Text>

                                {/* Progress Bar */}
                                <View className="w-full h-2 bg-slate-800 rounded-full mt-3 overflow-hidden border border-white/5">
                                    <View 
                                        className="h-full bg-cyan-400 rounded-full" 
                                        style={{ 
                                            width: `${Math.max(0, Math.min(100, Math.round(((activeRestDuration - restRemaining) / (activeRestDuration || 1)) * 100)))}%` 
                                        }} 
                                    />
                                </View>

                                {/* Next Set Preview */}
                                <View className="mt-3 flex-row items-center bg-cyan-950/60 px-3 py-1.5 rounded-full border border-cyan-500/30">
                                    <Ionicons name="barbell-outline" size={13} color="#00F0FF" />
                                    <Text className="text-cyan-200 text-[11px] font-bold ml-1.5">
                                        Up Next: Set {currentSetIndex + 2} of {totalSets} • {targetReps} Reps
                                    </Text>
                                </View>
                            </View>

                            {/* Rest Actions: +15s and Skip Rest */}
                            <View className="flex-row items-center justify-between mt-4 w-full gap-2">
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => handleAddRest(15)}
                                    className="bg-slate-800/90 border border-slate-700 px-4 py-3.5 rounded-full flex-row items-center justify-center"
                                >
                                    <Ionicons name="add" size={16} color="#00F0FF" />
                                    <Text className="text-cyan-300 font-extrabold text-xs ml-1 uppercase tracking-wider">
                                        +15s
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handleSkipRest}
                                    className="flex-1 bg-[#00F0FF] py-3.5 rounded-full flex-row items-center justify-center shadow-lg shadow-cyan-500/30"
                                >
                                    <Ionicons name="play-forward" size={16} color="#020617" />
                                    <Text className="text-slate-950 font-black text-xs uppercase tracking-wider ml-1">
                                        SKIP REST ⚡
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Check Form Analysis & Violations button during rest */}
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => {
                                    const summary = buildPostTrackingSummary();
                                    setSummaryData(summary);
                                    setShowSummaryModal(true);
                                }}
                                className="mt-3 py-2.5 px-4 rounded-xl border border-cyan-500/40 bg-cyan-950/40 items-center justify-center flex-row w-full"
                            >
                                <Ionicons name="analytics-outline" size={14} color="#00F0FF" style={{ marginRight: 6 }} />
                                <Text className="text-cyan-300 text-[11px] font-black uppercase tracking-wider">
                                    Check Form Analysis & Violations
                                </Text>
                            </TouchableOpacity>

                            {/* End Workout Early */}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={handleEndWorkoutEarly}
                                className="mt-3 py-3 px-6 rounded-full border border-red-500/40 bg-red-500/15 items-center justify-center flex-row"
                                hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
                            >
                                <Ionicons name="stop-circle-outline" size={16} color="#F87171" style={{ marginRight: 6 }} />
                                <Text className="text-red-400 text-xs font-black uppercase tracking-wider">
                                    End Workout Early
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        /* All Sets Complete Actions */
                        <View className="mt-5 w-full gap-2.5">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleShowTrackingResult}
                                className="w-full bg-[#00F0FF] py-3.5 rounded-full items-center justify-center flex-row shadow-lg shadow-cyan-500/30"
                            >
                                <Ionicons name="analytics" size={16} color="#020617" style={{ marginRight: 6 }} />
                                <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
                                    VIEW LIVE FORM ANALYSIS RESULT
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleSafeBack}
                                className="w-full bg-emerald-400 py-3.5 rounded-full items-center justify-center flex-row shadow-lg shadow-emerald-500/30"
                            >
                                <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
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
                                        className={`h-1.5 rounded-full ${
                                            idx <= currentSetIndex 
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
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                            }
                        }}
                        onLongPress={() => {
                            if (isTracking) {
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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

            {/* Post-Tracking Live Result & Form Analysis Modal */}
            <Modal
                visible={showSummaryModal}
                animationType="slide"
                transparent={false}
                onRequestClose={() => {
                    setShowSummaryModal(false);
                    handleSafeBack();
                }}
            >
                <SafeAreaView className="flex-1 bg-slate-950">
                    <ScrollView 
                        className="flex-1 px-5 pt-3 pb-8" 
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 40 }}
                    >
                        {/* Top Navigation / Dismiss */}
                        <View className="flex-row items-center justify-between mb-4">
                            <View className="flex-row items-center">
                                <View className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400 items-center justify-center mr-2.5">
                                    <Ionicons name="scan-outline" size={16} color="#00F0FF" />
                                </View>
                                <View>
                                    <Text className="text-cyan-400 text-[10px] font-black uppercase tracking-widest">
                                        LIVE AI TRACKING RESULT
                                    </Text>
                                    <Text className="text-white text-lg font-black uppercase tracking-tight">
                                        {summaryData?.exerciseName || displayName}
                                    </Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => {
                                    setShowSummaryModal(false);
                                    handleSafeBack();
                                }}
                                className="w-9 h-9 rounded-full bg-slate-900 border border-slate-800 items-center justify-center"
                            >
                                <Ionicons name="close" size={18} color="#94A3B8" />
                            </TouchableOpacity>
                        </View>

                        {/* Session Accuracy Hero Card */}
                        <View 
                            className="bg-slate-900/90 rounded-3xl p-5 border border-cyan-500/30 mb-4 shadow-xl"
                            style={{
                                shadowColor: '#00F0FF',
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.15,
                                shadowRadius: 12,
                            }}
                        >
                            <View className="flex-row items-center justify-between mb-2">
                                <Text className="text-slate-400 text-xs font-bold uppercase tracking-wider">
                                    Session Form Accuracy
                                </Text>
                                <View 
                                    className="px-2.5 py-1 rounded-full flex-row items-center"
                                    style={{
                                        backgroundColor: (summaryData?.averageAccuracy || 0) >= 85 
                                            ? 'rgba(16, 185, 129, 0.2)' 
                                            : (summaryData?.averageAccuracy || 0) >= 70 
                                                ? 'rgba(0, 240, 255, 0.2)' 
                                                : 'rgba(239, 68, 68, 0.2)',
                                        borderWidth: 1,
                                        borderColor: (summaryData?.averageAccuracy || 0) >= 85 
                                            ? '#10B981' 
                                            : (summaryData?.averageAccuracy || 0) >= 70 
                                                ? '#00F0FF' 
                                                : '#EF4444'
                                    }}
                                >
                                    <Ionicons 
                                        name={(summaryData?.averageAccuracy || 0) >= 85 ? "checkmark-circle" : (summaryData?.averageAccuracy || 0) >= 70 ? "shield-checkmark" : "warning"} 
                                        size={12} 
                                        color={(summaryData?.averageAccuracy || 0) >= 85 ? "#10B981" : (summaryData?.averageAccuracy || 0) >= 70 ? "#00F0FF" : "#EF4444"} 
                                        style={{ marginRight: 4 }} 
                                    />
                                    <Text 
                                        className="text-[10px] font-black uppercase tracking-wider"
                                        style={{
                                            color: (summaryData?.averageAccuracy || 0) >= 85 ? "#34D399" : (summaryData?.averageAccuracy || 0) >= 70 ? "#67E8F9" : "#F87171"
                                        }}
                                    >
                                        {(summaryData?.averageAccuracy || 0) >= 85 ? 'EXCELLENT FORM' : (summaryData?.averageAccuracy || 0) >= 70 ? 'GOOD EXECUTION' : 'FORM REVISION NEEDED'}
                                    </Text>
                                </View>
                            </View>

                            <View className="flex-row items-baseline mt-1 mb-2">
                                <Text className="text-white text-5xl font-black tracking-tight">
                                    {summaryData?.averageAccuracy || 0}
                                </Text>
                                <Text className="text-cyan-400 text-2xl font-black ml-1">%</Text>
                                <Text className="text-slate-400 text-xs font-semibold ml-3">
                                    Average camera accuracy score
                                </Text>
                            </View>

                            {/* Accuracy Progress Meter */}
                            <View className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-1 border border-white/5">
                                <View 
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, summaryData?.averageAccuracy || 0))}%`,
                                        backgroundColor: (summaryData?.averageAccuracy || 0) >= 85 ? '#10B981' : (summaryData?.averageAccuracy || 0) >= 70 ? '#00F0FF' : '#EF4444'
                                    }}
                                />
                            </View>
                        </View>

                        {/* Quick Metrics Grid */}
                        <View className="flex-row items-center gap-2 mb-5">
                            {/* Reps Card */}
                            <View className="flex-1 bg-slate-900/80 rounded-2xl p-3 border border-slate-800 items-center">
                                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                                    REPS
                                </Text>
                                <Text className="text-white text-2xl font-black mt-0.5">
                                    {summaryData?.totalReps || 0}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-semibold">
                                    Completed
                                </Text>
                            </View>

                            {/* Sets Card */}
                            <View className="flex-1 bg-slate-900/80 rounded-2xl p-3 border border-slate-800 items-center">
                                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                                    SETS
                                </Text>
                                <Text className="text-white text-2xl font-black mt-0.5">
                                    {summaryData?.setsCompleted || 1}/{summaryData?.targetSets || totalSets}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-semibold">
                                    Target sets
                                </Text>
                            </View>

                            {/* Duration Card */}
                            <View className="flex-1 bg-slate-900/80 rounded-2xl p-3 border border-slate-800 items-center">
                                <Text className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                                    TIME
                                </Text>
                                <Text className="text-white text-2xl font-black mt-0.5">
                                    {Math.floor((summaryData?.durationSecs || 0) / 60)}:{( (summaryData?.durationSecs || 0) % 60 ).toString().padStart(2, '0')}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-semibold">
                                    Active time
                                </Text>
                            </View>
                        </View>

                        {/* Core Section: DETECTED FORM VIOLATIONS & IMPROVEMENTS */}
                        <View className="mb-6">
                            <View className="flex-row items-center justify-between mb-3">
                                <View>
                                    <Text className="text-white text-sm font-black uppercase tracking-wider">
                                        DETECTED FORM VIOLATIONS
                                    </Text>
                                    <Text className="text-slate-400 text-xs font-medium">
                                        Exclusively based on camera tracking during this session
                                    </Text>
                                </View>
                                <View className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700">
                                    <Text className="text-slate-300 text-[10px] font-black">
                                        {summaryData?.violations.length || 0} DETECTED
                                    </Text>
                                </View>
                            </View>

                            {/* If violations were detected */}
                            {summaryData && summaryData.violations.length > 0 ? (
                                summaryData.violations.map((item, idx) => (
                                    <View 
                                        key={idx}
                                        className="bg-slate-900/90 rounded-2xl p-4 border border-red-500/30 mb-3"
                                    >
                                        {/* Violation Name & Count Badge */}
                                        <View className="flex-row items-center justify-between mb-2">
                                            <View className="flex-row items-center flex-1 mr-2">
                                                <Ionicons name="alert-circle" size={16} color="#EF4444" style={{ marginRight: 6 }} />
                                                <Text className="text-white text-sm font-black uppercase tracking-wide flex-1" numberOfLines={1}>
                                                    {item.title}
                                                </Text>
                                            </View>
                                            <View className="bg-red-500/20 border border-red-500/40 px-2 py-0.5 rounded-full">
                                                <Text className="text-red-400 text-[10px] font-black uppercase tracking-wider">
                                                    {item.count} {item.count === 1 ? 'detection' : 'detections'}
                                                </Text>
                                            </View>
                                        </View>

                                        {/* Exactly Trained Feedback Cue */}
                                        <View className="bg-slate-950 rounded-xl p-3 border border-white/5 mt-1">
                                            <View className="flex-row items-center mb-1">
                                                <Ionicons name="bulb-outline" size={12} color="#00F0FF" style={{ marginRight: 4 }} />
                                                <Text className="text-cyan-400 text-[10px] font-black uppercase tracking-wider">
                                                    HOW TO IMPROVE (AI MODEL CUE)
                                                </Text>
                                            </View>
                                            <Text className="text-slate-200 text-xs font-bold leading-relaxed">
                                                "{item.feedback}"
                                            </Text>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                /* ZERO Violations Detected: Clean, honest execution with NO outside advice */
                                <View className="bg-slate-900/90 rounded-2xl p-5 border border-emerald-500/30 items-center">
                                    <View className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500 items-center justify-center mb-2">
                                        <Ionicons name="checkmark-done" size={24} color="#10B981" />
                                    </View>
                                    <Text className="text-white text-base font-black uppercase tracking-wide text-center">
                                        Flawless Form Detected! 🎉
                                    </Text>
                                    <Text className="text-emerald-400 text-xs font-semibold text-center mt-1 px-3">
                                        Zero movement violations were flagged by the camera during this live session.
                                    </Text>
                                    <Text className="text-slate-400 text-[11px] text-center mt-2 px-4">
                                        No outside advice provided — your form matched the trained model standards.
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Action Buttons */}
                        <View className="mt-2 gap-3">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                    setShowSummaryModal(false);
                                    handleSafeBack();
                                }}
                                className="w-full bg-[#00F0FF] py-4 rounded-2xl items-center justify-center flex-row shadow-lg shadow-cyan-500/20"
                            >
                                <Ionicons name="checkmark-sharp" size={18} color="#020617" style={{ marginRight: 6 }} />
                                <Text className="text-slate-950 font-black text-xs uppercase tracking-wider">
                                    DONE & RETURN TO ROUTINE
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleRetryExercise}
                                className="w-full bg-slate-900 py-3.5 rounded-2xl items-center justify-center flex-row border border-slate-700"
                            >
                                <Ionicons name="refresh" size={16} color="#94A3B8" style={{ marginRight: 6 }} />
                                <Text className="text-slate-300 font-bold text-xs uppercase tracking-wider">
                                    RETRY EXERCISE
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </SafeAreaView>
            </Modal>
        </View>
    );
}

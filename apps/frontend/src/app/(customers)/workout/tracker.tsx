import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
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
};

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
        if (planId) {
            router.replace({
                pathname: '/(customers)/workout/[id]',
                params: { id: planId }
            } as any);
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
    const [setBaseReps, setSetBaseReps] = useState(0);
    const [isSetCompleted, setIsSetCompleted] = useState(false);
    const [totalSessionReps, setTotalSessionReps] = useState(0);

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

    // Auto-checklist trigger when dedicated target reps are reached
    useEffect(() => {
        if (isTracking && repsInCurrentSet >= targetReps && !isSetCompleted) {
            setIsSetCompleted(true);
            setIsTracking(false);
            
            // Mark set in persistent auto-checklist
            const activeKey = exerciseId ? `${exerciseId}-${currentSetIndex}` : `${id}-${currentSetIndex}`;
            markSetCompleted(activeKey);

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            Speech.stop();

            const isLastSet = currentSetIndex + 1 >= totalSets;
            if (!isLastSet) {
                Speech.speak(`Target reached! Set ${currentSetIndex + 1} completed! Rest for ${activeRestDuration} seconds.`, { rate: 1.1 });
                setRestRemaining(activeRestDuration);
                setIsResting(true);
            } else {
                Speech.speak(`Target reached! All ${totalSets} sets completed! Fantastic job!`, { rate: 1.1 });
                setIsResting(false);
                setRestRemaining(null);
            }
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

    // Save session to backend
    const handleStopTracking = () => {
        setIsTracking(false);
        setCountdown(null);
        setIsResting(false);
        setRestRemaining(null);
        Speech.stop();
        
        if (sessionStartTime) {
            const durationSecs = Math.floor((Date.now() - sessionStartTime) / 1000);
            const reps = Math.max(feedbackData?.reps || 0, repsInCurrentSet);
            
            if (durationSecs >= 3 && reps > 0) {
                const energyKcal = Math.floor(durationSecs * 0.15);
                const accuracy = Math.floor((feedbackData?.confidence || 0) * 100);
                
                api.post('/workouts/sessions', {
                    name: planName ? planName : `Quick Start: ${displayName}`,
                    workoutPlanId: planId ? parseInt(planId) : undefined,
                    durationSecs,
                    energyKcal,
                    averageAccuracy: accuracy,
                    exercises: [
                        {
                            exerciseName: displayName,
                            repsCompleted: reps,
                            accuracyScore: accuracy,
                        }
                    ]
                }).then(() => {
                    console.log("Workout session saved to history!");
                }).catch(e => {
                    console.error("Failed to save session:", e);
                });
            }
        }
        setSessionStartTime(null);
    };

    // Safely end workout and return to routine or workouts screen immediately
    const handleEndWorkoutEarly = () => {
        handleStopTracking();
        handleSafeBack();
    };

    // Countdown Timer Logic
    useEffect(() => {
        if (countdown === null) return;
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            setIsTracking(true);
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
        <View className="flex-1 justify-center bg-black">
            <Camera
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={true}
                outputs={cameraOutputs}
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

                    {/* Exercise Title and Set / Reps Subtitle */}
                    <View className="items-center flex-1 mx-2">
                        <Text className="text-white text-base font-black uppercase tracking-wide text-center" numberOfLines={1}>
                            {displayName}
                        </Text>
                        <Text className="text-slate-400 text-xs font-semibold text-center mt-0.5">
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

                            {/* End Workout Early */}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={handleEndWorkoutEarly}
                                className="mt-4 py-3 px-6 rounded-full border border-red-500/40 bg-red-500/15 items-center justify-center flex-row"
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
                        <View className="mt-5 w-full">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handleEndWorkoutEarly}
                                className="w-full bg-emerald-400 py-3.5 rounded-full items-center shadow-lg shadow-emerald-500/30"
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
        </View>
    );
}

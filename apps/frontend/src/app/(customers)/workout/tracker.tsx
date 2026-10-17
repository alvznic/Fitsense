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

    // Target Reps and Sets
    const targetReps = paramTargetReps ? parseInt(paramTargetReps, 10) : (defaultRepsMap[id] || 12);
    const totalSets = paramTargetSets ? parseInt(paramTargetSets, 10) : 4;
    const initialSetIndex = paramSetIndex ? parseInt(paramSetIndex, 10) : 0;

    // Rest Time Configuration
    const defaultRestSecs = paramRestSecs ? Math.max(10, parseInt(paramRestSecs, 10)) : 45;
    const [restRemaining, setRestRemaining] = useState<number | null>(null);
    const [activeRestDuration, setActiveRestDuration] = useState<number>(defaultRestSecs);
    const [isResting, setIsResting] = useState<boolean>(false);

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
    const handleStopTracking = async () => {
        setIsTracking(false);
        setCountdown(null);
        
        if (sessionStartTime) {
            const durationSecs = Math.floor((Date.now() - sessionStartTime) / 1000);
            const reps = Math.max(feedbackData?.reps || 0, totalSessionReps + repsInCurrentSet);
            
            if (durationSecs < 5 || reps === 0) {
                setSessionStartTime(null);
                return;
            }

            const energyKcal = Math.floor(durationSecs * 0.15);
            const accuracy = Math.floor((feedbackData?.confidence || 0) * 100);
            
            try {
                await api.post('/workouts/sessions', {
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
                });
                console.log("Workout session saved to history!");
            } catch (e) {
                console.error("Failed to save session:", e);
            }
        }
        setSessionStartTime(null);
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
            
            {/* Top Bar with Back Button and Target Badge */}
            <View className="absolute top-[50px] left-5 right-5 z-20">
                <View className="flex-row items-center justify-between">
                    <TouchableOpacity 
                        className="bg-black/60 px-4 py-2.5 rounded-full border border-white/20" 
                        onPress={async () => {
                            if (isTracking) await handleStopTracking();
                            router.back();
                        }}
                    >
                        <Text className="text-white text-sm font-bold tracking-[1px]">← BACK</Text>
                    </TouchableOpacity>

                    {/* Dedicated Reps & Set Badge */}
                    <View className="bg-black/80 px-4 py-2 rounded-full border border-cyan-400/40 flex-row items-center shadow-lg">
                        <View className="w-2 h-2 rounded-full bg-cyan-400 mr-2" />
                        <Text className="text-white text-xs font-black">
                            SET {currentSetIndex + 1}/{totalSets} • <Text className="text-cyan-400">{targetReps} REPS</Text>
                        </Text>
                    </View>
                </View>

                {/* Exercise Title Pill */}
                <View className="mt-2 self-start bg-slate-950/80 px-3.5 py-1.5 rounded-xl border border-white/10">
                    <Text className="text-slate-300 text-[11px] font-extrabold uppercase tracking-wider">
                        {displayName}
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
                                onPress={async () => {
                                    await handleStopTracking();
                                    router.back();
                                }}
                                className="mt-3 py-1.5 px-3"
                            >
                                <Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">
                                    End Workout Early
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        /* All Sets Complete Actions */
                        <View className="mt-5 w-full">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={async () => {
                                    await handleStopTracking();
                                    router.back();
                                }}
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
            
            {/* Start / Stop Tracker Button */}
            {!isSetCompleted && (
                <View className="absolute bottom-[60px] self-center z-20">
                    <TouchableOpacity 
                        className={`px-8 py-4 rounded-[30px] shadow-md shadow-black/50 ${isTracking ? 'bg-[#F44336]' : ''}`}
                        style={[!isTracking ? { backgroundColor: exercise.shadowColor } : {}, { elevation: 5 }]}
                        onPress={() => {
                            if (isTracking) {
                                handleStopTracking();
                            } else {
                                setCountdown(3);
                            }
                        }}
                        disabled={countdown !== null}
                    >
                        <Text className="text-white text-base font-bold">
                            {countdown !== null 
                                ? `STARTING IN ${countdown}...` 
                                : isTracking 
                                    ? "END TRACKING" 
                                    : `START SET ${currentSetIndex + 1} (${targetReps} REPS)`}
                        </Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}

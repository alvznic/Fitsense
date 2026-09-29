import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { api } from '../../../services/api';
import { wsService, FeedbackData } from '../../../services/websocket';
import { HUD } from '../../../components/HUD';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

// Helper to get exercise details from ID
const getExerciseMeta = (id: string) => {
    const map: Record<string, {title: string, shadowColor: string}> = {
        'bicep_curl': { title: 'BICEP CURLS', shadowColor: '#00F0FF' },
        'lateral_raise': { title: 'LATERAL RAISES', shadowColor: '#FF0055' },
        'shoulder_press': { title: 'SHOULDER PRESS', shadowColor: '#7000FF' },
        'pushup': { title: 'PUSH UPS', shadowColor: '#FFB800' },
        'bodyweight_squats': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
        'squat': { title: 'BODYWEIGHT SQUATS', shadowColor: '#FF0055' },
    };
    return map[id] || { title: 'WORKOUT', shadowColor: '#FFFFFF' };
};

export default function WorkoutTrackingScreen() {
    const { id, planId, planName } = useLocalSearchParams<{ id: string, planId?: string, planName?: string }>();
    const router = useRouter();
    const exercise = getExerciseMeta(id);

    const { hasPermission, requestPermission } = useCameraPermission();
    const device = useCameraDevice('front');
    const photoOutput = usePhotoOutput();
    const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
    const cameraRef = useRef<Camera>(null);
    
    const [isTracking, setIsTracking] = useState(false);
    const [feedbackData, setFeedbackData] = useState<FeedbackData | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    
    const [countdown, setCountdown] = useState<number | null>(null);
    const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

    // Save session to backend
    const handleStopTracking = async () => {
        setIsTracking(false);
        setCountdown(null);
        
        if (sessionStartTime) {
            const durationSecs = Math.floor((Date.now() - sessionStartTime) / 1000);
            const reps = feedbackData?.reps || 0;
            
            // If they didn't even do a single rep or the duration was under 5 seconds, don't save it
            if (durationSecs < 5 || reps === 0) {
                setSessionStartTime(null);
                return;
            }

            const energyKcal = Math.floor(durationSecs * 0.15); // Rough calorie estimate
            const accuracy = Math.floor((feedbackData?.confidence || 0) * 100);
            
            try {
                await api.post('/workouts/sessions', {
                    name: planName ? planName : `Quick Start: ${exercise.title}`,
                    workoutPlanId: planId ? parseInt(planId) : undefined,
                    durationSecs,
                    energyKcal,
                    averageAccuracy: accuracy,
                    exercises: [
                        {
                            exerciseName: exercise.title,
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
            isAwaitingResponse.current = false; // Free the lock when we get the AI response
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
            
            // Backpressure: Don't capture if we are still processing a frame, OR waiting for the AI backend to respond!
            if (isCapturing.current || isAwaitingResponse.current) {
                if (active) setTimeout(captureFrame, 50); // Check again soon
                return;
            }

            isCapturing.current = true;
            try {
                    const photoFile = await photoOutput.capturePhotoToFile({
                        qualityPrioritization: 'speed',
                        flashMode: 'off',
                        enableShutterSound: false
                    }, {});
                    
                    if (photoFile && active) {
                        const manipResult = await ImageManipulator.manipulateAsync(
                            `file://${photoFile.filePath}`,
                            [{ resize: { width: 480 } }],
                            { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
                        );
                        
                        if (manipResult.base64) {
                            isAwaitingResponse.current = true; // Lock the network!
                            
                            // Safety timeout: If the AI Engine drops the packet or the network lags,
                            // force-unlock the camera after 2 seconds so the app doesn't freeze permanently!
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
                    isAwaitingResponse.current = false; // Free lock on error
                } finally {
                    isCapturing.current = false;
                }
            
            
            if (active) {
                setTimeout(captureFrame, 30); // Loop very fast, but the locks above will prevent spam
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
            {isTracking && (
                <View style={StyleSheet.absoluteFill as any} pointerEvents="none">
                    <HUD data={feedbackData} isConnected={isConnected} />
                </View>
            )}
            
            {/* Countdown Overlay (Draws directly on top of camera before tracking starts) */}
            {countdown !== null && countdown > 0 && (
                <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' }]} pointerEvents="none">
                    <Text style={{ fontSize: 120, fontWeight: '900', color: 'white', textShadowColor: 'black', textShadowRadius: 10 }}>{countdown}</Text>
                </View>
            )}
            
            {/* Top Bar with Back Button */}
            <View className="absolute top-[50px] left-5 right-5">
                <View className="flex-row items-center">
                    <TouchableOpacity className="bg-black/60 px-4 py-2.5 rounded-full border border-white/20" onPress={() => {
                        if (isTracking) handleStopTracking();
                        router.back();
                    }}>
                        <Text className="text-white text-sm font-bold tracking-[1px]">← BACK</Text>
                    </TouchableOpacity>
                </View>
            </View>
            
            {/* Start / Stop Tracker Button */}
            <View className="absolute bottom-[60px] self-center">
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
                                : `START ${exercise.title}`}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

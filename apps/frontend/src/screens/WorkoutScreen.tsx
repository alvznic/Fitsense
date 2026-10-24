// apps/frontend/src/screens/WorkoutScreen.tsx

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import * as FileSystem from 'expo-file-system/legacy';
import { wsService, FeedbackData } from '../services/websocket';
import { HUD } from '../components/HUD';
import { ExerciseMetadata } from './HomeScreen';
import { SafeAreaView } from 'react-native-safe-area-context';

export const WorkoutScreen = ({ exercise, onBack }: { exercise: ExerciseMetadata, onBack: () => void }) => {
    const { hasPermission, requestPermission } = useCameraPermission();
    const device = useCameraDevice('front');
    const photoOutput = usePhotoOutput();
    const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
    const cameraRef = useRef<any>(null);
    const [isTracking, setIsTracking] = useState(false);
    const [feedbackData, setFeedbackData] = useState<FeedbackData | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    
    // Manage WebSocket Connection
    useEffect(() => {
        wsService.connect();
        setIsConnected(true);
        
        wsService.onMessage((data) => {
            setFeedbackData(data);
        });

        return () => {
            wsService.disconnect();
            setIsConnected(false);
        };
    }, []);

    // Frame Capture Loop — using Vision Camera takePhoto (no flash!)
    const isCapturing = useRef(false);
    
    useEffect(() => {
        let active = true;

        const captureFrame = async () => {
            if (!active || !isTracking || !isConnected) return;
            
            if (!isCapturing.current) {
                isCapturing.current = true;
                try {
                    // Extract frame using vision-camera v5 PhotoOutput
                    const photoFile = await photoOutput.capturePhotoToFile({
                        qualityPrioritization: 'speed',
                        flashMode: 'off',
                        enableShutterSound: false
                    } as any, {});
                    
                    if (photoFile && active) {
                        const base64 = await FileSystem.readAsStringAsync(`file://${photoFile.filePath}`, {
                            encoding: 'base64',
                        });
                        wsService.sendFrame(exercise.id, base64);
                    }
                } catch (e) {
                    console.log("Failed to capture frame:", e);
                } finally {
                    isCapturing.current = false;
                }
            }
            
            if (active) {
                setTimeout(captureFrame, 800); 
            }
        };

        if (isTracking && isConnected) {
            setTimeout(captureFrame, 800);
        }

        return () => {
            active = false;
        };
    }, [isTracking, isConnected]);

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
            
            {/* Top Bar with Back Button */}
            <View className="absolute top-[50px] left-5 right-5">
                <View className="flex-row items-center">
                    <TouchableOpacity className="bg-black/60 px-4 py-2.5 rounded-full border border-white/20" onPress={onBack}>
                        <Text className="text-white text-sm font-bold tracking-[1px]">← BACK</Text>
                    </TouchableOpacity>
                </View>
            </View>
            
            {/* Start / Stop Tracker Button */}
            <View className="absolute bottom-[60px] self-center">
                <TouchableOpacity 
                    className={`px-8 py-4 rounded-[30px] shadow-md shadow-black/50 ${isTracking ? 'bg-[#F44336]' : ''}`}
                    style={[!isTracking ? { backgroundColor: exercise.shadowColor } : {}, { elevation: 5 }]}
                    onPress={() => setIsTracking(!isTracking)}
                >
                    <Text className="text-white text-base font-bold">
                        {isTracking ? "END TRACKING" : `START ${exercise.title}`}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};


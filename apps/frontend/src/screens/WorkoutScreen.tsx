// apps/frontend/src/screens/WorkoutScreen.tsx

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import * as FileSystem from 'expo-file-system/legacy';
import { wsService, FeedbackData } from '../services/websocket';
import { HUD } from '../components/HUD';
import { ExerciseMetadata } from './HomeScreen';
import { SafeAreaView } from 'react-native';

export const WorkoutScreen = ({ exercise, onBack }: { exercise: ExerciseMetadata, onBack: () => void }) => {
    const { hasPermission, requestPermission } = useCameraPermission();
    const device = useCameraDevice('front');
    const photoOutput = usePhotoOutput();
    const cameraOutputs = useMemo(() => [photoOutput], [photoOutput]);
    const cameraRef = useRef<Camera>(null);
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
                    }, {});
                    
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
            <View style={styles.container}>
                <Text style={styles.text}>We need your permission to show the camera</Text>
                <TouchableOpacity style={styles.button} onPress={requestPermission}>
                    <Text style={styles.buttonText}>Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (device == null) {
        return (
            <View style={styles.container}>
                <Text style={styles.text}>No front camera found!</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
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
            <View style={styles.topBarContainer}>
                <View style={styles.topBar}>
                    <TouchableOpacity style={styles.backButton} onPress={onBack}>
                        <Text style={styles.backButtonText}>← BACK</Text>
                    </TouchableOpacity>
                </View>
            </View>
            
            {/* Start / Stop Tracker Button */}
            <View style={styles.buttonContainer}>
                <TouchableOpacity 
                    style={[styles.trackerButton, isTracking ? styles.stopButton : { backgroundColor: exercise.shadowColor }]}
                    onPress={() => setIsTracking(!isTracking)}
                >
                    <Text style={styles.trackerButtonText}>
                        {isTracking ? "END TRACKING" : `START ${exercise.title}`}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: '#000',
    },
    buttonContainer: {
        position: 'absolute',
        bottom: 60,
        alignSelf: 'center',
    },
    topBarContainer: {
        position: 'absolute',
        top: 50,
        left: 20,
        right: 20,
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    backButtonText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    trackerButton: {
        paddingHorizontal: 30,
        paddingVertical: 15,
        borderRadius: 30,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
        elevation: 5,
    },
    startButton: {
        backgroundColor: '#2196F3',
    },
    stopButton: {
        backgroundColor: '#F44336',
    },
    trackerButtonText: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    text: {
        color: '#FFF',
        textAlign: 'center',
        marginBottom: 20,
    },
    button: {
        backgroundColor: '#2196F3',
        padding: 15,
        marginHorizontal: 40,
        borderRadius: 10,
    },
    buttonText: {
        color: '#FFF',
        textAlign: 'center',
        fontWeight: 'bold',
    }
});

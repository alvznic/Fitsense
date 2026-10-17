// apps/frontend/src/components/HUD.tsx

import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import * as Speech from 'expo-speech';
import { FeedbackData } from '../services/websocket';

const { width, height } = Dimensions.get('window');

type HUDProps = {
    data: FeedbackData | null;
    isConnected: boolean;
    targetReps?: number;
    currentSet?: number;
    totalSets?: number;
    isSetCompleted?: boolean;
};

// Colors based on form state
const getFeedbackColor = (label: string) => {
    switch (label) {
        case 'good_form': return '#4CAF50'; // Green
        case 'idling': return '#9E9E9E';    // Grey
        default: return '#F44336';          // Red for mistakes
    }
};

const POSE_CONNECTIONS = [
    // Face
    [0, 1], [1, 2], [2, 3], [3, 7],
    [0, 4], [4, 5], [5, 6], [6, 8],
    [9, 10],
    // Torso
    [11, 12],
    // Left arm
    [11, 13], [13, 15],
    // Right arm
    [12, 14], [14, 16],
    // Left hand
    [15, 17], [15, 19], [15, 21],
    // Right hand
    [16, 18], [16, 20], [16, 22],
    // Torso to hips
    [11, 23], [12, 24],
    [23, 24],
    // Left leg
    [23, 25], [25, 27],
    // Right leg
    [24, 26], [26, 28],
    // Left foot
    [27, 29], [29, 31], [27, 31],
    // Right foot
    [28, 30], [30, 32], [28, 32],
];

export const HUD: React.FC<HUDProps> = ({ 
    data, 
    isConnected, 
    targetReps, 
    currentSet, 
    totalSets, 
    isSetCompleted 
}) => {
    if (!isConnected) {
        return (
            <View style={styles.overlay}>
                <View style={[styles.pill, { backgroundColor: '#FF9800' }]}>
                    <Text style={styles.pillText}>Connecting to AI Engine...</Text>
                </View>
            </View>
        );
    }

    // Voice Feedback Effect
    const lastSpoken = React.useRef('');
    const lastReps = React.useRef(0);
    const targetAnnounced = React.useRef(false);

    // Reset target announcement when set changes
    React.useEffect(() => {
        targetAnnounced.current = false;
        lastReps.current = 0;
    }, [currentSet]);
    
    // Announce completed reps
    React.useEffect(() => {
        if (data && data.reps > lastReps.current) {
            const currentReps = data.reps;
            lastReps.current = currentReps;
            
            // Check if target reps reached
            if (targetReps && currentReps >= targetReps && !targetAnnounced.current) {
                targetAnnounced.current = true;
                Speech.stop();
                Speech.speak(`Target reached! ${targetReps} reps completed. Great job!`, { rate: 1.1 });
                lastSpoken.current = "Target reached!";
                return;
            }

            // Speak the completed rep number (e.g. 1, 2, 3...)
            Speech.stop();
            const repAnnouncement = currentReps.toString();
            Speech.speak(repAnnouncement, { rate: 1.15 });
            lastSpoken.current = repAnnouncement;
        }
    }, [data?.reps, targetReps]);

    // Announce form corrections
    React.useEffect(() => {
        if (data) {
            let textToSpeak = "";
            
            if (data.feedbacks && data.feedbacks.length > 0) {
                textToSpeak = data.feedbacks.join(" And, ");
            } else if (data.feedback) {
                textToSpeak = data.feedback;
            }
            
            if (
                textToSpeak && 
                textToSpeak !== lastSpoken.current && 
                data.raw_label !== "idling" &&
                textToSpeak.toLowerCase() !== "idling"
            ) {
                // Do not override a freshly announced rep count with a generic "Good form!"
                if (textToSpeak.toLowerCase().includes("good form") && !isNaN(Number(lastSpoken.current))) {
                    return;
                }
                lastSpoken.current = textToSpeak;
                Speech.stop(); // Stop any currently playing speech to avoid overlap
                Speech.speak(textToSpeak, { rate: 1.05 });
            }
        }
    }, [data?.feedback, data?.feedbacks, data?.raw_label, data?.raw_labels]);

    if (!data) return null;
    
    // Display fatal backend crashes directly on the screen
    if (data.error) {
        return (
            <View style={styles.overlay} pointerEvents="none">
                <View style={[styles.pill, { backgroundColor: '#F44336' }]}>
                    <Text style={styles.pillText}>{data.error}</Text>
                </View>
            </View>
        );
    }

    const feedbackColor = getFeedbackColor(data.raw_label);
    const progressPercent = targetReps 
        ? Math.min(100, Math.round((data.reps / targetReps) * 100)) 
        : 0;

    return (
        <View style={styles.overlay} pointerEvents="none">
            {/* Dashboard UI */}
            <View style={styles.dashboard}>
                {/* Rep Counter with Dedicated Target */}
                <View style={[styles.repContainer, isSetCompleted ? styles.repContainerCompleted : null]}>
                    <Text style={styles.repLabel}>
                        {totalSets ? `SET ${currentSet || 1}/${totalSets}` : 'REPS'}
                    </Text>
                    
                    <View style={styles.repCountRow}>
                        <Text style={[styles.repCount, isSetCompleted ? { color: '#00F0FF' } : null]}>
                            {data.reps}
                        </Text>
                        {targetReps ? (
                            <Text style={styles.targetRepsText}>/{targetReps}</Text>
                        ) : null}
                    </View>

                    {isSetCompleted ? (
                        <View style={styles.targetCompletedBadge}>
                            <Text style={styles.targetCompletedBadgeText}>✓ TARGET REACHED</Text>
                        </View>
                    ) : targetReps ? (
                        <View style={styles.progressBarTrack}>
                            <View 
                                style={[
                                    styles.progressBarFill, 
                                    { width: `${progressPercent}%` }
                                ]} 
                            />
                        </View>
                    ) : null}
                </View>

                {/* State & Feedback */}
                <View style={styles.infoContainer}>
                    <View style={styles.statePill}>
                        <Text style={styles.stateText}>{data.state.toUpperCase()}</Text>
                    </View>
                    
                    {data.feedbacks && data.raw_labels && data.feedbacks.length > 0 ? (
                        data.feedbacks.map((fb, idx) => (
                            <View key={idx} style={[styles.feedbackPill, { backgroundColor: getFeedbackColor(data.raw_labels![idx]), marginBottom: 5 }]}>
                                <Text style={styles.feedbackText}>{fb}</Text>
                            </View>
                        ))
                    ) : (
                        <View style={[styles.feedbackPill, { backgroundColor: feedbackColor }]}>
                            <Text style={styles.feedbackText}>{data.feedback}</Text>
                        </View>
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    overlay: {
        ...(StyleSheet.absoluteFill as any),
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 40,
        paddingHorizontal: 20,
    },
    pill: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 20,
        marginBottom: 'auto',
        marginTop: 50,
    },
    pillText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 16,
    },
    dashboard: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
    },
    repContainer: {
        backgroundColor: 'rgba(0,0,0,0.7)',
        padding: 14,
        borderRadius: 18,
        alignItems: 'center',
        minWidth: 125,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    repContainerCompleted: {
        borderColor: '#00F0FF',
        borderWidth: 2,
        backgroundColor: 'rgba(0, 240, 255, 0.15)',
    },
    repLabel: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
    },
    repCountRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    repCount: {
        color: '#FFF',
        fontSize: 44,
        fontWeight: '900',
    },
    targetRepsText: {
        color: '#64748B',
        fontSize: 22,
        fontWeight: '700',
        marginLeft: 2,
    },
    progressBarTrack: {
        width: 90,
        height: 5,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 3,
        marginTop: 6,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: '#00F0FF',
        borderRadius: 3,
    },
    targetCompletedBadge: {
        backgroundColor: '#00F0FF',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        marginTop: 6,
    },
    targetCompletedBadgeText: {
        color: '#0F172A',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    infoContainer: {
        flex: 1,
        marginLeft: 15,
        alignItems: 'flex-end',
        justifyContent: 'flex-end',
    },
    statePill: {
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 10,
        marginBottom: 10,
    },
    stateText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    feedbackPill: {
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 12,
        maxWidth: '100%',
    },
    feedbackText: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
    },
});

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

    // Non-verbal labels that should never trigger audio interruptions
    const NON_VERBAL_LABELS = new Set([
        'good_form',
        'idling',
        'lazy_idling',
        'not_ready',
        'idle',
        'ready',
        'arms_hidden',
        'legs_hidden',
        '',
    ]);

    // Voice Feedback State
    const lastReps = React.useRef(0);
    const lastRepTime = React.useRef(0);
    const lastCorrectionTime = React.useRef<Record<string, number>>({});
    const targetAnnounced = React.useRef(false);

    // Reset target announcement when set changes
    React.useEffect(() => {
        targetAnnounced.current = false;
        lastReps.current = 0;
        lastRepTime.current = 0;
        lastCorrectionTime.current = {};
    }, [currentSet]);
    
    // 1. Announce completed reps (1, 2, 3...)
    React.useEffect(() => {
        if (data && data.reps > lastReps.current && !isSetCompleted) {
            const currentReps = data.reps;
            lastReps.current = currentReps;
            lastRepTime.current = Date.now();
            
            // If target reps reached, defer to tracker.tsx for authoritative set completion & rest announcement
            if (targetReps && currentReps >= targetReps) {
                targetAnnounced.current = true;
                return;
            }

            // Speak the completed rep number clearly (e.g. 1, 2, 3...)
            Speech.stop();
            const repAnnouncement = currentReps.toString();
            Speech.speak(repAnnouncement, { rate: 1.15 });
        }
    }, [data?.reps, targetReps, isSetCompleted]);

    // 2. Announce form corrections (e.g. "Squat deeper! Try to break parallel.")
    React.useEffect(() => {
        if (data && !isSetCompleted) {
            const rawLabel = (data.raw_label || '').toLowerCase().trim();
            
            // Do not voice non-violations (good form, idling, empty)
            if (NON_VERBAL_LABELS.has(rawLabel)) {
                return;
            }

            let textToSpeak = "";
            if (data.feedbacks && data.feedbacks.length > 0) {
                textToSpeak = data.feedbacks[0];
            } else if (data.feedback) {
                textToSpeak = data.feedback;
            }

            if (!textToSpeak) return;

            // Never speak generic praise or ready prompts over coaching audio
            const lower = textToSpeak.toLowerCase();
            if (
                lower.includes("good form") || 
                lower.includes("great form") || 
                lower.includes("keep it up") ||
                lower.includes("stand straight and begin")
            ) {
                return;
            }

            const now = Date.now();
            // Protect recent rep announcement (do not cut off "1", "2", "3"...)
            if (now - lastRepTime.current < 1200) {
                return;
            }

            // 2.5s cooldown per distinct violation so repeated errors speak cleanly without audio spam
            const lastSpokenForLabel = lastCorrectionTime.current[rawLabel] || 0;
            if (now - lastSpokenForLabel < 2500) {
                return;
            }

            lastCorrectionTime.current[rawLabel] = now;
            Speech.stop(); // Stop any currently playing speech to avoid overlap
            Speech.speak(textToSpeak, { rate: 1.05 });
        }
    }, [data?.feedback, data?.feedbacks, data?.raw_label, isSetCompleted]);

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

    // Visual telemetry is now rendered cleanly in tracker.tsx matching the design mockup.
    // HUD continues running voice feedback and audio coaching invisibly.
    return null;
};

const styles = StyleSheet.create({
    overlay: {
        ...(StyleSheet.absoluteFill as any),
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 115,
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

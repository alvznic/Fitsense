// apps/frontend/src/components/HUD.tsx

import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { FeedbackData } from '../services/websocket';

const { width, height } = Dimensions.get('window');

const REP_WORDS = [
    'Zero', 'One', 'Two', 'Three', 'Four', 'Five',
    'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
    'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
    'Twenty-one', 'Twenty-two', 'Twenty-three', 'Twenty-four', 'Twenty-five',
    'Twenty-six', 'Twenty-seven', 'Twenty-eight', 'Twenty-nine', 'Thirty',
    'Thirty-one', 'Thirty-two', 'Thirty-three', 'Thirty-four', 'Thirty-five',
    'Thirty-six', 'Thirty-seven', 'Thirty-eight', 'Thirty-nine', 'Forty',
    'Forty-one', 'Forty-two', 'Forty-three', 'Forty-four', 'Forty-five',
    'Forty-six', 'Forty-seven', 'Forty-eight', 'Forty-nine', 'Fifty'
];

const getRepWord = (n: number) => REP_WORDS[n] || String(n);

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

    // Only silence pure good_form praise so rep numbers ("One", "Two"...) are the primary praise
    const NON_VERBAL_LABELS = new Set([
        'good_form',
        'idle',
        '',
    ]);

    // Voice Feedback State
    const lastReps = React.useRef(0);
    const lastRepTime = React.useRef(0);
    const lastCorrectionTime = React.useRef<Record<string, number>>({});
    const prevEventLabelRef = React.useRef<string>('');
    const targetAnnounced = React.useRef(false);

    // Reset target announcement when set changes
    React.useEffect(() => {
        targetAnnounced.current = false;
        lastReps.current = 0;
        lastRepTime.current = 0;
        lastCorrectionTime.current = {};
        prevEventLabelRef.current = '';
    }, [currentSet]);
    
    // 1. Announce completed reps (One, Two, Three...)
    React.useEffect(() => {
        if (data && data.reps > lastReps.current && !isSetCompleted) {
            const currentReps = data.reps;
            lastReps.current = currentReps;
            lastRepTime.current = Date.now();

            // Cancel any previous coaching or lockout cues immediately on successful rep
            Speech.stop();
            prevEventLabelRef.current = '';

            // Speak the completed rep number loud & clear in English (e.g. "One", "Two", "Three"...)
            const repWord = getRepWord(currentReps);
            Speech.speak(repWord, { language: 'en-US', rate: 1.05, pitch: 1.0 });
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
    }, [data?.reps, isSetCompleted]);

    // 2. Announce coaching guidance & form corrections:
    // - Setup: "Please step back to show your full legs!", "Stand straight and begin your squats!"
    // - Corrections: "Squat deeper! Try to break parallel.", "Push your knees out!"
    React.useEffect(() => {
        if (data && !isSetCompleted) {
            const rawLabel = (data.raw_label || data.raw_labels?.[0] || '').toLowerCase().trim();
            
            // Only skip pure good_form (since rep counts handle good form) or empty
            if (!rawLabel || NON_VERBAL_LABELS.has(rawLabel)) {
                prevEventLabelRef.current = rawLabel;
                return;
            }

            // If the user has already begun performing reps, don't repeat initial idling tutorial prompts
            if ((rawLabel === 'idling' || rawLabel === 'lazy_idling') && (data?.reps || 0) > 0) {
                prevEventLabelRef.current = rawLabel;
                return;
            }

            // Discrete rep events (e.g. incomplete rep alerts) must ONLY be spoken once per incident
            const DISCRETE_EVENT_LABELS = new Set([
                'incomplete_rep',
                'incomplete_press',
                'incomplete_curl',
                'incomplete_extension',
                'too_fast',
            ]);

            if (DISCRETE_EVENT_LABELS.has(rawLabel)) {
                if (prevEventLabelRef.current === rawLabel) {
                    return; // Already spoken for this trigger event, do not loop/repeat
                }
            }

            let textToSpeak = "";
            if (data.feedbacks && data.feedbacks.length > 0) {
                textToSpeak = data.feedbacks[0];
            } else if (data.feedback) {
                textToSpeak = data.feedback;
            }

            if (!textToSpeak) return;

            // Filter out repetitive generic praise phrases
            const lower = textToSpeak.toLowerCase();
            if (
                lower.includes("good form") || 
                lower.includes("great form") || 
                lower.includes("keep it up")
            ) {
                return;
            }

            const now = Date.now();
            // Protect recent rep announcement (do not cut off "One", "Two", "Three"...)
            if (now - lastRepTime.current < 800) {
                if (rawLabel === 'too_fast') {
                    const lastSpokenForLabel = lastCorrectionTime.current[rawLabel] || 0;
                    if (now - lastSpokenForLabel >= 2500) {
                        lastCorrectionTime.current[rawLabel] = now;
                        prevEventLabelRef.current = rawLabel;
                        setTimeout(() => {
                            Speech.speak(textToSpeak, { language: 'en-US', rate: 1.05, pitch: 1.0 });
                        }, 750);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
                    }
                }
                return;
            }

            // Adaptive cooldowns:
            // 5s for idling prompt ("Stand straight and begin your squats!")
            // 3.5s for wrong movement prompt ("Wrong movement! Please perform...")
            // 3s for positioning prompts ("Please step back...")
            // 1.5s for real-time form corrections ("Squat deeper!...")
            const cooldownMs = (rawLabel === 'idling' || rawLabel === 'lazy_idling')
                ? 5000
                : (rawLabel === 'wrong_movement')
                    ? 3500
                    : (rawLabel === 'swinging_body' || rawLabel === 'leaning_forward' || rawLabel === 'leaning_backward' || rawLabel === 'bad_posture')
                        ? 6000
                        : (rawLabel === 'legs_hidden' || rawLabel === 'not_ready' || rawLabel === 'arms_hidden' || rawLabel === 'incomplete_rep')
                            ? 3000
                            : 2500;

            const lastSpokenForLabel = lastCorrectionTime.current[rawLabel] || 0;
            if (now - lastSpokenForLabel < cooldownMs) {
                return;
            }

            lastCorrectionTime.current[rawLabel] = now;
            prevEventLabelRef.current = rawLabel;
            console.log('[HUD COACH VOICE]:', textToSpeak);
            Speech.speak(textToSpeak, { language: 'en-US', rate: 1.05, pitch: 1.0 });

            if (rawLabel !== 'idling' && rawLabel !== 'lazy_idling') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            }
        }
    }, [data?.feedback, data?.feedbacks, data?.raw_label, data?.raw_labels, isSetCompleted]);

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
